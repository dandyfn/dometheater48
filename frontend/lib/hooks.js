'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from './auth';

// Membaca query string (?genre=horor) tanpa perlu Suspense.
export function useQuery() {
  const [q, setQ] = useState(null);
  useEffect(() => {
    const read = () => setQ(Object.fromEntries(new URLSearchParams(window.location.search)));
    read();
    window.addEventListener('popstate', read);
    return () => window.removeEventListener('popstate', read);
  }, []);
  return q;
}

// Arahkan ke halaman masuk jika belum login. Kembalikan user (atau null saat masih memeriksa).
export function useRequireAuth({ admin = false } = {}) {
  const { user, ready } = useAuth();
  const router = useRouter();
  useEffect(() => {
    if (!ready) return;
    if (!user) router.replace(`/masuk?next=${encodeURIComponent(window.location.pathname)}`);
    else if (admin && user.role !== 'admin') router.replace('/beranda');
  }, [ready, user, admin, router]);
  if (!ready || !user || (admin && user.role !== 'admin')) return null;
  return user;
}

export function useToast() {
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    if (!msg) return undefined;
    const t = setTimeout(() => setMsg(null), 2600);
    return () => clearTimeout(t);
  }, [msg]);
  const node = msg ? <div className="toast" role="status">{msg}</div> : null;
  return [node, setMsg];
}
