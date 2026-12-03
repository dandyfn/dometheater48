'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import SimpleCard from '@/components/SimpleCard';

export default function LupaSandi() {
  const [email, setEmail] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState('');
  const submit = async (e) => {
    e.preventDefault();
    try { await api('/api/auth/forgot', { method: 'POST', body: { email }, auth: false }); setSent(true); } catch (e2) { setErr(e2.message); }
  };
  return (
    <SimpleCard title="Lupa kata sandi">
      {sent ? (
        <p className="notice notice-green">Jika email itu terdaftar, tautan untuk membuat kata sandi baru sudah dikirim. Di tahap lokal, tautannya muncul di terminal backend dan file backend/dev_emails.log.</p>
      ) : (
        <form className="stack gap-16" onSubmit={submit}>
          <label className="field">Email akun<input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required /></label>
          {err && <p className="error">{err}</p>}
          <button className="btn btn-dark" type="submit">Kirim tautan</button>
        </form>
      )}
      <Link href="/masuk" className="small">Kembali ke halaman masuk</Link>
    </SimpleCard>
  );
}
