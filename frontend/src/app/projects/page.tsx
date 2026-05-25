'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';

interface Project {
  id: string;
  name: string;
  description: string;
  video_count: number;
  member_count: number;
  created_at: string;
  status: string;
}

export default function ProjectsPage() {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const [projects, setProjects] = useState<Project[]>([]);
  const [showNew, setShowNew] = useState(false);
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newFolder, setNewFolder] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.push('/');
  }, [user, loading, router]);

  useEffect(() => {
    if (user) api.get('/api/projects').then(setProjects);
  }, [user]);

  const createProject = async () => {
    if (!newName.trim()) return;
    setCreating(true);
    try {
      const project = await api.post('/api/projects', {
        name: newName,
        description: newDesc,
        drive_folder_id: newFolder,
      });
      setProjects(prev => [project, ...prev]);
      setShowNew(false);
      setNewName(''); setNewDesc(''); setNewFolder('');
    } finally {
      setCreating(false);
    }
  };

  if (loading) return (
    <div className="min-h-screen bg-[#1A1A1A] flex items-center justify-center">
      <div className="text-[#555] text-sm">Loading...</div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#1A1A1A]">
      {/* Header */}
      <header className="border-b border-[#222] px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 bg-[#4A5E35] rounded-md flex items-center justify-center">
            <svg viewBox="0 0 24 24" fill="none" className="w-4 h-4" stroke="#F5F5F3" strokeWidth="2.5">
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
          </div>
          <span className="text-[#F5F5F3] font-semibold text-sm tracking-tight">Simplehaus Review</span>
        </div>
        <div className="flex items-center gap-4">
          {user?.avatar && (
            <img src={user.avatar} alt={user.name} className="w-7 h-7 rounded-full" />
          )}
          <span className="text-[#888] text-sm">{user?.name}</span>
          <button onClick={logout} className="text-[#555] text-sm hover:text-[#888] transition-colors">
            Sign out
          </button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-10">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-[#F5F5F3] text-2xl font-semibold">Projects</h1>
            <p className="text-[#555] text-sm mt-1">Video review workspaces for your clients</p>
          </div>
          <button
            onClick={() => setShowNew(true)}
            className="bg-[#4A5E35] text-[#F5F5F3] text-sm font-medium px-4 py-2 rounded-lg hover:bg-[#556b3e] transition-colors"
          >
            + New Project
          </button>
        </div>

        {/* New project form */}
        {showNew && (
          <div className="bg-[#111] border border-[#2a2a2a] rounded-xl p-6 mb-6">
            <h3 className="text-[#F5F5F3] font-medium mb-4">New Project</h3>
            <div className="space-y-3">
              <input
                type="text"
                placeholder="Project name (e.g. Clockworks Customer Story)"
                value={newName}
                onChange={e => setNewName(e.target.value)}
                className="w-full bg-[#1A1A1A] border border-[#2a2a2a] rounded-lg px-4 py-2.5 text-[#F5F5F3] text-sm placeholder-[#444] focus:outline-none focus:border-[#4A5E35]"
              />
              <input
                type="text"
                placeholder="Description (optional)"
                value={newDesc}
                onChange={e => setNewDesc(e.target.value)}
                className="w-full bg-[#1A1A1A] border border-[#2a2a2a] rounded-lg px-4 py-2.5 text-[#F5F5F3] text-sm placeholder-[#444] focus:outline-none focus:border-[#4A5E35]"
              />
              <input
                type="text"
                placeholder="Google Drive Folder ID (from folder URL)"
                value={newFolder}
                onChange={e => setNewFolder(e.target.value)}
                className="w-full bg-[#1A1A1A] border border-[#2a2a2a] rounded-lg px-4 py-2.5 text-[#F5F5F3] text-sm placeholder-[#444] focus:outline-none focus:border-[#4A5E35]"
              />
              <p className="text-[#444] text-xs">
                Folder ID is the string after /folders/ in your Drive URL
              </p>
            </div>
            <div className="flex gap-3 mt-4">
              <button
                onClick={createProject}
                disabled={creating || !newName.trim()}
                className="bg-[#4A5E35] text-[#F5F5F3] text-sm font-medium px-4 py-2 rounded-lg hover:bg-[#556b3e] disabled:opacity-40 transition-colors"
              >
                {creating ? 'Creating...' : 'Create Project'}
              </button>
              <button
                onClick={() => setShowNew(false)}
                className="text-[#555] text-sm px-4 py-2 hover:text-[#888] transition-colors"
              >
                Cancel
              </button>
            </div>
          </div>
        )}

        {/* Project grid */}
        {projects.length === 0 ? (
          <div className="text-center py-20 border border-dashed border-[#222] rounded-xl">
            <div className="text-[#333] text-4xl mb-3">🎬</div>
            <p className="text-[#555] text-sm">No projects yet. Create your first one above.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {projects.map(project => (
              <div
                key={project.id}
                onClick={() => router.push(`/projects/${project.id}`)}
                className="bg-[#111] border border-[#1e1e1e] rounded-xl p-5 cursor-pointer hover:border-[#4A5E35] transition-colors group"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="w-9 h-9 bg-[#4A5E35]/20 rounded-lg flex items-center justify-center">
                    <svg viewBox="0 0 24 24" fill="none" className="w-5 h-5" stroke="#4A5E35" strokeWidth="2">
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                  </div>
                  <span className={`text-xs px-2 py-0.5 rounded-full ${
                    project.status === 'active'
                      ? 'bg-[#4A5E35]/20 text-[#7a9b55]'
                      : 'bg-[#333] text-[#666]'
                  }`}>
                    {project.status}
                  </span>
                </div>
                <h3 className="text-[#F5F5F3] font-medium text-sm mb-1 group-hover:text-white">{project.name}</h3>
                {project.description && (
                  <p className="text-[#555] text-xs mb-3 line-clamp-2">{project.description}</p>
                )}
                <div className="flex items-center gap-4 text-[#444] text-xs mt-3">
                  <span>{project.video_count || 0} video{project.video_count !== 1 ? 's' : ''}</span>
                  <span>{project.member_count || 0} member{project.member_count !== 1 ? 's' : ''}</span>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
