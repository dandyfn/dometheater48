'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useRequireAuth } from '@/lib/hooks';
import Header from '@/components/Header';
import StoryCard from '@/components/StoryCard';
import { ErrorBox, Footer, Loading, PlusIcon } from '@/components/ui';

export default function TulisPage() {
  const user = useRequireAuth();
  const router = useRouter();
  const [stories, setStories] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => { if (user) api('/api/me/stories').then(setStories).catch((e) => setErr(e.message)); }, [user]);

  const create = async () => {
    setBusy(true);
    try {
      const r = await api('/api/stories', { method: 'POST', body: { title: 'Tanpa judul' } });
      router.push(`/tulis/${r.id}`);
    } catch (e) { setErr(e.message); setBusy(false); }
  };

  if (!user) return <Loading />;
  return (
    <>
      <Header />
      <main className="container stack gap-24" style={{ padding: '28px 24px 64px' }}>
        <div className="row wrap gap-12" style={{ justifyContent: 'space-between' }}>
          <div className="stack gap-4">
            <h1 style={{ margin: 0, fontSize: 28, fontWeight: 800 }}>Ceritaku</h1>
            <span className="small muted">Kelola cerita, bab, sampul, dan banner.</span>
          </div>
          <button type="button" className="btn btn-primary" onClick={create} disabled={busy}><PlusIcon />Cerita baru</button>
        </div>
        <ErrorBox error={err} />
        {!stories ? <Loading /> : stories.length ? (
          <div className="story-grid">{stories.map((s) => <StoryCard key={s.id} story={s} href={`/tulis/${s.id}`} />)}</div>
        ) : (
          <div className="panel stack gap-12 center" style={{ alignItems: 'center', padding: 48 }}>
            <strong>Kamu belum punya cerita.</strong>
            <span className="muted small">Mulai dari judul, lalu isi bab pertama di editor.</span>
            <button type="button" className="btn btn-primary" onClick={create} disabled={busy}>Tulis cerita pertamamu</button>
          </div>
        )}
        <Link href="/beranda" className="small">Kembali ke beranda</Link>
      </main>
      <Footer />
    </>
  );
}
