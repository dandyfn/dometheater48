'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, timeAgo } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useToast } from '@/lib/hooks';
import SceneView from '@/components/SceneView';
import StoryHeader from '@/components/StoryHeader';
import { FollowButton, ReportButton } from '@/components/StoryActions';
import { Avatar, ErrorBox, Loading, Logo } from '@/components/ui';

const BG_KEY = 'dt48_bg';
const WIDE_KEY = 'dt48_lebar';
// Lebar kolom baca: normal = 760 px (seperti HP besar), penuh = selebar layar.
const NARROW = { maxWidth: 760, margin: '0 auto' };

export default function BacaPage() {
  const { id } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [story, setStory] = useState(null);
  const [err, setErr] = useState('');
  const [bgOn, setBgOn] = useState(true);
  const [wide, setWide] = useState(false);
  const [babOpen, setBabOpen] = useState(false);
  const [progress, setProgress] = useState(0);
  const [comments, setComments] = useState([]);
  const [text, setText] = useState('');
  const [cErr, setCErr] = useState('');
  const [toastNode, toast] = useToast();

  useEffect(() => {
    try {
      setBgOn(window.localStorage.getItem(BG_KEY) !== 'mati');
      setWide(window.localStorage.getItem(WIDE_KEY) === 'penuh');
    } catch { /* abaikan */ }
  }, []);
  useEffect(() => {
    setData(null);
    api(`/api/chapters/${id}`).then((d) => { setData(d); setStory(d.story); window.scrollTo(0, 0); }).catch((e) => setErr(e.message));
    api(`/api/chapters/${id}/comments`).then(setComments).catch(() => {});
  }, [id]);
  useEffect(() => {
    const onScroll = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      setProgress(h > 0 ? Math.min(100, (window.scrollY / h) * 100) : 0);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const setLebar = (v) => {
    // jaga posisi baca: simpan persentase gulir, ubah lebar, lalu kembalikan ke persentase yang sama
    const h0 = document.documentElement.scrollHeight - window.innerHeight;
    const ratio = h0 > 0 ? window.scrollY / h0 : 0;
    setWide(v);
    try { window.localStorage.setItem(WIDE_KEY, v ? 'penuh' : 'normal'); } catch { /* abaikan */ }
    requestAnimationFrame(() => requestAnimationFrame(() => {
      const h1 = document.documentElement.scrollHeight - window.innerHeight;
      window.scrollTo(0, ratio * h1);
    }));
  };

  const toggleBg = () => {
    const v = !bgOn;
    setBgOn(v);
    try { window.localStorage.setItem(BG_KEY, v ? 'aktif' : 'mati'); } catch { /* abaikan */ }
  };

  const sendComment = async (e) => {
    e.preventDefault();
    setCErr('');
    try {
      const c = await api(`/api/chapters/${id}/comments`, { method: 'POST', body: { body: text } });
      setComments([c, ...comments]);
      setText('');
      setStory({ ...story, comment_count: story.comment_count + 1 });
    } catch (e2) { setCErr(e2.message); }
  };
  const delComment = async (c) => {
    await api(`/api/comments/${c.id}`, { method: 'DELETE' });
    setComments(comments.filter((x) => x.id !== c.id));
  };

  if (err) return <main className="container" style={{ padding: 40 }}><ErrorBox error={err} /><Link href="/beranda">Ke beranda</Link></main>;
  if (!data || !story) return <Loading />;
  const { chapter, scenes, prev, next } = data;

  return (
    <div style={{ background: 'var(--ink)', minHeight: '100vh' }}>
      <header style={{ position: 'sticky', top: 0, zIndex: 30, background: '#1C1220', borderBottom: '1px solid #3B2633' }}>
        <div className="row wrap gap-16" style={{ maxWidth: 1200, margin: '0 auto', padding: '10px 24px' }}>
          <Logo href="/beranda" size={22} color="#FB7199" />
          <div className="grow small" style={{ color: '#F3E8EE', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}><strong>{story.title}</strong> · {chapter.title}</div>
          <button type="button" className="btn btn-sm hide-mobile" onClick={() => setLebar(!wide)} aria-pressed={wide}
            title={wide ? 'Kembali ke lebar normal' : 'Tampilkan adegan selebar layar'}
            style={{ background: 'transparent', color: '#F3E8EE', borderColor: '#5B3B4C' }}>
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
              {wide ? <path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5" /> : <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />}
            </svg>
            {wide ? 'Layar normal' : 'Layar penuh'}
          </button>
          {prev && <Link href={`/baca/${prev.id}`} className="btn btn-sm" style={{ background: 'transparent', color: '#F3E8EE', borderColor: '#5B3B4C' }}>Bab sebelumnya</Link>}
          {next && <Link href={`/baca/${next.id}`} className="btn btn-sm btn-primary">Bab berikutnya</Link>}
        </div>
        <div style={{ height: 3, background: '#3B2633' }}><div style={{ width: `${progress}%`, height: 3, background: 'var(--pink)' }} /></div>
      </header>

      <main style={{ maxWidth: wide ? 'none' : 760, margin: '0 auto', background: 'var(--paper)' }}>
        <div style={NARROW}>
        <StoryHeader story={story} setStory={setStory} toast={toast}>
          <button type="button" className="btn" style={{ justifyContent: 'space-between', borderRadius: 12 }} onClick={() => setBabOpen(!babOpen)} aria-expanded={babOpen}>
            Daftar bab ({story.chapters.length})<span className="muted">{babOpen ? 'Tutup' : 'Lihat'}</span>
          </button>
          {babOpen && (
            <div className="stack" style={{ border: '1.5px solid var(--line)', borderRadius: 12, overflow: 'hidden' }}>
              {story.chapters.map((c) => (
                <Link key={c.id} href={`/baca/${c.id}`} className="row" style={{ minHeight: 44, justifyContent: 'space-between', padding: '0 14px', borderBottom: '1px solid #F3ECEF', color: c.id === chapter.id ? 'var(--red-dark)' : 'var(--ink)', background: c.id === chapter.id ? 'var(--pink-soft)' : undefined, fontWeight: c.id === chapter.id ? 700 : 500 }}>
                  <span>{c.title}</span><span className="tiny muted">{c.published_at ? timeAgo(c.published_at) : 'draf'}</span>
                </Link>
              ))}
            </div>
          )}
        </StoryHeader>

        <div className="row wrap gap-12" style={{ padding: '14px 24px', justifyContent: 'space-between', borderTop: '10px solid #F3ECEF', borderBottom: '1px solid var(--line)' }}>
          <span className="eyebrow">{chapter.title}</span>
          <div className="row wrap gap-8">
            <div className="seg hide-mobile" role="group" aria-label="Lebar tampilan">
              <button type="button" className={!wide ? 'active' : ''} aria-pressed={!wide} onClick={() => setLebar(false)}>Normal</button>
              <button type="button" className={wide ? 'active' : ''} aria-pressed={wide} onClick={() => setLebar(true)}>Layar penuh</button>
            </div>
            <button type="button" className="btn btn-sm" onClick={toggleBg} aria-pressed={bgOn}>{bgOn ? 'Latar: aktif' : 'Latar: mati (hemat kuota)'}</button>
          </div>
        </div>

        </div>

        <article>
          {scenes.length ? scenes.map((sc) => <SceneView key={sc.id} scene={sc} bgOn={bgOn} />)
            : <p className="center muted" style={{ padding: 40 }}>Bab ini belum punya adegan.</p>}
        </article>

        <div style={NARROW}>
        <div className="stack gap-12 center" style={{ padding: '32px 24px', alignItems: 'center' }}>
          {next ? <Link href={`/baca/${next.id}`} className="btn btn-primary" style={{ minHeight: 52 }}>Lanjut ke {next.title}</Link>
            : <strong style={{ fontSize: 22, letterSpacing: 2 }}>{story.is_completed ? 'TAMAT' : 'BERSAMBUNG'}</strong>}
        </div>

        <section className="row wrap gap-8" style={{ borderTop: '1px solid var(--line)', padding: '20px 24px' }}>
          <FollowButton username={story.author.username} />
          <span className="grow" />
          <ReportButton storyId={story.id} toast={toast} />
        </section>

        <section id="komentar" className="stack gap-16" style={{ padding: '8px 24px 48px' }}>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Komentar ({comments.length})</h2>
          {user ? (
            <form className="row gap-8" onSubmit={sendComment}>
              <label className="grow"><span className="sr-only">Tulis komentar</span><input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Tulis komentar…" maxLength={1000} /></label>
              <button type="submit" className="btn btn-primary" disabled={!text.trim()}>Kirim</button>
            </form>
          ) : <Link href={`/masuk?next=/baca/${id}`} className="btn" style={{ alignSelf: 'flex-start' }}>Masuk untuk berkomentar</Link>}
          {cErr && <p className="error">{cErr}</p>}
          {comments.map((c) => (
            <div key={c.id} className="row gap-12" style={{ alignItems: 'flex-start' }}>
              <Avatar user={c.user} size={36} />
              <div className="stack gap-4 grow">
                <span className="small"><Link href={`/profil/${c.user.username}`} style={{ fontWeight: 700, color: 'var(--ink)' }}>@{c.user.username}</Link> <span className="muted">· {timeAgo(c.created_at)}</span></span>
                <span style={{ fontSize: 14, lineHeight: 1.55, whiteSpace: 'pre-wrap' }}>{c.body}</span>
              </div>
              {user && (user.id === c.user.id || user.role === 'admin') && <button type="button" className="btn btn-ghost btn-sm" onClick={() => delComment(c)}>Hapus</button>}
            </div>
          ))}
        </section>
        </div>
      </main>
      {toastNode}
    </div>
  );
}
