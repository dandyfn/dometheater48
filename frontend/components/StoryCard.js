import Link from 'next/link';
import { fmt } from '@/lib/api';

export function Cover({ story, style, className = 'cover' }) {
  const bg = story.cover_url ? { backgroundImage: `url(${story.cover_url})` } : {};
  return (
    <div className={className} style={{ ...bg, ...style }}>
      {!story.cover_url && <span style={{ fontSize: 15, lineHeight: 1.25 }}>{story.title}</span>}
    </div>
  );
}

export default function StoryCard({ story, href }) {
  return (
    <Link href={href || `/cerita/${story.id}`} className="story-card">
      <Cover story={story} />
      <div className="stack gap-4" style={{ padding: '12px 14px 14px' }}>
        {story.genre && <span className="eyebrow" style={{ fontSize: 11 }}>{story.genre.name}</span>}
        <strong style={{ fontSize: 15, lineHeight: 1.3 }}>{story.title}</strong>
        {story.author && <span className="small" style={{ color: 'var(--muted-2)' }}>@{story.author.username}</span>}
        <span className="row gap-12 tiny muted" style={{ marginTop: 2 }}>
          <span>♥ {fmt(story.like_count)}</span><span>{fmt(story.read_count)} dibaca</span>
          {story.status && story.status !== 'terbit' && <span className="pill pill-gray">{story.status}</span>}
        </span>
      </div>
    </Link>
  );
}
