'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { SearchIcon } from './ui';

export default function SearchBox({ variant = 'pill', placeholder = 'Cari judul cerita atau penulis' }) {
  const [q, setQ] = useState('');
  const [res, setRes] = useState(null);
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const box = useRef(null);

  useEffect(() => {
    const term = q.trim();
    if (!term) { setRes(null); return undefined; }
    const t = setTimeout(async () => {
      try { setRes(await api(`/api/search?q=${encodeURIComponent(term)}`, { auth: false })); } catch { setRes({ stories: [], authors: [] }); }
    }, 250);
    return () => clearTimeout(t);
  }, [q]);

  useEffect(() => {
    const close = (e) => { if (box.current && !box.current.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const submit = (e) => { e.preventDefault(); if (q.trim()) { setOpen(false); router.push(`/cari?q=${encodeURIComponent(q.trim())}`); } };
  const items = res ? [
    ...res.stories.slice(0, 5).map((s) => ({ key: `s${s.id}`, href: `/cerita/${s.id}`, label: s.title, kind: 'Cerita' })),
    ...res.authors.slice(0, 4).map((a) => ({ key: `a${a.id}`, href: `/profil/${a.username}`, label: `@${a.username}`, kind: 'Penulis' })),
  ] : [];

  const labelStyle = variant === 'square'
    ? { display: 'flex', alignItems: 'center', gap: 10, height: 46, border: '1px solid #DCCFD5', borderRadius: 6, padding: '0 12px', background: '#fff' }
    : undefined;

  return (
    <form className="search-box" ref={box} onSubmit={submit} role="search">
      <label style={labelStyle}>
        <SearchIcon />
        <span className="sr-only">Telusuri cerita atau penulis</span>
        <input value={q} onChange={(e) => { setQ(e.target.value); setOpen(true); }} onFocus={() => setOpen(true)} placeholder={placeholder} />
      </label>
      {open && q.trim() && res && (
        <div className="dropdown">
          {items.map((it) => (
            <Link key={it.key} href={it.href} onClick={() => setOpen(false)}>{it.label}<span className="tiny muted" style={{ fontWeight: 500 }}>{it.kind}</span></Link>
          ))}
          {!items.length && <span className="small muted" style={{ padding: 12 }}>Tidak ada hasil untuk &quot;{q}&quot;</span>}
          {!!items.length && <button type="submit" className="small" style={{ color: 'var(--red-deep)' }}>Lihat semua hasil</button>}
        </div>
      )}
    </form>
  );
}
