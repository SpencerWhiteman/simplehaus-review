const express = require('express');
const pool = require('../db/pool');
const requireAuth = require('../middleware/auth');

const router = express.Router();

// List all projects for the logged-in user
router.get('/', requireAuth, async (req, res) => {
  const result = await pool.query(
    `SELECT p.*, 
      (SELECT COUNT(*) FROM videos v WHERE v.project_id = p.id) AS video_count,
      (SELECT COUNT(*) FROM project_members pm WHERE pm.project_id = p.id) AS member_count
     FROM projects p
     LEFT JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = $1
     WHERE p.owner_id = $1 OR pm.user_id = $1
     ORDER BY p.created_at DESC`,
    [req.user.userId]
  );
  res.json(result.rows);
});

// Create a project
router.post('/', requireAuth, async (req, res) => {
  const { name, description, drive_folder_id } = req.body;
  const result = await pool.query(
    `INSERT INTO projects (name, description, owner_id, drive_folder_id)
     VALUES ($1, $2, $3, $4) RETURNING *`,
    [name, description, req.user.userId, drive_folder_id]
  );
  res.status(201).json(result.rows[0]);
});

// Get a single project with its videos and members
router.get('/:id', requireAuth, async (req, res) => {
  const { id } = req.params;

  const project = await pool.query(`SELECT * FROM projects WHERE id = $1`, [id]);
  if (!project.rows.length) return res.status(404).json({ error: 'Not found' });

  const videos = await pool.query(
    `SELECT * FROM videos WHERE project_id = $1 ORDER BY created_at DESC`,
    [id]
  );

  const members = await pool.query(
    `SELECT pm.*, u.email, u.name, u.avatar FROM project_members pm
     LEFT JOIN users u ON u.id = pm.user_id
     WHERE pm.project_id = $1`,
    [id]
  );

  res.json({
    ...project.rows[0],
    videos: videos.rows,
    members: members.rows,
  });
});

// Invite a member by email
router.post('/:id/invite', requireAuth, async (req, res) => {
  const { id } = req.params;
  const { email } = req.body;

  // Check if user exists
  const userResult = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  const userId = userResult.rows[0]?.id || null;

  await pool.query(
    `INSERT INTO project_members (project_id, user_id, invited_email)
     VALUES ($1, $2, $3)
     ON CONFLICT (project_id, user_id) DO NOTHING`,
    [id, userId, email]
  );

  res.json({ success: true, message: `Invite sent to ${email}` });
});

// Delete a project
router.delete('/:id', requireAuth, async (req, res) => {
  await pool.query('DELETE FROM projects WHERE id = $1 AND owner_id = $2', [
    req.params.id,
    req.user.userId,
  ]);
  res.json({ success: true });
});

module.exports = router;
