'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api, fmt } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useQuery } from '@/lib/hooks';
import Header from '@/components/Header';
import StoryCard, { Cover } from '@/components/StoryCard';
import { Avatar, Footer } from '@/components/ui';

const PERIODS = [['minggu', 'Minggu ini'], ['bulan', 'Bulan ini'], ['sepanjang_waktu', 'Sepanjang waktu']];
const MEDALS = ['#F59E0B', '#94A3B8', '#B45309'];

export default function Beranda() {
  const query = useQuery();
  const { user } = useAuth();
  const [genres, setGenres] = useState([]);
  const [genre, setGenre] = useState('semua');
  const [stories, setStories] = useState(null);
  const [featured, setFeatured] = useState(null);
  const [period, setPeriod] = useState('bulan');
  const [rank, setRank] = useState(null);

  useEffect(() => {
    api('/api/genres').then(setGenres).catch(() => {});
    api('/api/stories/featured').then(setFeatured).catch(() => {});
  }, []);
  useEffect(() => { if (query && query.genre) setGenre(query.genre); }, [query]);
  useEffect(() => {
    setStories(null);
    api(`/api/stories?genre=${genre}&limit=24`).then(setStories).catch(() => setStories([]));
  }, [genre]);
  useEffect(() => { api(`/api/rankings?period=${period}`).then(setRank).catch(() => setRank({ items: [] })); }, [period, user]);

  const pickGenre = (slug) => {
    setGenre(slug);
    window.history.replaceState(null, '', slug === 'semua' ? '/beranda' : `/beranda?genre=${slug}`);
  };

  const toggleFollow = async (item) => {
    if (!user) { window.location.href = '/masuk'; return; }
    await api(`/api/users/${item.user.username}/follow`, { method: item.is_following ? 'DELETE' : 'POST' });
    setRank({ ...rank, items: rank.items.map((i) => (i === item ? { ...i, is_following: !i.is_following } : i)) });
  };

  const curGenre = genres.find((g) => g.slug === genre);
  const top3 = rank ? rank.items.slice(0, 3) : [];
  const rest = rank ? rank.items.slice(3) : [];

  return (
    <>
      <Header />
      <main className="container stack gap-40" style={{ padding: '28px 24px 64px' }}>
        <section className="row wrap gap-24" style={{ alignItems: 'stretch' }}>
          {featured ? (
            <Link href={`/cerita/${featured.id}`} className="row wrap" style={{ flex: '999 1 560px', minWidth: 0, background: 'var(--ink)', borderRadius: 24, overflow: 'hidden', color: '#fff' }}>
              <div style={{ flex: '1 1 240px', minHeight: 300, maxWidth: 320 }}><Cover story={featured} style={{ height: '100%', aspectRatio: 'auto' }} /></div>
              <div className="stack gap-12" style={{ flex: '1 1 300px', padding: 32, justifyContent: 'center' }}>
                <span className="pill pill-red" style={{ alignSelf: 'flex-start' }}>Pilihan minggu ini{featured.genre ? ` · ${featured.genre.name}` : ''}</span>
                <h1 style={{ margin: 0, fontSize: 34, lineHeight: 1.15, fontWeight: 800 }}>{featured.title}</h1>
                <p style={{ margin: 0, fontSize: 15, lineHeight: 1.6, color: '#E9D5DF' }}>{featured.synopsis}</p>
                <div className="row gap-16 small" style={{ color: '#F9A8C4' }}><span>oleh @{featured.author.username}</span><span>{featured.chapter_count} bab</span><span>{fmt(featured.read_count)} pembaca</span></div>
                <span className="btn" style={{ alignSelf: 'flex-start', color: 'var(--red-deep)', border: 0, fontWeight: 700 }}>Mulai baca</span>
              </div>
            </Link>
          ) : <div className="panel grow muted">Belum ada cerita pilihan.</div>}
          <div className="stack gap-16" style={{ flex: '1 1 300px' }}>
            <div className="panel stack gap-8">
              <h2 style={{ margin: 0, fontSize: 18 }}>Punya ide cerita?</h2>
              <p className="small" style={{ margin: 0, lineHeight: 1.6, color: 'var(--muted-2)' }}>Rangkai teks, gambar, suara, video, dan stiker jadi cerita yang dibaca sambil scroll.</p>
              <Link href="/tulis" className="btn btn-outline-red" style={{ alignSelf: 'flex-start' }}>Buka editor</Link>
            </div>
            <div className="notice notice-pink stack gap-4" style={{ borderRadius: 20, padding: 22 }}>
              <strong>Aturan komunitas</strong>
              <span>Tanpa konten seksual tentang member, tanpa romance dengan member di bawah 18 tahun. Pakai tokoh orisinal yang terinspirasi.</span>
            </div>
          </div>
        </section>

        <section id="genre" className="stack gap-12">
          <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Jelajahi genre</h2>
          <div className="row wrap gap-8">
            <button type="button" className={`chip ${genre === 'semua' ? 'active' : ''}`} onClick={() => pickGenre('semua')}>Semua</button>
            {genres.map((g) => <button key={g.id} type="button" className={`chip ${genre === g.slug ? 'active' : ''}`} onClick={() => pickGenre(g.slug)}>{g.name}</button>)}
          </div>
        </section>

        <section id="populer" className="stack gap-16">
          <div className="row wrap gap-8" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
            <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>{curGenre ? `Cerita ${curGenre.name.toLowerCase()}` : 'Cerita populer'}</h2>
            {stories && <span className="small muted">{stories.length} cerita</span>}
          </div>
          {!stories ? <p className="muted">Memuat…</p> : stories.length ? (
            <div className="story-grid">{stories.map((s) => <StoryCard key={s.id} story={s} />)}</div>
          ) : <p className="muted">Belum ada cerita di genre ini.</p>}
        </section>

        <section id="penulis" className="stack gap-16">
          <div className="row wrap gap-12" style={{ justifyContent: 'space-between', alignItems: 'flex-end' }}>
            <div className="stack gap-4">
              <h2 style={{ margin: 0, fontSize: 22, fontWeight: 800 }}>Penulis terpopuler</h2>
              <span className="small muted">Skor = total suka + komentar + dibagikan dari semua cerita penulis</span>
            </div>
            <div className="seg" role="group" aria-label="Periode">
              {PERIODS.map(([k, l]) => <button key={k} type="button" className={period === k ? 'active' : ''} aria-pressed={period === k} onClick={() => setPeriod(k)}>{l}</button>)}
            </div>
          </div>
          {rank && !rank.items.length && <p className="muted">Belum ada data. Peringkat dihitung worker setiap 1 jam.</p>}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 16 }}>
            {top3.map((w, i) => (
              <Link key={w.user.id} href={`/profil/${w.user.username}`} className="card stack gap-12" style={{ padding: 18, color: 'var(--ink)', boxShadow: i === 0 ? '0 0 0 2px #FB7199' : undefined }}>
                <div className="row gap-12">
                  <span style={{ width: 32, height: 32, borderRadius: '50%', background: MEDALS[i], color: '#fff', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{w.rank}</span>
                  <Avatar user={w.user} size={52} />
                  <div className="stack grow"><strong>@{w.user.username}</strong><span className="tiny muted">{w.stories} cerita</span></div>
                </div>
                <div className="row small" style={{ justifyContent: 'space-between', color: 'var(--ink-2)' }}><span>♥ {fmt(w.like)}</span><span>Komentar {fmt(w.comment)}</span><span>Bagikan {fmt(w.share)}</span></div>
                <div className="row" style={{ justifyContent: 'space-between', borderTop: '1px solid var(--line)', paddingTop: 10 }}><span className="tiny muted">Skor</span><strong style={{ fontSize: 22, color: 'var(--red-deep)' }}>{fmt(w.score)}</strong></div>
              </Link>
            ))}
          </div>
          {!!rest.length && (
            <div className="card" style={{ overflow: 'hidden' }}>
              {rest.map((w) => (
                <div key={w.user.id} className="row wrap gap-12" style={{ padding: '12px 18px', borderBottom: '1px solid #F7EEF1' }}>
                  <span style={{ width: 28, fontWeight: 800, color: 'var(--muted)' }}>{w.rank}</span>
                  <Avatar user={w.user} size={40} />
                  <Link href={`/profil/${w.user.username}`} className="grow" style={{ fontWeight: 700, color: 'var(--ink)' }}>@{w.user.username}</Link>
                  <span className="small muted">♥ {fmt(w.like)} · Komentar {fmt(w.comment)} · Bagikan {fmt(w.share)}</span>
                  <strong style={{ width: 60, textAlign: 'right' }}>{fmt(w.score)}</strong>
                  {!w.is_me && <button type="button" className={`btn btn-sm ${w.is_following ? 'btn-dark' : 'btn-outline-red'}`} onClick={() => toggleFollow(w)}>{w.is_following ? 'Mengikuti' : 'Ikuti'}</button>}
                </div>
              ))}
            </div>
          )}
        </section>
      </main>
      <Footer />
    </>
  );
}
