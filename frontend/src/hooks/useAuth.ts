'use client';
import { useEffect, useState } from 'react';
import { api, clearToken } from '@/lib/api';

export interface User {
  id: string;
  email: string;
  name: string;
  avatar: string;
  role: string;
}

export function useAuth() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('sh_token');
    if (!token) { setLoading(false); return; }

    api.get('/api/auth/me')
      .then(setUser)
      .catch(() => clearToken())
      .finally(() => setLoading(false));
  }, []);

  const logout = () => {
    clearToken();
    setUser(null);
    window.location.href = '/';
  };

  return { user, loading, logout };
}
