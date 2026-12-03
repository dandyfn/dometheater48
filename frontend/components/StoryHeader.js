'use client';
import Link from 'next/link';
import { fmt } from '@/lib/api';
import { ActionBar } from './StoryActions';
import { Avatar } from './ui';

// Header cerita: banner, sampul, judul, penulis, aksi, genre + tag, sinopsis.
export default function StoryHeader({ story, setStory, toast, children }) {
  const bannerStyle = story.banner_url
    ? { backgroundImage: `url(${story.banner_url})`, backgroundSize: 'cover', backgroundPosition: 'center' }
    : { background: 'linear-gradient(120deg,#2A0A14,#5B0F24 55%,#1C1220)' };
  return (
    <section aria-label="Info cerita" style={{ background: '#fff' }}>
      <div style={{ height: 210, ...bannerStyle }} />
      <div className="stack gap-16" style={{ padding: '0 28px 24px' }}>
        <div className="row wrap gap-16" style={{ alignItems: 'flex-end' }}>
          <div style={{ width: 132, height: 190, marginTop: -110, borderRadius: 12, border: '3px solid #fff', boxShadow: '0 10px 30px rgba(0,0,0,.35)', overflow: 'hidden', flex: 'none', background: 'linear-gradient(#5B0F24,#1C0710)', color: '#FFE4EC', display: 'flex', alignItems: 'flex-end', padding: story.cover_url ? 0 : 10, fontFamily: 'var(--serif)', fontWeight: 600, fontSize: 14 }}>
            {story.cover_url ? <img src={story.cover_url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : story.title}
          </div>
          <div className="row gap-16 small" style={{ color: 'var(--muted-2)', paddingBottom: 4 }}>
            <span><strong style={{ color: 'var(--ink)' }}>{story.chapter_count}</strong> bab</span>
            <span><strong style={{ color: 'var(--ink)' }}>{fmt(story.read_count)}</strong> dibaca</span>
            <span>{story.is_completed ? 'Tamat' : 'Berlanjut'}</span>
            {story.status !== 'terbit' && <span className="pill pill-gray">{story.status}</span>}
          </div>
        </div>
        <h1 style={{ margin: 0, fontSize: 28, lineHeight: 1.2, fontWeight: 800, textTransform: 'uppercase' }}>{story.title}</h1>
        <Link href={`/profil/${story.author.username}`} className="row gap-8" style={{ alignSelf: 'flex-start', fontWeight: 700, color: 'var(--red)', textDecoration: 'underline' }}>
          <Avatar user={story.author} size={30} />@{story.author.username}
        </Link>
        <ActionBar story={story} setStory={setStory} toast={toast} />
        <div className="row wrap gap-8">
          {story.genre && <span className="pill pill-red" style={{ padding: '6px 12px' }}>{story.genre.name}</span>}
          {story.tags.map((t) => <span key={t} className="pill pill-pink" style={{ padding: '6px 12px' }}>#{t}</span>)}
        </div>
        {story.synopsis && <p style={{ margin: 0, fontSize: 15, lineHeight: 1.65, color: 'var(--ink-2)', whiteSpace: 'pre-wrap' }}>{story.synopsis}</p>}
        {children}
      </div>
    </section>
  );
}
