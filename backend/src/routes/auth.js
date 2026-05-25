const express = require('express');
const { google } = require('googleapis');
const jwt = require('jsonwebtoken');
const pool = require('../db/pool');

const router = express.Router();

const oauth2Client = new google.auth.OAuth2(
  process.env.GOOGLE_CLIENT_ID,
  process.env.GOOGLE_CLIENT_SECRET,
  process.env.GOOGLE_REDIRECT_URI
);

// Step 1: Frontend calls this to get the Google OAuth URL
router.get('/google/url', (req, res) => {
  const url = oauth2Client.generateAuthUrl({
    access_type: 'offline',
    scope: [
      'openid',
      'email',
      'profile',
      'https://www.googleapis.com/auth/drive.readonly',
    ],
    prompt: 'consent',
  });
  res.json({ url });
});

// Step 2: Google redirects here with a code
router.get('/google/callback', async (req, res) => {
  const { code } = req.query;
  try {
    const { tokens } = await oauth2Client.getToken(code);
    oauth2Client.setCredentials(tokens);

    const oauth2 = google.oauth2({ version: 'v2', auth: oauth2Client });
    const { data: profile } = await oauth2.userinfo.get();

    // Upsert user
    const result = await pool.query(
      `INSERT INTO users (email, name, avatar)
       VALUES ($1, $2, $3)
       ON CONFLICT (email) DO UPDATE SET name = $2, avatar = $3
       RETURNING *`,
      [profile.email, profile.name, profile.picture]
    );
    const user = result.rows[0];

    // Issue JWT
    const token = jwt.sign(
      {
        userId: user.id,
        email: user.email,
        name: user.name,
        avatar: user.avatar,
        googleAccessToken: tokens.access_token,
        googleRefreshToken: tokens.refresh_token,
      },
      process.env.JWT_SECRET,
      { expiresIn: '7d' }
    );

    // Redirect to frontend with token
    res.redirect(`${process.env.FRONTEND_URL}/auth/callback?token=${token}`);
  } catch (err) {
    console.error('OAuth error:', err);
    res.redirect(`${process.env.FRONTEND_URL}/auth/error`);
  }
});

// Get current user
router.get('/me', require('../middleware/auth'), async (req, res) => {
  const result = await pool.query('SELECT * FROM users WHERE id = $1', [req.user.userId]);
  res.json(result.rows[0]);
});

module.exports = router;
