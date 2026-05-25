const express = require('express');
const pool = require('../db/pool');
const requireAuth = require('../middleware/auth');

const router = express.Router();

// Get all comments for a video (with replies nested)
router.get('/video/:videoId', requireAuth, async (req, res) => {
  const result = await pool.query(
    `SELECT c.*, u.name AS user_name, u.avatar AS user_avatar, u.email AS user_email
     FROM comments c
     JOIN users u ON u.id = c.user_id
     WHERE c.video_id = $1
     ORDER BY c.timecode ASC, c.created_at ASC`,
    [req.params.videoId]
  );

  // Nest replies under parent comments
  const topLevel = result.rows.filter(c => !c.parent_id);
  const replies = result.rows.filter(c => c.parent_id);

  const nested = topLevel.map(comment => ({
    ...comment,
    replies: replies.filter(r => r.parent_id === comment.id),
  }));

  res.json(nested);
});

// Post a new comment
router.post('/', requireAuth, async (req, res) => {
  const { video_id, timecode, body, parent_id } = req.body;

  if (!video_id || timecode === undefined || !body) {
    return res.status(400).json({ error: 'video_id, timecode, and body are required' });
  }

  const result = await pool.query(
    `INSERT INTO comments (video_id, user_id, timecode, body, parent_id)
     VALUES ($1, $2, $3, $4, $5) RETURNING *`,
    [video_id, req.user.userId, timecode, body, parent_id || null]
  );

  // Fetch with user info
  const full = await pool.query(
    `SELECT c.*, u.name AS user_name, u.avatar AS user_avatar, u.email AS user_email
     FROM comments c JOIN users u ON u.id = c.user_id
     WHERE c.id = $1`,
    [result.rows[0].id]
  );

  res.status(201).json({ ...full.rows[0], replies: [] });
});

// Resolve / unresolve a comment
router.patch('/:id/resolve', requireAuth, async (req, res) => {
  const result = await pool.query(
    `UPDATE comments SET resolved = NOT resolved WHERE id = $1 RETURNING *`,
    [req.params.id]
  );
  res.json(result.rows[0]);
});

// Delete a comment (owner only)
router.delete('/:id', requireAuth, async (req, res) => {
  await pool.query('DELETE FROM comments WHERE id = $1 AND user_id = $2', [
    req.params.id,
    req.user.userId,
  ]);
  res.json({ success: true });
});

module.exports = router;
