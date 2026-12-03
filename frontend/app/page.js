'use client';
// Beranda tamu (belum login): judul besar, 2 foto member minggu ini, sedang tren, genre, ajakan menulis.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import SearchBox from '@/components/SearchBox';
import { Cover } from '@/components/StoryCard';
import { Logo } from '@/components/ui';

export default function LandingPage() {
  const { user, ready } = useAuth();
  const router = useRouter();
  const [photos, setPhotos] = useState([]);
  const [trend, setTrend] = useState([]);
  const [genres, setGenres] = useState([]);
  const [off, setOff] = useState(0);
  const [menu, setMenu] = useState(false);
  const menuRef = useRef(null);

  useEffect(() => { if (ready && user) router.replace('/beranda'); }, [ready, user, router]);
  useEffect(() => {
    api('/api/home/member-photos', { auth: false }).then(setPhotos).catch(() => {});
    api('/api/stories?sort=populer&limit=14', { auth: false }).then(setTrend).catch(() => {});
    api('/api/genres', { auth: false }).then(setGenres).catch(() => {});
    const close = (e) => { if (menuRef.current && !menuRef.current.contains(e.target)) setMenu(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const shown = trend.length ? Array.from({ length: Math.min(7, trend.length) }, (_, i) => trend[(i + off) % trend.length]) : [];

  return (
    <div style={{ background: '#fff', minHeight: '100vh' }}>
      <header className="site-header" style={{ borderColor: '#F3E6EA' }}>
        <div className="inner" style={{ maxWidth: 1280, padding: '12px 32px', gap: 22 }}>
          <Logo href="/" size={28} />
          <div style={{ position: 'relative' }} ref={menuRef}>
            <button type="button" className="btn btn-ghost" style={{ fontSize: 16, fontWeight: 700, color: 'var(--ink)' }} aria-expanded={menu} onClick={() => setMenu(!menu)}>
              Jelajahi <span aria-hidden="true">▾</span>
            </button>
            {menu && (
              <div className="dropdown" style={{ right: 'auto' }}>
                {genres.map((g) => <Link key={g.id} href={`/beranda?genre=${g.slug}`}>{g.name}</Link>)}
              </div>
            )}
          </div>
          <div style={{ flex: '0 1 380px' }}><SearchBox variant="square" /></div>
          <span className="grow" />
          <Link href="/masuk?next=/tulis" style={{ fontWeight: 700, color: 'var(--ink)' }}>Tulis</Link>
          <Link href="/masuk" style={{ fontWeight: 600, color: 'var(--ink)' }}>Masuk</Link>
          <Link href="/masuk?mode=daftar" style={{ fontWeight: 600, color: 'var(--ink)' }}>Daftar</Link>
        </div>
      </header>

      <section style={{ background: '#FDECEF', overflow: 'hidden' }}>
        <div className="row wrap gap-40" style={{ maxWidth: 1280, margin: '0 auto', padding: '40px 48px 60px' }}>
          <div className="stack gap-24" style={{ flex: '1 1 460px' }}>
            <h1 style={{ margin: 0, fontSize: 'clamp(44px, 6vw, 76px)', lineHeight: 1.02, fontWeight: 800, letterSpacing: -1.5 }}>Datang karena oshi. Bertahan karena cerita.</h1>
            <p style={{ margin: 0, fontSize: 21, lineHeight: 1.5, color: '#3F3240', maxWidth: 560 }}>Baca dan tulis cerita fandom yang hidup di tiap adegannya: latar, stiker, suara, dan video, dibaca sambil scroll seperti webtoon.</p>
            <Link href="/masuk?mode=daftar" className="btn btn-dark" style={{ alignSelf: 'flex-start', minHeight: 58, minWidth: 240, fontSize: 18 }}>Mulai</Link>
            <Link href="/masuk" style={{ fontSize: 17, fontWeight: 800, color: 'var(--ink)' }}>Sudah punya akun? Masuk</Link>
          </div>
          <div aria-hidden="true" style={{ flex: '1 1 460px', position: 'relative', height: 560, minWidth: 320 }}>
            {photos.map((p, i) => (
              <img key={p.id} src={p.url || ''} alt="" style={{ position: 'absolute', left: i ? '42%' : '2%', top: i ? 0 : 30, height: i ? 470 : 500, transform: `rotate(${i ? 5 : -4}deg)`, filter: 'drop-shadow(0 0 3px #fff) drop-shadow(0 10px 24px rgba(28,18,32,.25))' }} />
            ))}
            <div className="card row gap-12" style={{ position: 'absolute', left: '28%', top: 380, width: 300, padding: '16px 18px', boxShadow: '0 14px 34px rgba(28,18,32,.18)', border: 0 }}>
              <span className="avatar" style={{ width: 44, height: 44 }}>AT</span>
              <div className="stack gap-4 grow"><strong className="small">ayu.teater</strong><span className="small">dari antre tiket sampai nangis di bab 3 dalam satu malam</span></div>
              <span className="tiny muted center">♡<br />95</span>
            </div>
            <div className="card row gap-12" style={{ position: 'absolute', left: '44%', top: 470, width: 300, padding: '16px 18px', boxShadow: '0 14px 34px rgba(28,18,32,.18)', border: 0 }}>
              <span className="avatar" style={{ width: 44, height: 44, background: '#E9D5FF', color: '#6D28D9' }}>BO</span>
              <div className="stack gap-4 grow"><strong className="small">bima.oshi</strong><span className="small">Stikernya muncul pas adegan chant, aku teriak beneran</span></div>
              <span className="tiny muted center">♡<br />113</span>
            </div>
          </div>
        </div>
        <div className="stack gap-24" style={{ maxWidth: 1280, margin: '0 auto', padding: '0 48px 80px' }}>
          <h2 style={{ margin: 0, fontSize: 42, fontWeight: 800 }}>Sedang tren</h2>
          <div style={{ position: 'relative' }}>
            <div className="row gap-16" style={{ overflow: 'hidden', alignItems: 'stretch' }}>
              {shown.map((s, i) => (
                <Link key={`${s.id}-${i}`} href={`/cerita/${s.id}`} aria-label={s.title} style={{ flex: '0 0 calc((100% - 96px) / 7)', minWidth: 120, borderRadius: 6, overflow: 'hidden' }}>
                  <Cover story={s} style={{ borderRadius: 6 }} />
                </Link>
              ))}
              {!shown.length && <p className="muted">Belum ada cerita terbit.</p>}
            </div>
            {trend.length > 7 && (
              <button type="button" onClick={() => setOff((off + 1) % trend.length)} aria-label="Cerita berikutnya"
                style={{ position: 'absolute', right: -20, top: '50%', marginTop: -24, width: 48, height: 48, borderRadius: '50%', border: '1px solid #E5D7DD', background: '#fff', boxShadow: '0 4px 14px rgba(0,0,0,.12)', cursor: 'pointer', fontSize: 20 }}>›</button>
            )}
          </div>
        </div>
      </section>

      <section style={{ background: '#F6F4F5' }}>
        <div className="stack gap-24" style={{ maxWidth: 1280, margin: '0 auto', padding: '70px 48px' }}>
          <div className="stack gap-12" style={{ maxWidth: 640 }}>
            <h2 style={{ margin: 0, fontSize: 'clamp(36px, 5vw, 56px)', lineHeight: 1.1, fontWeight: 800 }}>Semua genre. Semua setlist. Semua kamu.</h2>
            <p style={{ margin: 0, fontSize: 20, lineHeight: 1.5, color: '#3F3240' }}>Temukan bacaan berikutnya, apa pun suasana hati atau oshi-mu (kami tidak menghakimi).</p>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(240px, 1fr))', gap: 20 }}>
            {genres.map((g) => (
              <Link key={g.id} href={`/beranda?genre=${g.slug}`} className="row gap-24" style={{ minHeight: 104, background: '#fff', borderRadius: 6, padding: '0 20px', fontSize: 19, fontWeight: 800, color: 'var(--ink)' }}>
                <span style={{ width: 72, height: 72, borderRadius: '50%', flex: 'none', background: `radial-gradient(circle at 30% 30%, #ffffffaa, ${g.color})` }} />{g.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section style={{ position: 'relative', minHeight: 560, overflow: 'hidden', background: 'linear-gradient(90deg,#FB7199 0 45%,#E9D5FF 45%)', padding: '80px 24px' }}>
        <div aria-hidden="true" className="hide-mobile" style={{ position: 'absolute', left: '8%', top: 90, width: 250, height: 330, borderRadius: 30, background: '#E11D48', color: '#fff', fontSize: 150, fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center', transform: 'rotate(-6deg)' }}>48</div>
        <div className="stack gap-16 center" style={{ position: 'relative', marginLeft: 'auto', marginRight: '8%', maxWidth: 480, background: '#fff', borderRadius: 4, padding: '56px 44px', alignItems: 'center' }}>
          <h2 style={{ margin: 0, fontSize: 42, lineHeight: 1.15, fontWeight: 800 }}>Tulis cerita oshi-mu sendiri</h2>
          <p style={{ margin: 0, fontSize: 18, lineHeight: 1.55, color: '#3F3240' }}>Rangkai teks, latar adegan, stiker, suara, dan video, lalu bagikan ke sesama fans.</p>
          <Link href="/masuk?mode=daftar&next=/tulis" className="btn btn-dark" style={{ minHeight: 54, minWidth: 220, fontSize: 17 }}>Mulai menulis</Link>
        </div>
      </section>

      <footer style={{ background: 'var(--ink)', color: '#C9AFBD', padding: '28px 48px', display: 'flex', flexWrap: 'wrap', gap: 22, fontSize: 14 }}>
        <span>Aturan Komunitas</span><span>Privasi</span><span>Bantuan</span><span className="grow" />
        <span>dometheater48 adalah proyek fan, tidak berafiliasi dengan JKT48.</span>
      </footer>
    </div>
  );
}
