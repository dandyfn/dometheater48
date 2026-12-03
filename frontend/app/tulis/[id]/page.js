'use client';
// Detail cerita: judul, sinopsis, genre, tag, sampul, banner, daftar bab.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { api, timeAgo } from '@/lib/api';
import { useRequireAuth, useToast } from '@/lib/hooks';
import Header from '@/components/Header';
import UploadButton from '@/components/UploadButton';
import { ErrorBox, Loading } from '@/components/ui';

export default function DetailCerita() {
  const user = useRequireAuth();
  const { id } = useParams();
  const router = useRouter();
  const [story, setStory] = useState(null);
  const [genres, setGenres] = useState([]);
  const [f, setF] = useState(null);
  const [err, setErr] = useState('');
  const [toastNode, toast] = useToast();

  const load = async () => {
    const s = await api(`/api/stories/${id}`);
    setStory(s);
    setF({ title: s.title, synopsis: s.synopsis, genre_id: s.genre_id || '', tags: s.tags.map((t) => `#${t}`).join(', '), is_completed: s.is_completed });
  };
  useEffect(() => {
    if (!user) return;
    load().catch((e) => setErr(e.message));
    api('/api/genres').then(setGenres).catch(() => {});
  }, [user, id]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = async (extra = {}) => {
    setErr('');
    try {
      const s = await api(`/api/stories/${id}`, { method: 'PATCH', body: {
        title: f.title, synopsis: f.synopsis, genre_id: f.genre_id || null, is_completed: f.is_completed,
        tags: f.tags.split(/[,\s]+/).filter(Boolean), ...extra } });
      setStory(s);
      toast('Tersimpan');
      return s;
    } catch (e) { setErr(e.message); return null; }
  };

  const act = async (fn, msg) => { setErr(''); try { await fn(); await load(); if (msg) toast(msg); } catch (e) { setErr(e.message); } };

  if (!user || !story || !f) return <><Header />{err ? <main className="container" style={{ padding: 40 }}><ErrorBox error={err} /></main> : <Loading />}</>;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const bannerBg = story.banner_url ? { backgroundImage: `url(${story.banner_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : { background: '#FFF1F5', border: '2px dashed #F9A8C4' };
  const genreName = (genres.find((g) => g.id === f.genre_id) || {}).name;

  return (
    <>
      <Header />
      <main className="container" style={{ padding: '24px 24px 64px' }}>
        <div className="row wrap gap-12" style={{ marginBottom: 20 }}>
          <Link href="/tulis" className="small">‹ Ceritaku</Link>
          <span className="grow" />
          <span className={`pill ${story.status === 'terbit' ? 'pill-green' : story.status === 'disembunyikan' ? 'pill-pink' : 'pill-gray'}`}>{story.status}</span>
          {story.status === 'terbit'
            ? <button type="button" className="btn" onClick={() => act(() => api(`/api/stories/${id}/unpublish`, { method: 'POST' }), 'Cerita dijadikan draf')}>Jadikan draf</button>
            : <button type="button" className="btn btn-primary" onClick={() => act(() => api(`/api/stories/${id}/publish`, { method: 'POST' }), 'Cerita terbit')}>Terbitkan cerita</button>}
          <button type="button" className="btn btn-dark" onClick={() => save()}>Simpan</button>
        </div>
        <ErrorBox error={err} />
        <div className="row wrap gap-24" style={{ alignItems: 'flex-start' }}>
          <div className="stack gap-20 grow" style={{ flex: '1 1 520px', gap: 20 }}>
            <section className="panel stack gap-12">
              <h2 style={{ margin: 0, fontSize: 18 }}>Banner cerita</h2>
              <div style={{ height: 150, borderRadius: 14, display: 'flex', alignItems: 'center', justifyContent: 'center', ...bannerBg }}>
                {!story.banner_url && <span className="small" style={{ color: 'var(--red-dark)', fontWeight: 600 }}>Belum ada banner</span>}
              </div>
              <div className="row wrap gap-8">
                <UploadButton kind="banner_cerita" className="btn btn-dark" onError={setErr} onDone={(m) => save({ banner_media_id: m.id })}>{story.banner_url ? 'Ganti banner' : 'Tambah banner'}</UploadButton>
                {story.banner_url && <button type="button" className="btn" onClick={() => save({ clear_banner: true })}>Hapus</button>}
                <span className="tiny muted">1600 × 400 px (4:1), maks 5 MB. Otomatis dipotong dan dikompres.</span>
              </div>
            </section>
            <section className="panel row wrap gap-24" style={{ alignItems: 'flex-start' }}>
              <div className="stack gap-8" style={{ width: 150 }}>
                <h2 style={{ margin: 0, fontSize: 18 }}>Sampul</h2>
                <div style={{ width: 150, height: 225, borderRadius: 10, overflow: 'hidden', background: story.cover_url ? '#000' : '#FFF1F5', border: story.cover_url ? 0 : '2px dashed #F9A8C4', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  {story.cover_url ? <img src={story.cover_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <span className="small center" style={{ color: 'var(--red-dark)' }}>Belum ada sampul</span>}
                </div>
                <UploadButton kind="sampul" className="btn btn-dark" onError={setErr} onDone={(m) => save({ cover_media_id: m.id })}>{story.cover_url ? 'Ganti sampul' : 'Tambah sampul'}</UploadButton>
                {story.cover_url && <button type="button" className="btn btn-sm" onClick={() => save({ clear_cover: true })}>Hapus</button>}
                <span className="tiny muted">512 × 800 px (2:3), maks 5 MB</span>
              </div>
              <div className="stack gap-16 grow" style={{ minWidth: 260 }}>
                <label className="field">Judul<input className="input" value={f.title} onChange={set('title')} maxLength={120} /></label>
                <label className="field">Sinopsis<textarea className="textarea" rows={4} value={f.synopsis} onChange={set('synopsis')} maxLength={2000} /></label>
                <div className="row wrap gap-12">
                  <label className="field" style={{ flex: '1 1 140px' }}>Genre
                    <select className="select" value={f.genre_id} onChange={set('genre_id')}>{genres.map((g) => <option key={g.id} value={g.id}>{g.name}</option>)}</select>
                  </label>
                  <label className="field" style={{ flex: '2 1 200px' }}>Tag<input className="input" value={f.tags} onChange={set('tags')} placeholder="#teater, #misteri" /></label>
                </div>
                <label className="row gap-8 small"><input type="checkbox" checked={f.is_completed} onChange={set('is_completed')} style={{ width: 18, height: 18, accentColor: '#E11D48' }} />Cerita sudah tamat</label>
              </div>
            </section>
            <section className="panel stack gap-12">
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <h2 style={{ margin: 0, fontSize: 18 }}>Bab ({story.chapters.length})</h2>
                <button type="button" className="btn btn-primary btn-sm" onClick={() => act(async () => { const c = await api(`/api/stories/${id}/chapters`, { method: 'POST' }); router.push(`/editor/${c.id}`); })}>+ Bab baru</button>
              </div>
              {story.chapters.map((c) => (
                <div key={c.id} className="row wrap gap-8" style={{ padding: '10px 0', borderBottom: '1px solid #F3ECEF' }}>
                  <div className="stack grow"><strong>{c.title}</strong><span className="tiny muted">Diubah {timeAgo(c.updated_at)}</span></div>
                  <span className={`pill ${c.status === 'terbit' ? 'pill-green' : 'pill-gray'}`}>{c.status}</span>
                  <Link href={`/editor/${c.id}`} className="btn btn-sm btn-dark">Tulis / edit</Link>
                  <Link href={`/baca/${c.id}`} className="btn btn-sm">Pratinjau</Link>
                  {c.status === 'terbit'
                    ? <button type="button" className="btn btn-sm" onClick={() => act(() => api(`/api/chapters/${c.id}/unpublish`, { method: 'POST' }), 'Bab dijadikan draf')}>Jadikan draf</button>
                    : <button type="button" className="btn btn-sm btn-outline-red" onClick={() => act(() => api(`/api/chapters/${c.id}/publish`, { method: 'POST' }), 'Bab terbit')}>Terbitkan</button>}
                  <button type="button" className="btn btn-sm btn-danger" onClick={() => window.confirm(`Hapus ${c.title}? Isinya tidak bisa dikembalikan.`) && act(() => api(`/api/chapters/${c.id}`, { method: 'DELETE' }), 'Bab dihapus')}>Hapus</button>
                </div>
              ))}
            </section>
            <button type="button" className="btn btn-danger" style={{ alignSelf: 'flex-start' }}
              onClick={async () => { if (window.confirm('Hapus cerita ini beserta semua babnya?')) { await api(`/api/stories/${id}`, { method: 'DELETE' }); router.push('/tulis'); } }}>Hapus cerita</button>
          </div>

          <aside className="stack gap-8" style={{ flex: '0 1 360px', position: 'sticky', top: 90 }}>
            <span className="eyebrow" style={{ color: 'var(--muted)' }}>Pratinjau header di halaman baca</span>
            <div className="card" style={{ overflow: 'hidden' }}>
              <div style={{ height: 96, ...(story.banner_url ? { backgroundImage: `url(${story.banner_url})`, backgroundSize: 'cover' } : { background: '#F3ECEF' }) }} />
              <div className="stack gap-8" style={{ padding: '0 18px 18px' }}>
                <div style={{ width: 70, height: 104, marginTop: -56, borderRadius: 8, border: '3px solid #fff', overflow: 'hidden', background: '#FFF1F5' }}>
                  {story.cover_url && <img src={story.cover_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />}
                </div>
                <strong style={{ textTransform: 'uppercase', lineHeight: 1.25 }}>{f.title || 'Tanpa judul'}</strong>
                <span className="small" style={{ fontWeight: 700, color: 'var(--red)', textDecoration: 'underline' }}>@{user.username}</span>
                {genreName && <span className="pill pill-red" style={{ alignSelf: 'flex-start' }}>{genreName}</span>}
                <span className="btn btn-primary" style={{ borderRadius: 10 }}>Mulai baca</span>
              </div>
            </div>
          </aside>
        </div>
      </main>
      {toastNode}
    </>
  );
}
