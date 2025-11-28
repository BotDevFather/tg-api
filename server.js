const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cors());

class TelegramIdExtractor {
    constructor() {
        this.baseUrl = 'https://tg-user.id';
        this.userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
    }

    async extractCSRFToken() {
        try {
            const response = await axios.get(this.baseUrl, {
                headers: {
                    'User-Agent': this.userAgent
                },
                timeout: 10000,
                validateStatus: false
            });

            if (response.status !== 200) {
                throw new Error(`Failed to fetch CSRF token page: HTTP ${response.status}`);
            }

            // Extract JWT token from response
            const jwtRegex = /eyJ[^"]+\.[^"]+\.[^"]+/;
            const match = response.data.match(jwtRegex);
            
            if (match && match[0]) {
                return match[0];
            } else {
                throw new Error('Unable to extract CSRF token from response');
            }
        } catch (error) {
            throw new Error(`CSRF token extraction failed: ${error.message}`);
        }
    }

    async getUserIdFromUsername(username) {
        if (!username) {
            throw new Error('Username is required');
        }

        // Clean username - remove @ if present
        const cleanUsername = username.replace('@', '').trim();

        // Step 1: Get real CSRF token
        const csrfToken = await this.extractCSRFToken();

        // Step 2: Send API request
        const url = `${this.baseUrl}/api/get-userid`;
        const data = { username: cleanUsername };

        try {
            const response = await axios.post(url, data, {
                headers: {
                    'Content-Type': 'application/json',
                    'X-CSRF-Token': csrfToken,
                    'Origin': this.baseUrl,
                    'Referer': `${this.baseUrl}/`,
                    'User-Agent': this.userAgent
                },
                timeout: 10000,
                validateStatus: false
            });

            return {
                status: response.status,
                data: response.data
            };
        } catch (error) {
            throw new Error(`API request failed: ${error.message}`);
        }
    }
}

const extractor = new TelegramIdExtractor();

// Routes
app.get('/get-userid', async (req, res) => {
    try {
        const username = req.query.username;
        
        if (!username) {
            return res.status(400).json({ error: 'username parameter is missing' });
        }

        const result = await extractor.getUserIdFromUsername(username);
        
        res.status(result.status).json(result.data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

app.post('/get-userid', async (req, res) => {
    try {
        const username = req.body.username;
        
        if (!username) {
            return res.status(400).json({ error: 'username parameter is missing' });
        }

        const result = await extractor.getUserIdFromUsername(username);
        
        res.status(result.status).json(result.data);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
});

// Root endpoint
app.get('/', (req, res) => {
    res.json({ 
        message: 'Telegram User ID Extractor API',
        endpoints: {
            'GET /get-userid': 'Get user ID by username (query parameter)',
            'POST /get-userid': 'Get user ID by username (JSON body)'
        },
        example: {
            'GET': '/get-userid?username=telegram',
            'POST': '{"username": "telegram"}'
        }
    });
});

// Error handling middleware
app.use((error, req, res, next) => {
    res.status(500).json({ error: error.message });
});

// 404 handler
app.use('*', (req, res) => {
    res.status(404).json({ error: 'Endpoint not found' });
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`API available at http://localhost:${PORT}`);
});
