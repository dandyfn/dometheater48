'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { api, fmt } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { CommentIcon, HeartIcon, ShareIcon } from './ui';

// Baris aksi: suka · komentar · bagikan (dicatat ke tabel shares).
export function ActionBar({ story, setStory, commentHref = '#komentar', toast }) {
  const { user } = useAuth();
  const router = useRouter();
  const [shareOpen, setShareOpen] = useState(false);

  const like = async () => {
    if (!user) { router.push(`/masuk?next=${encodeURIComponent(window.location.pathname)}`); return; }
    const r = await api(`/api/stories/${story.id}/like`, { method: story.liked ? 'DELETE' : 'POST' });
    setStory({ ...story, liked: r.liked, like_count: r.like_count });
  };
  const share = async (channel) => {
    const url = `${window.location.origin}/cerita/${story.id}`;
    if (channel === 'whatsapp') window.open(`https://wa.me/?text=${encodeURIComponent(`${story.title} ${url}`)}`, '_blank', 'noopener');
    else if (channel === 'x') window.open(`https://twitter.com/intent/tweet?text=${encodeURIComponent(story.title)}&url=${encodeURIComponent(url)}`, '_blank', 'noopener');
    else { try { await navigator.clipboard.writeText(url); } catch { /* abaikan */ } }
    const r = await api(`/api/stories/${story.id}/share`, { method: 'POST', body: { channel } });
    setStory({ ...story, share_count: r.share_count });
    setShareOpen(false);
    toast && toast(channel === 'salin_tautan' ? 'Tautan disalin' : 'Terima kasih sudah membagikan');
  };

  const cell = { flex: 1, minHeight: 56, border: 0, background: 'transparent', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, fontSize: 15, color: 'var(--ink)' };
  return (
    <div className="row" style={{ background: 'var(--pink-bg)', borderRadius: 14, position: 'relative' }}>
      <button type="button" style={cell} onClick={like} aria-pressed={!!story.liked} aria-label="Suka"><HeartIcon filled={story.liked} size={22} />{fmt(story.like_count)}</button>
      <span style={{ width: 1, alignSelf: 'stretch', background: 'var(--line)', margin: '12px 0' }} />
      <a href={commentHref} style={cell}><CommentIcon size={22} />{fmt(story.comment_count)}</a>
      <span style={{ width: 1, alignSelf: 'stretch', background: 'var(--line)', margin: '12px 0' }} />
      <button type="button" style={cell} onClick={() => setShareOpen(!shareOpen)} aria-expanded={shareOpen}><ShareIcon size={22} />{fmt(story.share_count)}</button>
      {shareOpen && (
        <div className="dropdown" style={{ left: 'auto', right: 0, width: 220 }}>
          <button type="button" onClick={() => share('salin_tautan')}>Salin tautan</button>
          <button type="button" onClick={() => share('whatsapp')}>WhatsApp</button>
          <button type="button" onClick={() => share('x')}>X (Twitter)</button>
        </div>
      )}
    </div>
  );
}

export function ReportButton({ storyId, toast }) {
  const { user } = useAuth();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reasons, setReasons] = useState([]);
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [err, setErr] = useState('');
  useEffect(() => { if (open && !reasons.length) api('/api/report-reasons').then(setReasons).catch(() => {}); }, [open, reasons.length]);

  const send = async () => {
    try {
      await api(`/api/stories/${storyId}/report`, { method: 'POST', body: { reason, note } });
      setOpen(false); setReason(''); setNote('');
      toast && toast('Laporan terkirim. Terima kasih!');
    } catch (e) { setErr(e.message); }
  };

  return (
    <>
      <button type="button" className="btn btn-ghost small" style={{ color: 'var(--muted)', textDecoration: 'underline' }}
        onClick={() => (user ? setOpen(!open) : router.push('/masuk'))}>Laporkan cerita</button>
      {open && (
        <div className="stack gap-12" style={{ width: '100%', padding: 20, borderRadius: 16, border: '1.5px solid #FDA4AF', background: '#FFF1F2' }}>
          <strong>Laporkan cerita ini</strong>
          {reasons.map((r) => (
            <button key={r} type="button" onClick={() => setReason(r)} className="btn" style={{ justifyContent: 'flex-start', borderRadius: 12, whiteSpace: 'normal', textAlign: 'left', borderColor: reason === r ? 'var(--red)' : '#FBD5DD', color: reason === r ? 'var(--red-dark)' : undefined, fontWeight: reason === r ? 700 : 500 }}>{r}</button>
          ))}
          <textarea className="textarea" rows={2} placeholder="Catatan tambahan (opsional)" value={note} onChange={(e) => setNote(e.target.value)} />
          {err && <p className="error">{err}</p>}
          <div className="row gap-8" style={{ justifyContent: 'flex-end' }}>
            <button type="button" className="btn" onClick={() => setOpen(false)}>Batal</button>
            <button type="button" className="btn btn-primary" disabled={!reason} onClick={send}>Kirim laporan</button>
          </div>
        </div>
      )}
    </>
  );
}

export function FollowButton({ username, initial, onChange }) {
  const { user } = useAuth();
  const router = useRouter();
  const [on, setOn] = useState(!!initial);
  useEffect(() => setOn(!!initial), [initial]);
  if (user && user.username === username) return null;
  const toggle = async () => {
    if (!user) { router.push('/masuk'); return; }
    await api(`/api/users/${username}/follow`, { method: on ? 'DELETE' : 'POST' });
    setOn(!on);
    onChange && onChange(!on);
  };
  return <button type="button" className={`btn ${on ? 'btn-dark' : 'btn-outline-red'}`} onClick={toggle}>{on ? `Mengikuti @${username}` : `Ikuti @${username}`}</button>;
}
