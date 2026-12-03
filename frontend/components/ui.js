'use client';
import { useEffect, useRef } from 'react';
import Link from 'next/link';
import { initials } from '@/lib/api';

export function Logo({ href = '/', size = 26, color, suffix }) {
  return (
    <Link href={href} className="logo" style={{ fontSize: size, color }}>
      dometheater48{suffix ? <span style={{ fontFamily: 'var(--sans)', fontStyle: 'normal', fontSize: 12, fontWeight: 700, marginLeft: 6 }}>{suffix}</span> : null}
    </Link>
  );
}

export function Avatar({ user, size = 40, url, name }) {
  const src = url || (user && user.avatar_url);
  const label = name || (user && (user.display_name || user.username));
  if (src) return <img src={src} alt="" className="avatar" style={{ width: size, height: size }} />;
  return <span className="avatar" style={{ width: size, height: size, fontSize: Math.max(11, size * 0.32) }}>{initials(label)}</span>;
}

export function Footer() {
  return (
    <footer className="site-footer">
      Aturan Komunitas: tanpa konten seksual tentang member dan tanpa romance yang melibatkan member di bawah 18 tahun.
      <br />dometheater48 adalah proyek fan, tidak berafiliasi dengan JKT48 maupun manajemennya.
    </footer>
  );
}

export function Loading({ text = 'Memuat…' }) {
  return <div className="loading">{text}</div>;
}

// Kotak error halaman. Otomatis digulir ke tengah layar supaya tidak terlewat.
export function ErrorBox({ error }) {
  const ref = useRef(null);
  useEffect(() => {
    if (error && ref.current) ref.current.scrollIntoView({ behavior: 'smooth', block: 'center' });
  }, [error]);
  if (!error) return null;
  return <p ref={ref} className="notice notice-pink" role="alert">{String(error)}</p>;
}

// Pesan error tepat di bawah satu kolom isian.
export function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <span id={id} className="field-error" role="alert">
      <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true" style={{ flex: 'none', marginTop: 1 }}>
        <circle cx="12" cy="12" r="10" fill="#E11D48" /><path d="M12 7v6M12 16.5v.5" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" />
      </svg>
      <span>{children}</span>
    </span>
  );
}

export function FieldOk({ children }) {
  if (!children) return null;
  return <span className="field-ok">{children}</span>;
}

export function Empty({ children }) {
  return <div className="panel center muted" style={{ padding: 40 }}>{children}</div>;
}

export const HeartIcon = ({ filled, size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill={filled ? '#E11D48' : 'none'} stroke="#E11D48" strokeWidth="2" aria-hidden="true">
    <path d="M12 21s-7-4.5-9.5-9A5.5 5.5 0 0112 6a5.5 5.5 0 019.5 6c-2.5 4.5-9.5 9-9.5 9z" />
  </svg>
);
export const CommentIcon = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M21 12a8 8 0 01-11.6 7.1L4 20l1-4.6A8 8 0 1121 12z" /></svg>
);
export const ShareIcon = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" /></svg>
);
export const SearchIcon = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#8A6B7A" strokeWidth="2" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
);
export const PlusIcon = ({ size = 16, color = '#fff' }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.5" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
);
