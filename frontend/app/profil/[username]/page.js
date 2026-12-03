'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, fmt } from '@/lib/api';
import Header from '@/components/Header';
import StoryCard from '@/components/StoryCard';
import { FollowButton } from '@/components/StoryActions';
import { Avatar, ErrorBox, Footer, Loading } from '@/components/ui';

export default function ProfilPage() {
  const { username } = useParams();
  const [p, setP] = useState(null);
  const [tab, setTab] = useState('cerita');
  const [stories, setStories] = useState(null);
  const [err, setErr] = useState('');

  useEffect(() => { api(`/api/users/${username}`).then(setP).catch((e) => setErr(e.message)); }, [username]);
  useEffect(() => {
    setStories(null);
    api(`/api/users/${username}/stories?tab=${tab}`).then(setStories).catch(() => setStories([]));
  }, [username, tab]);

  if (err) return <><Header /><main className="container" style={{ padding: 40 }}><ErrorBox error={err} /></main></>;
  if (!p) return <><Header /><Loading /></>;
  const tabs = [['cerita', 'Cerita'], ...(p.is_me ? [['draf', 'Draf']] : []), ['disukai', 'Disukai']];
  const banner = p.banner_url ? { backgroundImage: `url(${p.banner_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : { background: 'linear-gradient(120deg,#E11D48,#9F1239 60%,#3B1D2E)' };

  return (
    <>
      <Header />
      <div style={{ height: 200, position: 'relative', ...banner }}>
        {p.is_me && <Link href="/pengaturan" className="btn btn-sm" style={{ position: 'absolute', right: 24, top: 16 }}>Ganti banner profil</Link>}
      </div>
      <main className="container stack gap-24" style={{ marginTop: -64, paddingBottom: 64 }}>
        <section className="panel row wrap gap-24" style={{ position: 'relative' }}>
          <span style={{ border: '4px solid #fff', borderRadius: '50%', display: 'inline-flex' }}><Avatar user={p} size={112} /></span>
          <div className="stack gap-4 grow" style={{ minWidth: 240 }}>
            <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>{p.display_name}</h1>
            <span className="small muted">@{p.username} · bergabung {new Date(p.joined).toLocaleDateString('id-ID', { month: 'long', year: 'numeric' })}</span>
            {p.bio && <p style={{ margin: '4px 0 0', lineHeight: 1.6, color: 'var(--ink-2)', whiteSpace: 'pre-wrap' }}>{p.bio}</p>}
          </div>
          <div className="row gap-24 center">
            <div><div style={{ fontSize: 22, fontWeight: 800 }}>{p.story_count}</div><div className="tiny muted">Cerita</div></div>
            <div><div style={{ fontSize: 22, fontWeight: 800 }}>{fmt(p.followers)}</div><div className="tiny muted">Pengikut</div></div>
            <div><div style={{ fontSize: 22, fontWeight: 800 }}>{fmt(p.read_total)}</div><div className="tiny muted">Dibaca</div></div>
          </div>
          <div className="stack gap-8">
            {!p.is_me && <FollowButton username={p.username} initial={p.is_following} onChange={(on) => setP({ ...p, followers: p.followers + (on ? 1 : -1) })} />}
            {p.is_me && <Link href="/pengaturan" className="btn">Edit profil</Link>}
            {p.is_me && <Link href="/tulis" className="btn btn-primary">Tulis cerita</Link>}
          </div>
        </section>
        <nav className="row gap-8" aria-label="Tab profil" style={{ borderBottom: '1px solid var(--line)' }}>
          {tabs.map(([k, l]) => (
            <button key={k} type="button" onClick={() => setTab(k)} style={{ minHeight: 44, padding: '0 18px', border: 0, background: 'transparent', cursor: 'pointer', marginBottom: -1, fontSize: 15, borderBottom: `3px solid ${tab === k ? '#E11D48' : 'transparent'}`, color: tab === k ? '#9F1239' : '#6B5563', fontWeight: tab === k ? 700 : 500 }}>{l}</button>
          ))}
        </nav>
        {!stories ? <Loading /> : stories.length ? (
          <div className="story-grid">{stories.map((s) => <StoryCard key={s.id} story={s} href={tab === 'draf' ? `/tulis/${s.id}` : undefined} />)}</div>
        ) : <p className="muted">Belum ada cerita di sini.</p>}
      </main>
      <Footer />
    </>
  );
}
