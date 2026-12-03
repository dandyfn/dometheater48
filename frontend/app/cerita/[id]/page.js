'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api, timeAgo } from '@/lib/api';
import { useToast } from '@/lib/hooks';
import Header from '@/components/Header';
import StoryHeader from '@/components/StoryHeader';
import { FollowButton, ReportButton } from '@/components/StoryActions';
import { ErrorBox, Footer, Loading } from '@/components/ui';

export default function CeritaPage() {
  const { id } = useParams();
  const [story, setStory] = useState(null);
  const [err, setErr] = useState('');
  const [toastNode, toast] = useToast();

  useEffect(() => { api(`/api/stories/${id}`).then(setStory).catch((e) => setErr(e.message)); }, [id]);

  if (err) return <><Header /><main className="container" style={{ padding: 40 }}><ErrorBox error={err} /></main></>;
  if (!story) return <><Header /><Loading /></>;

  const first = story.chapters.find((c) => c.status === 'terbit') || story.chapters[0];
  const go = story.progress || first;

  return (
    <>
      <Header />
      <main style={{ maxWidth: 760, margin: '0 auto', paddingBottom: 48 }}>
        <StoryHeader story={story} setStory={setStory} toast={toast}>
          <div className="row wrap gap-8">
            <FollowButton username={story.author.username} />
            {story.is_owner && <Link href={`/tulis/${story.id}`} className="btn">Kelola cerita</Link>}
            <span className="grow" />
            <ReportButton storyId={story.id} toast={toast} />
          </div>
          <div className="stack" style={{ border: '1.5px solid var(--line)', borderRadius: 12, overflow: 'hidden' }}>
            <strong style={{ padding: '12px 14px', borderBottom: '1px solid var(--line)' }}>Daftar bab ({story.chapters.length})</strong>
            {story.chapters.map((c) => (
              <Link key={c.id} href={`/baca/${c.id}`} className="row" style={{ minHeight: 48, justifyContent: 'space-between', padding: '0 14px', borderBottom: '1px solid #F3ECEF', color: 'var(--ink)', background: story.progress && story.progress.id === c.id ? 'var(--pink-soft)' : undefined, fontWeight: story.progress && story.progress.id === c.id ? 700 : 500 }}>
                <span>{c.title}{c.status !== 'terbit' ? ' (draf)' : ''}</span>
                <span className="tiny muted">{c.published_at ? timeAgo(c.published_at) : ''}</span>
              </Link>
            ))}
          </div>
          {go && <Link href={`/baca/${go.id}`} className="btn btn-primary" style={{ minHeight: 52, borderRadius: 12, fontSize: 16 }}>{story.progress ? `Lanjut baca: ${story.progress.title}` : 'Mulai baca'}</Link>}
        </StoryHeader>
      </main>
      <Footer />
      {toastNode}
    </>
  );
}
