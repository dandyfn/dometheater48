'use client';
import { useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useQuery } from '@/lib/hooks';
import SimpleCard from '@/components/SimpleCard';
import { FieldError } from '@/components/ui';
import { explainPassword } from '@/lib/validate';

export default function ResetSandi() {
  const query = useQuery();
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [done, setDone] = useState(false);
  const [err, setErr] = useState('');
  const [fe, setFe] = useState({});
  const submit = async (e) => {
    e.preventDefault();
    setErr('');
    const e1 = explainPassword(pw);
    const errs = e1 ? { password: e1 } : pw !== pw2 ? { again: 'Belum sama dengan kata sandi baru di atas.' } : {};
    setFe(errs);
    if (Object.keys(errs).length) return;
    try { await api('/api/auth/reset', { method: 'POST', body: { token: query.token, password: pw }, auth: false }); setDone(true); }
    catch (e2) { if (e2.errors) setFe(e2.errors); else setErr(e2.message); }
  };
  return (
    <SimpleCard title="Buat kata sandi baru">
      {done ? <p className="notice notice-green">Kata sandi sudah diganti. Silakan masuk.</p> : (
        <form className="stack gap-16" onSubmit={submit} noValidate>
          <label className="field">Kata sandi baru<input className={`input ${fe.password ? 'input-invalid' : ''}`} type="password" value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={fe.password ? true : undefined} /><FieldError id="r-pw">{fe.password}</FieldError></label>
          <label className="field">Ulangi kata sandi<input className={`input ${fe.again ? 'input-invalid' : ''}`} type="password" value={pw2} onChange={(e) => setPw2(e.target.value)} aria-invalid={fe.again ? true : undefined} /><FieldError id="r-again">{fe.again}</FieldError></label>
          {err && <p className="error">{err}</p>}
          <button className="btn btn-dark" type="submit" disabled={!query || !query.token}>Simpan</button>
        </form>
      )}
      <Link href="/masuk" className="small">Ke halaman masuk</Link>
    </SimpleCard>
  );
}
