'use client';
import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';

interface Video {
  id: string;
  name: string;
  duration: number;
  thumbnail_url: string;
  created_at: string;
}

interface Member {
  id: string;
  email: string;
  name: string;
  avatar: string;
  invited_email: string;
}

interface Project {
  id: string;
  name: string;
  description: string;
  drive_folder_id: string;
  videos: Video[];
  members: Member[];
}

function formatDuration(s: number) {
  if (!s) return '--:--';
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, '0')}`;
}

export default function ProjectDetailPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const projectId = params.id as string;

  const [project, setProject] = useState<Project | null>(null);
  const [syncing, setSyncing] = useState(false);
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviting, setInviting] = useState(false);
  const [inviteMsg, setInviteMsg] = useState('');

  useEffect(() => {
    if (!loading && !user) router.push('/');
  }, [user, loading, router]);

  useEffect(() => {
    if (user && projectId) {
      api.get(`/api/projects/${projectId}`).then(setProject);
    }
  }, [user, projectId]);

  const syncVideos = async () => {
    setSyncing(true);
    try {
      const result = await api.post(`/api/videos/sync/${projectId}`, {});
      setInviteMsg(`Synced ${result.synced} new video(s) from Drive`);
      const updated = await api.get(`/api/projects/${projectId}`);
      setProject(updated);
    } catch (e: any) {
      setInviteMsg(`Sync failed: ${e.message}`);
    } finally {
      setSyncing(false);
    }
  };

  const inviteMember = async () => {
    if (!inviteEmail.trim()) return;
    setInviting(true);
    try {
      await api.post(`/api/projects/${projectId}/invite`, { email: inviteEmail });
      setInviteMsg(`Invite sent to ${inviteEmail}`);
      setInviteEmail('');
      const updated = await api.get(`/api/projects/${projectId}`);
      setProject(updated);
    } catch (e: any) {
      setInviteMsg(`Error: ${e.message}`);
    } finally {
      setInviting(false);
    }
  };

  if (!project) return (
    <div className="min-h-screen bg-[#1A1A1A] flex items-center justify-center">
      <div className="text-[#555] text-sm">Loading project...</div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#1A1A1A]">
      <header className="border-b border-[#222] px-6 py-4 flex items-center gap-4">
        <button onClick={() => router.push('/projects')} className="text-[#555] hover:text-[#888] transition-colors">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-5 h-5">
            <path d="M19 12H5M12 5l-7 7 7 7" />
          </svg>
        </button>
        <div>
          <h1 className="text-[#F5F5F3] font-semibold text-sm">{project.name}</h1>
          {project.description && <p className="text-[#555] text-xs">{project.description}</p>}
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 grid grid-cols-3 gap-8">
        {/* Videos - left 2/3 */}
        <div className="col-span-2">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[#F5F5F3] font-medium text-sm">Videos</h2>
            <button
              onClick={syncVideos}
              disabled={syncing || !project.drive_folder_id}
              className="text-xs bg-[#4A5E35] text-[#F5F5F3] px-3 py-1.5 rounded-lg hover:bg-[#556b3e] disabled:opacity-40 transition-colors"
            >
              {syncing ? 'Syncing...' : '↻ Sync from Drive'}
            </button>
          </div>

          {inviteMsg && (
            <div className="mb-4 text-xs text-[#7a9b55] bg-[#4A5E35]/10 border border-[#4A5E35]/20 rounded-lg px-3 py-2">
              {inviteMsg}
            </div>
          )}

          {project.videos.length === 0 ? (
            <div className="border border-dashed border-[#222] rounded-xl p-10 text-center">
              <p className="text-[#444] text-sm">No videos yet.</p>
              <p className="text-[#333] text-xs mt-1">
                {project.drive_folder_id
                  ? 'Click "Sync from Drive" to import videos from your linked folder.'
                  : 'Link a Google Drive folder to this project to import videos.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {project.videos.map(video => (
                <div
                  key={video.id}
                  onClick={() => router.push(`/review/${video.id}`)}
                  className="flex items-center gap-4 bg-[#111] border border-[#1e1e1e] rounded-xl p-4 cursor-pointer hover:border-[#4A5E35] transition-colors group"
                >
                  {video.thumbnail_url ? (
                    <img
                      src={video.thumbnail_url}
                      alt={video.name}
                      className="w-20 h-12 object-cover rounded-lg flex-shrink-0"
                    />
                  ) : (
                    <div className="w-20 h-12 bg-[#222] rounded-lg flex items-center justify-center flex-shrink-0">
                      <svg viewBox="0 0 24 24" fill="none" stroke="#444" strokeWidth="2" className="w-5 h-5">
                        <polygon points="5 3 19 12 5 21 5 3" />
                      </svg>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <p className="text-[#F5F5F3] text-sm font-medium truncate group-hover:text-white">{video.name}</p>
                    <p className="text-[#444] text-xs mt-0.5">{formatDuration(video.duration)}</p>
                  </div>
                  <span className="text-[#4A5E35] text-xs opacity-0 group-hover:opacity-100 transition-opacity">
                    Open →
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Sidebar - right 1/3 */}
        <div className="space-y-6">
          {/* Invite */}
          <div>
            <h2 className="text-[#F5F5F3] font-medium text-sm mb-3">Invite Client</h2>
            <div className="space-y-2">
              <input
                type="email"
                placeholder="client@company.com"
                value={inviteEmail}
                onChange={e => setInviteEmail(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && inviteMember()}
                className="w-full bg-[#111] border border-[#2a2a2a] rounded-lg px-3 py-2 text-[#F5F5F3] text-sm placeholder-[#444] focus:outline-none focus:border-[#4A5E35]"
              />
              <button
                onClick={inviteMember}
                disabled={inviting || !inviteEmail.trim()}
                className="w-full bg-[#4A5E35] text-[#F5F5F3] text-sm font-medium py-2 rounded-lg hover:bg-[#556b3e] disabled:opacity-40 transition-colors"
              >
                {inviting ? 'Sending...' : 'Send Invite'}
              </button>
            </div>
          </div>

          {/* Members */}
          <div>
            <h2 className="text-[#F5F5F3] font-medium text-sm mb-3">Members</h2>
            <div className="space-y-2">
              {project.members.map(member => (
                <div key={member.id} className="flex items-center gap-2.5">
                  {member.avatar ? (
                    <img src={member.avatar} alt={member.name} className="w-6 h-6 rounded-full" />
                  ) : (
                    <div className="w-6 h-6 bg-[#333] rounded-full flex items-center justify-center">
                      <span className="text-[#888] text-xs">
                        {(member.name || member.invited_email || '?')[0].toUpperCase()}
                      </span>
                    </div>
                  )}
                  <div className="min-w-0">
                    <p className="text-[#F5F5F3] text-xs font-medium truncate">
                      {member.name || member.invited_email}
                    </p>
                    {member.name && (
                      <p className="text-[#444] text-xs truncate">{member.email}</p>
                    )}
                  </div>
                </div>
              ))}
              {project.members.length === 0 && (
                <p className="text-[#444] text-xs">No members yet. Invite a client above.</p>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
