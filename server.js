require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { google } = require('googleapis');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(__dirname)); // Serve static files

// Setup Google Sheets auth
let sheets;
try {
    let auth;
    if (process.env.GOOGLE_APPLICATION_CREDENTIALS) {
        auth = new google.auth.GoogleAuth({
            keyFile: process.env.GOOGLE_APPLICATION_CREDENTIALS,
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });
    } else if (process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_PRIVATE_KEY) {
        let rawKey = process.env.GOOGLE_PRIVATE_KEY || '';
        let base64 = rawKey
            .replace(/-----BEGIN PRIVATE KEY-----/g, '')
            .replace(/-----END PRIVATE KEY-----/g, '')
            .replace(/\\n/g, '')
            .replace(/\\r/g, '')
            .replace(/['"]/g, '')
            .replace(/\s+/g, '');

        let pemLines = base64.match(/.{1,64}/g)?.join('\n') || '';
        let formattedKey = `-----BEGIN PRIVATE KEY-----\n${pemLines}\n-----END PRIVATE KEY-----\n`;

        auth = new google.auth.GoogleAuth({
            credentials: {
                client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
                private_key: formattedKey,
            },
            scopes: ['https://www.googleapis.com/auth/spreadsheets'],
        });
    }

    if (auth) {
        sheets = google.sheets({ version: 'v4', auth });
        console.log('Google Sheets integration initialized.');
    } else {
        console.log('Google Sheets credentials not found. Form submissions will only be logged to console.');
    }
} catch (error) {
    console.error('Error initializing Google Sheets integration:', error.message);
}

// POST endpoint for form submission
app.post('/api/submit', async (req, res) => {
    const { name, email, business, message } = req.body;

    console.log('New submission received:');
    console.log('- Name:', name);
    console.log('- Email:', email);
    console.log('- Business:', business);
    console.log('- Message:', message);

    try {
        if (sheets && process.env.GOOGLE_SHEET_ID) {
            // Append data to Google Sheets
            const response = await sheets.spreadsheets.values.append({
                spreadsheetId: process.env.GOOGLE_SHEET_ID,
                range: 'Sheet1!A:E', // Assuming the first sheet is named 'Sheet1'
                valueInputOption: 'USER_ENTERED',
                requestBody: {
                    values: [
                        [new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' }), name, email, business, message]
                    ],
                },
            });
            console.log('Data successfully saved to Google Sheets.');
        } else {
            console.log('Google Sheets is not configured. Skipping save.');
        }

        res.status(200).json({ success: true, message: 'Submission successful' });
    } catch (error) {
        console.error('Error saving to Google Sheets:', error);
        res.status(500).json({ success: false, message: 'Failed to process submission' });
    }
});

if (process.env.NODE_ENV !== 'production') {
    app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
        console.log('You can access your landing page at: http://localhost:3000/offer-page.html');
    });
}

// Export for Vercel Serverless Functions
module.exports = app;
