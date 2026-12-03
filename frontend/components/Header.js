'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/lib/auth';
import SearchBox from './SearchBox';
import { Avatar, Logo, PlusIcon } from './ui';

export default function Header() {
  const { user, ready, signOut } = useAuth();
  const [menu, setMenu] = useState(false);
  const router = useRouter();
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => { if (ref.current && !ref.current.contains(e.target)) setMenu(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  return (
    <header className="site-header">
      <div className="inner">
        <Logo href={user ? '/beranda' : '/'} />
        <SearchBox placeholder="Cari judul, penulis, atau tag…" />
        {ready && user && (
          <>
            <Link href="/tulis" className="btn btn-primary"><PlusIcon />Tulis cerita</Link>
            <div style={{ position: 'relative' }} ref={ref}>
              <button type="button" onClick={() => setMenu(!menu)} aria-expanded={menu} aria-label="Menu akun"
                style={{ border: 0, background: 'transparent', padding: 0, cursor: 'pointer', display: 'flex' }}>
                <Avatar user={user} size={44} />
              </button>
              {menu && (
                <div className="dropdown" style={{ left: 'auto', right: 0, width: 220 }}>
                  <span className="small" style={{ padding: '8px 12px', fontWeight: 700 }}>@{user.username}</span>
                  <Link href={`/profil/${user.username}`} onClick={() => setMenu(false)}>Profil saya</Link>
                  <Link href="/tulis" onClick={() => setMenu(false)}>Ceritaku</Link>
                  {user.role === 'admin' && <Link href="/admin" onClick={() => setMenu(false)}>Dashboard admin</Link>}
                  <button type="button" onClick={() => { signOut(); setMenu(false); router.push('/'); }}>Keluar</button>
                </div>
              )}
            </div>
          </>
        )}
        {ready && !user && (
          <>
            <Link href="/masuk" className="btn">Masuk</Link>
            <Link href="/masuk?mode=daftar" className="btn btn-primary">Daftar</Link>
          </>
        )}
      </div>
    </header>
  );
}
