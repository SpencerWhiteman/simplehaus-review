'use client';
import { useEffect, useRef, useState, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/hooks/useAuth';
import { formatTimecode } from '@/lib/timecode';

interface Comment {
  id: string;
  timecode: number;
  body: string;
  resolved: boolean;
  user_name: string;
  user_avatar: string;
  user_email: string;
  created_at: string;
  parent_id: string | null;
  replies: Comment[];
}

interface Video {
  id: string;
  name: string;
  duration: number;
  drive_file_id: string;
}

export default function ReviewPage() {
  const { user, loading } = useAuth();
  const router = useRouter();
  const params = useParams();
  const videoId = params.videoId as string;

  const videoRef = useRef<HTMLVideoElement>(null);
  const [video, setVideo] = useState<Video | null>(null);
  const [streamUrl, setStreamUrl] = useState('');
  const [accessToken, setAccessToken] = useState('');
  const [comments, setComments] = useState<Comment[]>([]);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [newComment, setNewComment] = useState('');
  const [postingAt, setPostingAt] = useState<number | null>(null);
  const [activeReply, setActiveReply] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [hoveredTimecode, setHoveredTimecode] = useState<number | null>(null);

  useEffect(() => {
    if (!loading && !user) router.push('/');
  }, [user, loading, router]);

  useEffect(() => {
    if (!user || !videoId) return;

    // Fetch video metadata
    api.get(`/api/projects`).then(async () => {
      // Get stream URL
      const streamData = await api.get(`/api/videos/${videoId}/stream-url`);
      setStreamUrl(streamData.streamUrl);
      setAccessToken(streamData.accessToken);
      // Simple video info from stream data
      setVideo({ id: videoId, name: 'Video', duration: 0, drive_file_id: streamData.driveFileId });
    });

    // Fetch comments
    api.get(`/api/comments/video/${videoId}`).then(setComments);
  }, [user, videoId]);

  const handleTimeUpdate = () => {
    if (videoRef.current) setCurrentTime(videoRef.current.currentTime);
  };

  const handleLoadedMetadata = () => {
    if (videoRef.current) setDuration(videoRef.current.duration);
  };

  const seekTo = (time: number) => {
    if (videoRef.current) {
      videoRef.current.currentTime = time;
      videoRef.current.pause();
      setIsPlaying(false);
    }
  };

  const togglePlay = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const captureTimecode = () => {
    if (videoRef.current) {
      videoRef.current.pause();
      setIsPlaying(false);
      setPostingAt(videoRef.current.currentTime);
    }
  };

  const submitComment = async () => {
    if (!newComment.trim() || postingAt === null) return;
    const comment = await api.post('/api/comments', {
      video_id: videoId,
      timecode: postingAt,
      body: newComment,
    });
    setComments(prev => [...prev, comment].sort((a, b) => a.timecode - b.timecode));
    setNewComment('');
    setPostingAt(null);
  };

  const submitReply = async (parentId: string, parentTimecode: number) => {
    if (!replyText.trim()) return;
    const reply = await api.post('/api/comments', {
      video_id: videoId,
      timecode: parentTimecode,
      body: replyText,
      parent_id: parentId,
    });
    setComments(prev =>
      prev.map(c => c.id === parentId ? { ...c, replies: [...c.replies, reply] } : c)
    );
    setReplyText('');
    setActiveReply(null);
  };

  const resolveComment = async (id: string) => {
    const updated = await api.patch(`/api/comments/${id}/resolve`);
    setComments(prev => prev.map(c => c.id === id ? { ...c, resolved: updated.resolved } : c));
  };

  // Comments positioned on timeline
  const commentMarkers = comments.filter(c => !c.parent_id);

  if (!streamUrl) return (
    <div className="min-h-screen bg-[#1A1A1A] flex items-center justify-center">
      <div className="text-[#555] text-sm">Loading video...</div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#111] flex flex-col">
      {/* Top bar */}
      <header className="border-b border-[#1e1e1e] px-5 py-3 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="text-[#555] hover:text-[#888] transition-colors">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-4 h-4">
              <path d="M19 12H5M12 5l-7 7 7 7" />
            </svg>
          </button>
          <span className="text-[#F5F5F3] text-sm font-medium">
            {video?.name || 'Review'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[#555] text-xs">
          {user?.avatar && <img src={user.avatar} alt="" className="w-6 h-6 rounded-full" />}
          <span>{user?.name}</span>
        </div>
      </header>

      <div className="flex flex-1 overflow-hidden">
        {/* Video panel */}
        <div className="flex-1 flex flex-col bg-black">
          {/* Video */}
          <div className="flex-1 flex items-center justify-center bg-[#0a0a0a]">
            <video
              ref={videoRef}
              className="max-h-full max-w-full"
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              src={`${streamUrl}&access_token=${accessToken}`}
              controls={false}
            />
          </div>

          {/* Controls */}
          <div className="bg-[#111] border-t border-[#1e1e1e] px-5 py-3">
            {/* Timeline with comment markers */}
            <div className="relative mb-3">
              <div
                className="w-full h-1.5 bg-[#222] rounded-full cursor-pointer relative"
                onClick={(e) => {
                  const rect = e.currentTarget.getBoundingClientRect();
                  const pct = (e.clientX - rect.left) / rect.width;
                  seekTo(pct * duration);
                }}
              >
                {/* Progress */}
                <div
                  className="h-full bg-[#4A5E35] rounded-full"
                  style={{ width: duration ? `${(currentTime / duration) * 100}%` : '0%' }}
                />
                {/* Comment markers on timeline */}
                {duration > 0 && commentMarkers.map(c => (
                  <button
                    key={c.id}
                    title={`${formatTimecode(c.timecode)}: ${c.body}`}
                    onClick={(e) => { e.stopPropagation(); seekTo(c.timecode); }}
                    onMouseEnter={() => setHoveredTimecode(c.timecode)}
                    onMouseLeave={() => setHoveredTimecode(null)}
                    className={`absolute top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full border-2 border-[#111] transition-transform hover:scale-150 ${
                      c.resolved ? 'bg-[#4A5E35]' : 'bg-amber-400'
                    }`}
                    style={{ left: `${(c.timecode / duration) * 100}%`, transform: 'translate(-50%, -50%)' }}
                  />
                ))}
              </div>
            </div>

            {/* Playback controls */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <button onClick={togglePlay} className="text-[#F5F5F3] hover:text-white transition-colors">
                  {isPlaying ? (
                    <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
                      <rect x="6" y="4" width="4" height="16" rx="1" />
                      <rect x="14" y="4" width="4" height="16" rx="1" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="currentColor" className="w-6 h-6">
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                  )}
                </button>
                <span className="text-[#888] text-xs font-mono">
                  {formatTimecode(currentTime)} / {formatTimecode(duration)}
                </span>
              </div>

              <button
                onClick={captureTimecode}
                className="flex items-center gap-2 text-xs bg-amber-400/10 text-amber-400 border border-amber-400/20 px-3 py-1.5 rounded-lg hover:bg-amber-400/20 transition-colors"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="w-3.5 h-3.5">
                  <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                </svg>
                Comment at {formatTimecode(currentTime)}
              </button>
            </div>

            {/* New comment form */}
            {postingAt !== null && (
              <div className="mt-3 bg-[#1a1a1a] border border-[#2a2a2a] rounded-xl p-3">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-xs font-mono text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded">
                    {formatTimecode(postingAt)}
                  </span>
                  <span className="text-[#555] text-xs">Adding comment at this timecode</span>
                </div>
                <textarea
                  autoFocus
                  value={newComment}
                  onChange={e => setNewComment(e.target.value)}
                  placeholder="What needs to change? Be specific..."
                  className="w-full bg-[#111] border border-[#2a2a2a] rounded-lg px-3 py-2 text-[#F5F5F3] text-sm placeholder-[#444] focus:outline-none focus:border-[#4A5E35] resize-none"
                  rows={2}
                  onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) submitComment(); }}
                />
                <div className="flex items-center gap-2 mt-2">
                  <button
                    onClick={submitComment}
                    disabled={!newComment.trim()}
                    className="text-xs bg-[#4A5E35] text-[#F5F5F3] px-3 py-1.5 rounded-lg hover:bg-[#556b3e] disabled:opacity-40 transition-colors"
                  >
                    Post Comment
                  </button>
                  <button
                    onClick={() => { setPostingAt(null); setNewComment(''); }}
                    className="text-xs text-[#555] hover:text-[#888] transition-colors"
                  >
                    Cancel
                  </button>
                  <span className="text-[#333] text-xs ml-auto">⌘↵ to post</span>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Comments sidebar */}
        <div className="w-80 border-l border-[#1e1e1e] flex flex-col bg-[#111] overflow-hidden">
          <div className="px-4 py-3 border-b border-[#1e1e1e] flex items-center justify-between">
            <span className="text-[#F5F5F3] text-sm font-medium">
              Comments
              {comments.length > 0 && (
                <span className="ml-2 text-xs text-[#555]">{comments.filter(c => !c.resolved && !c.parent_id).length} open</span>
              )}
            </span>
          </div>

          <div className="flex-1 overflow-y-auto">
            {comments.length === 0 ? (
              <div className="p-6 text-center">
                <p className="text-[#444] text-xs">No comments yet.</p>
                <p className="text-[#333] text-xs mt-1">Pause the video and click "Comment at [time]" to add one.</p>
              </div>
            ) : (
              <div className="divide-y divide-[#1a1a1a]">
                {commentMarkers.map(comment => (
                  <div
                    key={comment.id}
                    className={`p-4 cursor-pointer hover:bg-[#161616] transition-colors ${comment.resolved ? 'opacity-50' : ''}`}
                    onClick={() => seekTo(comment.timecode)}
                  >
                    {/* Comment header */}
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-2">
                        {comment.user_avatar ? (
                          <img src={comment.user_avatar} alt="" className="w-5 h-5 rounded-full" />
                        ) : (
                          <div className="w-5 h-5 bg-[#333] rounded-full flex items-center justify-center">
                            <span className="text-[#888] text-xs">{comment.user_name?.[0] || '?'}</span>
                          </div>
                        )}
                        <span className="text-[#888] text-xs">{comment.user_name}</span>
                      </div>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          seekTo(comment.timecode);
                        }}
                        className="text-xs font-mono text-amber-400/80 bg-amber-400/10 px-1.5 py-0.5 rounded hover:bg-amber-400/20 transition-colors"
                      >
                        {formatTimecode(comment.timecode)}
                      </button>
                    </div>

                    <p className="text-[#D0D0D0] text-sm leading-relaxed">{comment.body}</p>

                    {/* Replies */}
                    {comment.replies.length > 0 && (
                      <div className="mt-3 ml-3 space-y-2 border-l border-[#2a2a2a] pl-3">
                        {comment.replies.map(reply => (
                          <div key={reply.id}>
                            <div className="flex items-center gap-1.5 mb-0.5">
                              <span className="text-[#555] text-xs">{reply.user_name}</span>
                            </div>
                            <p className="text-[#888] text-xs leading-relaxed">{reply.body}</p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Actions */}
                    <div className="flex items-center gap-3 mt-2" onClick={e => e.stopPropagation()}>
                      <button
                        onClick={() => setActiveReply(activeReply === comment.id ? null : comment.id)}
                        className="text-xs text-[#555] hover:text-[#888] transition-colors"
                      >
                        Reply
                      </button>
                      <button
                        onClick={() => resolveComment(comment.id)}
                        className={`text-xs transition-colors ${comment.resolved ? 'text-[#4A5E35]' : 'text-[#555] hover:text-[#4A5E35]'}`}
                      >
                        {comment.resolved ? '✓ Resolved' : 'Resolve'}
                      </button>
                    </div>

                    {/* Reply input */}
                    {activeReply === comment.id && (
                      <div className="mt-2" onClick={e => e.stopPropagation()}>
                        <input
                          autoFocus
                          type="text"
                          value={replyText}
                          onChange={e => setReplyText(e.target.value)}
                          placeholder="Reply..."
                          onKeyDown={e => { if (e.key === 'Enter') submitReply(comment.id, comment.timecode); if (e.key === 'Escape') setActiveReply(null); }}
                          className="w-full bg-[#1a1a1a] border border-[#2a2a2a] rounded-lg px-3 py-1.5 text-[#F5F5F3] text-xs placeholder-[#444] focus:outline-none focus:border-[#4A5E35]"
                        />
                        <p className="text-[#333] text-xs mt-1">↵ to reply, Esc to cancel</p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
