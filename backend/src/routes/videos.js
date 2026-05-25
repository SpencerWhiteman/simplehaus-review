const express = require('express');
const { google } = require('googleapis');
const pool = require('../db/pool');
const requireAuth = require('../middleware/auth');

const router = express.Router();

function getDriveClient(accessToken) {
  const auth = new google.auth.OAuth2();
  auth.setCredentials({ access_token: accessToken });
  return google.drive({ version: 'v3', auth });
}

// Sync videos from a Google Drive folder into a project
router.post('/sync/:projectId', requireAuth, async (req, res) => {
  const { projectId } = req.params;

  const project = await pool.query('SELECT * FROM projects WHERE id = $1', [projectId]);
  if (!project.rows.length) return res.status(404).json({ error: 'Project not found' });

  const folderId = project.rows[0].drive_folder_id;
  if (!folderId) return res.status(400).json({ error: 'No Drive folder linked to this project' });

  try {
    const drive = getDriveClient(req.user.googleAccessToken);
    const response = await drive.files.list({
      q: `'${folderId}' in parents and mimeType contains 'video/' and trashed = false`,
      fields: 'files(id, name, thumbnailLink, videoMediaMetadata)',
    });

    const files = response.data.files || [];
    const synced = [];

    for (const file of files) {
      const duration = file.videoMediaMetadata?.durationMillis
        ? file.videoMediaMetadata.durationMillis / 1000
        : null;

      const result = await pool.query(
        `INSERT INTO videos (project_id, drive_file_id, name, duration, thumbnail_url)
         VALUES ($1, $2, $3, $4, $5)
         ON CONFLICT DO NOTHING
         RETURNING *`,
        [projectId, file.id, file.name, duration, file.thumbnailLink]
      );
      if (result.rows.length) synced.push(result.rows[0]);
    }

    res.json({ synced: synced.length, videos: synced });
  } catch (err) {
    console.error('Drive sync error:', err.message);
    res.status(500).json({ error: 'Failed to sync from Drive' });
  }
});

// Get a streaming URL for a video (proxied through Drive)
router.get('/:id/stream-url', requireAuth, async (req, res) => {
  const video = await pool.query('SELECT * FROM videos WHERE id = $1', [req.params.id]);
  if (!video.rows.length) return res.status(404).json({ error: 'Video not found' });

  const driveFileId = video.rows[0].drive_file_id;
  // Return the Drive streaming URL — client uses this with their own Google auth token
  const streamUrl = `https://www.googleapis.com/drive/v3/files/${driveFileId}?alt=media`;

  res.json({
    streamUrl,
    driveFileId,
    accessToken: req.user.googleAccessToken,
  });
});

// Add a video manually by Drive file ID
router.post('/', requireAuth, async (req, res) => {
  const { project_id, drive_file_id, name } = req.body;

  try {
    const drive = getDriveClient(req.user.googleAccessToken);
    const file = await drive.files.get({
      fileId: drive_file_id,
      fields: 'id, name, thumbnailLink, videoMediaMetadata',
    });

    const duration = file.data.videoMediaMetadata?.durationMillis
      ? file.data.videoMediaMetadata.durationMillis / 1000
      : null;

    const result = await pool.query(
      `INSERT INTO videos (project_id, drive_file_id, name, duration, thumbnail_url)
       VALUES ($1, $2, $3, $4, $5) RETURNING *`,
      [project_id, drive_file_id, name || file.data.name, duration, file.data.thumbnailLink]
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
