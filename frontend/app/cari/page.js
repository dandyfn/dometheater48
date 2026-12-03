'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useQuery } from '@/lib/hooks';
import Header from '@/components/Header';
import StoryCard from '@/components/StoryCard';
import { Avatar, Footer, Loading } from '@/components/ui';

export default function CariPage() {
  const query = useQuery();
  const [res, setRes] = useState(null);
  const q = (query && query.q) || '';
  useEffect(() => { if (query) api(`/api/search?q=${encodeURIComponent(q)}`).then(setRes).catch(() => setRes({ stories: [], authors: [] })); }, [query, q]);
  return (
    <>
      <Header />
      <main className="container stack gap-24" style={{ padding: '28px 24px 64px' }}>
        <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>Hasil pencarian &quot;{q}&quot;</h1>
        {!res ? <Loading /> : (
          <>
            {!!res.authors.length && (
              <section className="stack gap-12">
                <h2 style={{ margin: 0, fontSize: 18 }}>Penulis</h2>
                <div className="row wrap gap-12">
                  {res.authors.map((a) => <Link key={a.id} href={`/profil/${a.username}`} className="card row gap-8" style={{ padding: '10px 14px', color: 'var(--ink)' }}><Avatar user={a} size={36} /><span><strong>{a.display_name}</strong><br /><span className="tiny muted">@{a.username}</span></span></Link>)}
                </div>
              </section>
            )}
            <section className="stack gap-12">
              <h2 style={{ margin: 0, fontSize: 18 }}>Cerita</h2>
              {res.stories.length ? <div className="story-grid">{res.stories.map((s) => <StoryCard key={s.id} story={s} />)}</div> : <p className="muted">Tidak ada cerita yang cocok.</p>}
            </section>
          </>
        )}
      </main>
      <Footer />
    </>
  );
}
