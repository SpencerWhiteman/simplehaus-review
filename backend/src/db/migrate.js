require('dotenv').config();
const pool = require('./pool');

async function migrate() {
  const client = await pool.connect();
  try {
    await client.query(`
      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email TEXT UNIQUE NOT NULL,
        name TEXT,
        avatar TEXT,
        role TEXT NOT NULL DEFAULT 'client', -- 'owner' | 'client'
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS projects (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        name TEXT NOT NULL,
        description TEXT,
        owner_id UUID REFERENCES users(id),
        drive_folder_id TEXT, -- Google Drive folder ID
        status TEXT DEFAULT 'active', -- 'active' | 'archived'
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS project_members (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
        user_id UUID REFERENCES users(id) ON DELETE CASCADE,
        invited_email TEXT, -- for pending invites before signup
        role TEXT DEFAULT 'reviewer', -- 'reviewer' | 'editor'
        joined_at TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(project_id, user_id)
      );

      CREATE TABLE IF NOT EXISTS videos (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        project_id UUID REFERENCES projects(id) ON DELETE CASCADE,
        drive_file_id TEXT NOT NULL, -- Google Drive file ID
        name TEXT NOT NULL,
        duration FLOAT, -- seconds
        thumbnail_url TEXT,
        version INT DEFAULT 1,
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE TABLE IF NOT EXISTS comments (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        video_id UUID REFERENCES videos(id) ON DELETE CASCADE,
        user_id UUID REFERENCES users(id),
        timecode FLOAT NOT NULL, -- seconds
        body TEXT NOT NULL,
        resolved BOOLEAN DEFAULT FALSE,
        parent_id UUID REFERENCES comments(id), -- for threaded replies
        created_at TIMESTAMPTZ DEFAULT NOW()
      );

      CREATE INDEX IF NOT EXISTS idx_comments_video_id ON comments(video_id);
      CREATE INDEX IF NOT EXISTS idx_videos_project_id ON videos(project_id);
      CREATE INDEX IF NOT EXISTS idx_project_members_project_id ON project_members(project_id);
    `);
    console.log('✅ Migration complete');
  } finally {
    client.release();
    await pool.end();
  }
}

migrate().catch(err => {
  console.error('Migration failed:', err);
  process.exit(1);
});
