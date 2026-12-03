'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useQuery } from '@/lib/hooks';
import SimpleCard from '@/components/SimpleCard';

export default function VerifikasiEmail() {
  const query = useQuery();
  const { refresh, user } = useAuth();
  const [state, setState] = useState({ status: 'loading' });
  useEffect(() => {
    if (!query) return;
    if (!query.token) { setState({ status: 'error', msg: 'Token tidak ada di tautan' }); return; }
    api('/api/auth/verify-email', { method: 'POST', body: { token: query.token }, auth: false })
      .then((r) => { setState({ status: 'ok', email: r.email }); refresh(); })
      .catch((e) => setState({ status: 'error', msg: e.message }));
  }, [query, refresh]);
  return (
    <SimpleCard title="Konfirmasi email">
      {state.status === 'loading' && <p className="muted">Memeriksa tautan…</p>}
      {state.status === 'ok' && <p className="notice notice-green">Email {state.email} sudah dikonfirmasi. Akunmu aktif.</p>}
      {state.status === 'error' && <p className="notice notice-pink">{state.msg}</p>}
      {user ? <Link href="/beranda" className="btn btn-primary">Ke beranda</Link> : <Link href="/masuk" className="btn btn-primary">Masuk sekarang</Link>}
    </SimpleCard>
  );
}
