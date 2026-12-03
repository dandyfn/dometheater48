'use client';
// Dashboard admin: moderasi, genre, stiker, latar, foto member beranda, pengguna, statistik.
import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { api, fmt, timeAgo } from '@/lib/api';
import { useRequireAuth, useToast } from '@/lib/hooks';
import UploadButton from '@/components/UploadButton';
import { Avatar, ErrorBox, Loading, Logo } from '@/components/ui';

const TABS = ['Moderasi laporan', 'Kelola genre', 'Kelola stiker', 'Latar bawaan', 'Foto member beranda', 'Foto email konfirmasi', 'Kelola pengguna', 'Statistik'];

export default function AdminPage() {
  const user = useRequireAuth({ admin: true });
  const [tab, setTab] = useState(TABS[0]);
  const [stats, setStats] = useState(null);
  const [err, setErr] = useState('');
  const [toastNode, toast] = useToast();
  const loadStats = useCallback(() => api('/api/admin/stats').then(setStats).catch((e) => setErr(e.message)), []);
  useEffect(() => { if (user) loadStats(); }, [user, loadStats]);
  if (!user) return <Loading />;
  const ctx = { setErr, toast, reload: loadStats };

  return (
    <div className="row" style={{ minHeight: '100vh', alignItems: 'stretch', flexWrap: 'wrap', background: '#F7F4F6' }}>
      <aside className="stack gap-4" style={{ flex: '0 0 240px', background: 'var(--ink)', padding: '22px 16px' }}>
        <div style={{ padding: '0 10px 16px' }}><Logo href="/beranda" size={22} color="#FB7199" suffix={<span style={{ color: '#FB7199' }}>Admin</span>} /></div>
        {TABS.map((t) => {
          const badge = t === TABS[0] ? stats && stats.pending_reports : t === TABS[2] ? stats && stats.pending_stickers : 0;
          return (
            <button key={t} type="button" onClick={() => { setTab(t); setErr(''); }} className="row gap-8"
              style={{ minHeight: 44, padding: '0 12px', borderRadius: 10, border: 0, textAlign: 'left', cursor: 'pointer', fontSize: 14, background: tab === t ? '#3B2633' : 'transparent', color: tab === t ? '#fff' : '#C9AFBD', fontWeight: tab === t ? 700 : 500 }}>
              {t}{badge ? <span style={{ marginLeft: 'auto', background: 'var(--red)', color: '#fff', borderRadius: 999, padding: '2px 8px', fontSize: 11, fontWeight: 700 }}>{badge}</span> : null}
            </button>
          );
        })}
        <Link href="/beranda" className="small" style={{ color: '#C9AFBD', padding: '16px 12px' }}>Kembali ke situs</Link>
      </aside>
      <main className="stack gap-24" style={{ flex: '1 1 640px', minWidth: 0, padding: '28px 32px' }}>
        <div className="row wrap" style={{ justifyContent: 'space-between', alignItems: 'baseline' }}>
          <h1 style={{ margin: 0, fontSize: 26, fontWeight: 800 }}>{tab}</h1>
          <span className="small muted">Masuk sebagai @{user.username}</span>
        </div>
        {stats && (
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(170px, 1fr))', gap: 16 }}>
            {[['Pengguna', fmt(stats.users), `+${stats.users_week} minggu ini`, 'var(--green)'],
              ['Cerita terbit', fmt(stats.stories), `+${stats.stories_week} minggu ini`, 'var(--green)'],
              ['Laporan menunggu', stats.pending_reports, 'Target tinjau < 24 jam', 'var(--amber)'],
              ['Penyimpanan media', `${(stats.storage_bytes / 1048576).toFixed(1)} MB`, 'file hasil olahan', 'var(--muted-2)']].map(([l, v, n, c]) => (
              <div key={l} className="stack gap-4" style={{ background: '#fff', border: '1px solid #EBDDE4', borderRadius: 16, padding: 18 }}>
                <span className="small muted">{l}</span><span style={{ fontSize: 28, fontWeight: 800 }}>{v}</span><span className="tiny" style={{ color: c }}>{n}</span>
              </div>
            ))}
          </div>
        )}
        <ErrorBox error={err} />
        {tab === TABS[0] && <Reports {...ctx} />}
        {tab === TABS[1] && <Genres {...ctx} />}
        {tab === TABS[2] && <Stickers {...ctx} />}
        {tab === TABS[3] && <Backgrounds {...ctx} />}
        {tab === TABS[4] && <MemberPhotos key="beranda" slot="beranda" {...ctx} />}
        {tab === TABS[5] && <MemberPhotos key="email" slot="email" {...ctx} me={user} />}
        {tab === TABS[6] && <Users {...ctx} me={user} />}
        {tab === TABS[7] && <Stats stats={stats} {...ctx} />}
      </main>
      {toastNode}
    </div>
  );
}

const box = { background: '#fff', border: '1px solid #EBDDE4', borderRadius: 16 };

function Reports({ setErr, toast, reload }) {
  const [status, setStatus] = useState('menunggu');
  const [rows, setRows] = useState(null);
  const load = useCallback(() => api(`/api/admin/reports?status=${status}`).then(setRows).catch((e) => setErr(e.message)), [status, setErr]);
  useEffect(() => { load(); }, [load]);
  const act = async (r, action) => {
    try { await api('/api/admin/reports/action', { method: 'POST', body: { ids: r.ids, action } }); toast('Laporan diperbarui'); load(); reload(); } catch (e) { setErr(e.message); }
  };
  return (
    <section style={{ ...box, overflow: 'hidden' }}>
      <div className="row wrap gap-8" style={{ padding: '14px 20px', borderBottom: '1px solid #EBDDE4', justifyContent: 'space-between' }}>
        <strong>Antrean laporan</strong>
        <div className="seg">{['menunggu', 'disembunyikan', 'diabaikan', 'semua'].map((s) => <button key={s} type="button" className={status === s ? 'active' : ''} onClick={() => setStatus(s)}>{s}</button>)}</div>
      </div>
      {!rows ? <Loading /> : !rows.length ? <p className="muted" style={{ padding: 20 }}>Tidak ada laporan.</p> : rows.map((r) => (
        <div key={r.ids[0]} className="row wrap gap-12" style={{ padding: '14px 20px', borderBottom: '1px solid #F3ECEF' }}>
          <div className="stack gap-4 grow" style={{ minWidth: 240 }}>
            <strong>{r.story.title} <span className="small muted">oleh @{r.story.author.username}</span></strong>
            <span className="tiny muted">{r.reason} · dilaporkan {r.count} kali · terakhir {timeAgo(r.last_at)}</span>
            {r.notes.map((n, i) => <span key={i} className="tiny" style={{ color: 'var(--ink-2)' }}>“{n}”</span>)}
          </div>
          <span className={`pill ${r.status === 'menunggu' ? 'pill-amber' : r.status === 'disembunyikan' ? 'pill-pink' : 'pill-green'}`}>{r.status}</span>
          <Link href={`/cerita/${r.story.id}`} className="btn btn-sm" target="_blank">Tinjau</Link>
          {r.status !== 'disembunyikan' && <button type="button" className="btn btn-sm btn-primary" onClick={() => act(r, 'sembunyikan')}>Sembunyikan</button>}
          {r.status === 'menunggu' && <button type="button" className="btn btn-sm" onClick={() => act(r, 'abaikan')}>Abaikan</button>}
          {r.story.status === 'disembunyikan' && <button type="button" className="btn btn-sm" onClick={() => act(r, 'pulihkan')}>Pulihkan cerita</button>}
        </div>
      ))}
    </section>
  );
}

function Genres({ setErr, toast }) {
  const [rows, setRows] = useState([]);
  const [name, setName] = useState('');
  const [color, setColor] = useState('#E11D48');
  const load = useCallback(() => api('/api/admin/genres').then(setRows).catch((e) => setErr(e.message)), [setErr]);
  useEffect(() => { load(); }, [load]);
  const run = async (fn, msg) => { try { await fn(); toast(msg); load(); } catch (e) { setErr(e.message); } };
  return (
    <section className="stack gap-12" style={{ ...box, padding: 20 }}>
      <div className="row wrap gap-8">
        <input className="input grow" placeholder="Nama genre baru" value={name} onChange={(e) => setName(e.target.value)} />
        <input type="color" value={color} onChange={(e) => setColor(e.target.value)} aria-label="Warna genre" style={{ width: 48, height: 48, border: 0, background: 'none' }} />
        <button type="button" className="btn btn-primary" disabled={!name.trim()} onClick={() => run(async () => { await api('/api/admin/genres', { method: 'POST', body: { name, color } }); setName(''); }, 'Genre ditambahkan')}>Tambah</button>
      </div>
      {rows.map((g, i) => (
        <div key={g.id} className="row wrap gap-8" style={{ padding: '10px 0', borderBottom: '1px solid #F3ECEF' }}>
          <span style={{ width: 18, height: 18, borderRadius: '50%', background: g.color }} />
          <input className="input grow" style={{ minHeight: 40, maxWidth: 260 }} defaultValue={g.name} onBlur={(e) => e.target.value !== g.name && run(() => api(`/api/admin/genres/${g.id}`, { method: 'PATCH', body: { name: e.target.value, color: g.color } }), 'Genre diubah')} />
          <span className="small muted grow">{g.story_count} cerita</span>
          <button type="button" className="btn btn-sm" disabled={i === 0} onClick={() => run(async () => { await api(`/api/admin/genres/${g.id}`, { method: 'PATCH', body: { name: g.name, color: g.color, sort_order: rows[i - 1].sort_order - 1 } }); }, 'Urutan diubah')}>↑</button>
          <button type="button" className="btn btn-sm btn-danger" onClick={() => window.confirm(`Hapus genre ${g.name}?`) && run(() => api(`/api/admin/genres/${g.id}`, { method: 'DELETE' }), 'Genre dihapus')}>Hapus</button>
        </div>
      ))}
    </section>
  );
}

function Stickers({ setErr, toast, reload }) {
  const [data, setData] = useState(null);
  const [setName, setSetName] = useState('');
  const [stName, setStName] = useState('');
  const load = useCallback(() => api('/api/admin/stickers').then(setData).catch((e) => setErr(e.message)), [setErr]);
  useEffect(() => { load(); }, [load]);
  const run = async (fn, msg) => { try { await fn(); toast(msg); load(); reload(); } catch (e) { setErr(e.message); } };
  if (!data) return <Loading />;
  return (
    <div className="stack gap-16">
      {!!data.pending.length && (
        <section className="stack gap-12" style={{ ...box, padding: 20 }}>
          <strong>Stiker unggahan pengguna menunggu tinjauan ({data.pending.length})</strong>
          <div className="row wrap gap-12">
            {data.pending.map((s) => (
              <div key={s.id} className="stack gap-8" style={{ width: 160, border: '1px solid #EBDDE4', borderRadius: 12, padding: 10 }}>
                <div className="checker" style={{ height: 120, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{s.url && <img src={s.url} alt={s.name} style={{ maxHeight: 110 }} />}</div>
                <span className="tiny">oleh @{s.owner ? s.owner.username : '?'}</span>
                <div className="row gap-4">
                  <button type="button" className="btn btn-sm btn-primary grow" onClick={() => run(() => api(`/api/admin/stickers/${s.id}/review`, { method: 'POST', body: { decision: 'disetujui' } }), 'Disetujui')}>Setujui</button>
                  <button type="button" className="btn btn-sm grow" onClick={() => run(() => api(`/api/admin/stickers/${s.id}/review`, { method: 'POST', body: { decision: 'ditolak' } }), 'Ditolak')}>Tolak</button>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
      <section className="row wrap gap-8" style={{ ...box, padding: 20 }}>
        <input className="input grow" placeholder="Nama set stiker resmi baru, misalnya Teater" value={setName} onChange={(e) => setSetName(e.target.value)} />
        <button type="button" className="btn btn-primary" disabled={!setName.trim()} onClick={() => run(async () => { await api('/api/admin/sticker-sets', { method: 'POST', body: { name: setName } }); setSetName(''); }, 'Set dibuat')}>Buat set</button>
      </section>
      {data.sets.map((set) => (
        <section key={set.id} className="stack gap-12" style={{ ...box, padding: 20 }}>
          <div className="row wrap gap-8">
            <strong className="grow">{set.name} · {set.stickers.length} stiker</strong>
            <span className={`pill ${set.status === 'aktif' ? 'pill-green' : 'pill-gray'}`}>{set.status}</span>
            <button type="button" className="btn btn-sm" onClick={() => run(() => api(`/api/admin/sticker-sets/${set.id}/toggle`, { method: 'POST' }), 'Status set diubah')}>{set.status === 'aktif' ? 'Nonaktifkan' : 'Aktifkan'}</button>
          </div>
          <div className="row wrap gap-8">
            {set.stickers.map((s) => (
              <div key={s.id} className="checker stack" style={{ width: 84, height: 84, borderRadius: 10, border: '1px solid #EBDDE4', alignItems: 'center', justifyContent: 'center', position: 'relative' }}>
                {s.url && <img src={s.url} alt={s.name} style={{ maxWidth: 70, maxHeight: 70 }} />}
                <button type="button" aria-label={`Hapus ${s.name}`} onClick={() => window.confirm('Hapus stiker ini?') && run(() => api(`/api/admin/stickers/${s.id}`, { method: 'DELETE' }), 'Stiker dihapus')} style={{ position: 'absolute', top: 2, right: 2, width: 22, height: 22, borderRadius: '50%', border: 0, background: 'rgba(0,0,0,.55)', color: '#fff', cursor: 'pointer', fontSize: 12 }}>×</button>
              </div>
            ))}
          </div>
          <div className="row wrap gap-8">
            <input className="input" style={{ maxWidth: 220, minHeight: 40 }} placeholder="Nama stiker" value={stName} onChange={(e) => setStName(e.target.value)} />
            <UploadButton kind="stiker" accept="image/png,image/webp" className="btn btn-sm btn-outline-red" onError={setErr}
              onDone={(m) => run(async () => { await api(`/api/admin/sticker-sets/${set.id}/stickers`, { method: 'POST', body: { media_id: m.id, name: stName || 'Stiker' } }); setStName(''); }, 'Stiker ditambahkan')}>+ Unggah stiker (PNG/WebP transparan)</UploadButton>
          </div>
        </section>
      ))}
    </div>
  );
}

function Backgrounds({ setErr, toast }) {
  const [rows, setRows] = useState([]);
  const [name, setName] = useState('');
  const load = useCallback(() => api('/api/admin/backgrounds').then(setRows).catch((e) => setErr(e.message)), [setErr]);
  useEffect(() => { load(); }, [load]);
  const run = async (fn, msg) => { try { await fn(); toast(msg); load(); } catch (e) { setErr(e.message); } };
  return (
    <section className="stack gap-16" style={{ ...box, padding: 20 }}>
      <div className="row wrap gap-8">
        <input className="input" style={{ maxWidth: 260 }} placeholder="Nama latar, misalnya Lorong teater" value={name} onChange={(e) => setName(e.target.value)} />
        <UploadButton kind="latar" className="btn btn-primary" onError={setErr} onDone={(m) => run(async () => { await api('/api/admin/backgrounds', { method: 'POST', body: { name: name || 'Latar', media_id: m.id } }); setName(''); }, 'Latar ditambahkan')}>+ Unggah latar bawaan</UploadButton>
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))', gap: 12 }}>
        {rows.map((b) => (
          <div key={b.id} className="stack gap-8">
            <div style={{ aspectRatio: '3 / 4', borderRadius: 12, opacity: b.is_active ? 1 : 0.4, ...(b.url ? { backgroundImage: `url(${b.url})`, backgroundSize: 'cover' } : { background: b.css }) }} />
            <strong className="small">{b.name}</strong>
            <button type="button" className="btn btn-sm" onClick={() => run(() => api(`/api/admin/backgrounds/${b.id}/toggle`, { method: 'POST' }), 'Status latar diubah')}>{b.is_active ? 'Nonaktifkan' : 'Aktifkan'}</button>
          </div>
        ))}
      </div>
    </section>
  );
}

// Stok foto bergilir. slot "beranda" = 2 foto/minggu di beranda tamu, slot "email" = 1 foto/minggu di email konfirmasi.
function MemberPhotos({ slot, setErr, toast, me }) {
  const isEmail = slot === 'email';
  const [data, setData] = useState(null);
  const [name, setName] = useState('');
  const q = `?slot=${slot}`;
  useEffect(() => { api(`/api/admin/member-photos${q}`).then(setData).catch((e) => setErr(e.message)); }, [q, setErr]);
  const run = async (fn, msg) => { try { setData(await fn()); toast(msg); } catch (e) { setErr(e.message); } };
  const sendTest = async () => {
    try { const r = await api('/api/admin/email-test', { method: 'POST' }); toast(`Contoh email ${r.mode} (${r.to})`); } catch (e) { setErr(e.message); }
  };
  if (!data) return <Loading />;
  const live = data.items.filter((i) => i.status === 'Tayang');
  const unit = isEmail ? 'foto' : 'pasangan';
  return (
    <section className="row wrap gap-16" style={{ alignItems: 'flex-start' }}>
      <div className="stack gap-16" style={{ flex: '1 1 420px' }}>
        <div className="stack gap-12" style={{ ...box, padding: 20 }}>
          <strong>Tambah foto ke stok {isEmail ? 'email konfirmasi' : 'beranda tamu'}</strong>
          <label className="field">Nama member (catatan admin, tidak ditampilkan ke pengguna)<input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nama member" /></label>
          <UploadButton kind={isEmail ? 'foto_email' : 'foto_member'} accept={isEmail ? 'image/png,image/webp,image/jpeg' : 'image/png,image/webp'} className="btn" style={{ minHeight: 90, borderRadius: 14, border: '2px dashed #F9A8C4', background: '#FFF1F5', color: 'var(--red-dark)', whiteSpace: 'normal' }} onError={setErr}
            onDone={(m) => run(async () => { const r = await api(`/api/admin/member-photos${q}`, { method: 'POST', body: { media_id: m.id, member_name: name || 'Member' } }); setName(''); return r; }, 'Foto ditambahkan ke akhir antrean')}>
            {isEmail ? 'Klik untuk pilih foto atau logo (PNG, WebP, atau JPG, maks 5 MB). PNG berlatar transparan paling bagus.' : 'Klik untuk pilih file PNG/WebP (latar transparan, tinggi minimal 1200 px, maks 5 MB)'}
          </UploadButton>
        </div>
        <div style={{ ...box, overflow: 'hidden' }}>
          <div className="row wrap" style={{ padding: '14px 20px', borderBottom: '1px solid #EBDDE4', justifyContent: 'space-between' }}><strong>Stok foto</strong><span className="tiny muted">Ganti otomatis tiap Senin 00.00 WIB · {data.per_week} foto per minggu</span></div>
          {data.items.map((p, i) => (
            <div key={p.id} className="row wrap gap-12" style={{ padding: '10px 20px', borderBottom: '1px solid #F3ECEF' }}>
              <span className="checker" style={{ width: 44, height: 56, borderRadius: 8, overflow: 'hidden', display: 'flex', alignItems: 'flex-end', justifyContent: 'center' }}>{p.url && <img src={p.url} alt="" style={{ maxHeight: 56, maxWidth: 44 }} />}</span>
              <div className="stack grow"><strong className="small">{p.member_name}</strong><span className="tiny muted">{p.week}</span></div>
              <span className={`pill ${p.status === 'Tayang' ? 'pill-green' : 'pill-gray'}`}>{p.status}</span>
              <button type="button" className="btn btn-sm" disabled={i === 0} aria-label={`Naikkan ${p.member_name}`} onClick={() => run(() => api(`/api/admin/member-photos/${p.id}/move${q}&direction=-1`, { method: 'POST' }), 'Urutan diubah')}>↑</button>
              <button type="button" className="btn btn-sm" disabled={i === data.items.length - 1} aria-label={`Turunkan ${p.member_name}`} onClick={() => run(() => api(`/api/admin/member-photos/${p.id}/move${q}&direction=1`, { method: 'POST' }), 'Urutan diubah')}>↓</button>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => window.confirm('Hapus foto ini dari stok?') && run(() => api(`/api/admin/member-photos/${p.id}${q}`, { method: 'DELETE' }), 'Foto dihapus')}>Hapus</button>
            </div>
          ))}
          {!data.items.length && <p className="muted small" style={{ padding: 20 }}>Stok kosong. {isEmail ? 'Email konfirmasi dikirim tanpa foto (hanya logo).' : 'Beranda tamu tidak menampilkan foto member.'}</p>}
          {!isEmail && data.items.length === 1 && <p className="notice notice-amber" style={{ margin: 0, borderRadius: 0 }}>Stok baru 1 foto, jadi beranda hanya menampilkan 1 foto. Tambah minimal 1 lagi.</p>}
        </div>
        {!!data.items.length && (
          <div style={{ ...box, overflow: 'hidden' }}>
            <div className="row wrap" style={{ padding: '14px 20px', borderBottom: '1px solid #EBDDE4', justifyContent: 'space-between' }}>
              <strong>Jadwal satu putaran ({data.weeks} minggu)</strong>
              <span className="tiny muted">{isEmail ? `${data.items.length} foto, masing-masing tampil 1 minggu bergantian` : `${data.items.length} foto · ${data.items.length % 2 ? 'ganjil: pasangan bergeser tiap putaran' : 'genap: pasangan tetap tiap putaran'}`}</span>
            </div>
            {data.schedule.map((w) => (
              <div key={w.offset} className="row gap-12 small" style={{ padding: '8px 20px', borderBottom: '1px solid #F3ECEF', background: w.offset === 0 ? 'var(--green-bg)' : undefined }}>
                <span style={{ width: 110, fontWeight: 700 }}>{w.offset === 0 ? 'Minggu ini' : w.offset === 1 ? 'Minggu depan' : `+${w.offset} minggu`}</span>
                <span>{w.names.join('  +  ')}</span>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="stack gap-12" style={{ ...box, padding: 20, flex: '0 1 340px', position: 'sticky', top: 20 }}>
        <strong>Pratinjau {isEmail ? 'email konfirmasi' : 'beranda tamu'} minggu ini</strong>
        {isEmail ? (
          <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid #EBDDE4', fontFamily: 'Arial, Helvetica, sans-serif' }}>
            <div style={{ background: '#FDECEF', padding: '14px 18px 4px' }}><span style={{ fontFamily: 'Georgia, serif', fontStyle: 'italic', fontWeight: 700, fontSize: 20, color: '#E11D48' }}>dometheater48</span></div>
            {live[0] && live[0].url && <div style={{ background: '#FDECEF', display: 'flex', justifyContent: 'center', padding: '4px 18px 0' }}><img src={live[0].url} alt={live[0].member_name} style={{ height: 150, maxWidth: '100%', objectFit: 'contain' }} /></div>}
            <div style={{ padding: '14px 18px', fontSize: 13, lineHeight: 1.6 }}>
              <strong style={{ fontSize: 15 }}>Halo nama_pengguna,</strong>
              <p style={{ margin: '6px 0 10px' }}>Terima kasih sudah mendaftar di dometheater48. Klik tombol di bawah untuk mengonfirmasi email kamu.</p>
              <span style={{ display: 'inline-block', background: '#E11D48', color: '#fff', fontWeight: 700, padding: '8px 16px', borderRadius: 999 }}>Konfirmasi email</span>
            </div>
            <div style={{ background: '#1C1220', color: '#C9AFBD', padding: '10px 18px', fontSize: 11 }}>dometheater48 adalah proyek fan, tidak berafiliasi dengan JKT48.</div>
          </div>
        ) : (
          <div className="row" style={{ height: 240, borderRadius: 14, background: '#FDECEF', justifyContent: 'center', alignItems: 'flex-end', gap: 8, overflow: 'hidden' }}>
            {live.map((p, i) => p.url && <img key={p.id} src={p.url} alt={p.member_name} style={{ height: i ? 200 : 220, transform: `rotate(${i ? 5 : -4}deg)` }} />)}
          </div>
        )}
        <button type="button" className="btn" onClick={() => run(() => api(`/api/admin/member-photos/next${q}`, { method: 'POST' }), `${isEmail ? 'Foto' : 'Pasangan'} berikutnya ditayangkan`)}>Tayangkan {unit} berikutnya sekarang</button>
        <button type="button" className="btn btn-sm btn-ghost" onClick={() => run(() => api(`/api/admin/member-photos/reset${q}`, { method: 'POST' }), `Kembali ke ${unit} pertama`)}>Kembali ke {unit} pertama</button>
        {isEmail
          ? <button type="button" className="btn btn-sm btn-outline-red" onClick={sendTest}>Kirim contoh email ke {me ? me.email : 'emailku'}</button>
          : <Link href="/" className="small" target="_blank">Buka beranda tamu</Link>}
        {isEmail && <span className="tiny muted">Foto ditempel langsung di dalam email, jadi tetap tampil di Gmail walaupun website masih berjalan di laptop.</span>}
      </div>
    </section>
  );
}

function Users({ setErr, toast, me }) {
  const [q, setQ] = useState('');
  const [rows, setRows] = useState(null);
  const load = useCallback(() => api(`/api/admin/users?q=${encodeURIComponent(q)}`).then(setRows).catch((e) => setErr(e.message)), [q, setErr]);
  useEffect(() => { const t = setTimeout(load, 250); return () => clearTimeout(t); }, [load]);
  const patch = async (u, body, msg) => { try { await api(`/api/admin/users/${u.id}`, { method: 'PATCH', body }); toast(msg); load(); } catch (e) { setErr(e.message); } };
  return (
    <section className="stack gap-12" style={{ ...box, padding: 20 }}>
      <input className="input" placeholder="Cari nama pengguna atau email" value={q} onChange={(e) => setQ(e.target.value)} />
      {!rows ? <Loading /> : (
        <div style={{ overflowX: 'auto' }}>
          <table className="table">
            <thead><tr><th>Pengguna</th><th>Email</th><th>Peran</th><th>Cerita</th><th>Status</th><th /></tr></thead>
            <tbody>
              {rows.map((u) => (
                <tr key={u.id}>
                  <td><Link href={`/profil/${u.username}`} className="row gap-8" style={{ color: 'var(--ink)', fontWeight: 700 }}><Avatar user={u} size={32} />@{u.username}</Link></td>
                  <td className="small">{u.email}</td>
                  <td><span className={`pill ${u.role === 'admin' ? 'pill-red' : 'pill-gray'}`}>{u.role}</span></td>
                  <td>{u.stories}</td>
                  <td className="row gap-4 wrap"><span className={`pill ${u.status === 'aktif' ? 'pill-green' : 'pill-pink'}`}>{u.status}</span>{!u.email_verified && <span className="pill pill-amber">belum konfirmasi email</span>}</td>
                  <td className="row gap-4" style={{ justifyContent: 'flex-end' }}>
                    {!u.email_verified && <button type="button" className="btn btn-sm" onClick={() => patch(u, { verify_email: true }, 'Email dikonfirmasi manual')}>Konfirmasi manual</button>}
                    {u.id !== me.id && <button type="button" className={`btn btn-sm ${u.status === 'aktif' ? 'btn-danger' : ''}`} onClick={() => patch(u, { status: u.status === 'aktif' ? 'diblokir' : 'aktif' }, 'Status diubah')}>{u.status === 'aktif' ? 'Blokir' : 'Buka blokir'}</button>}
                    {u.id !== me.id && <button type="button" className="btn btn-sm" onClick={() => window.confirm(`Ubah peran @${u.username}?`) && patch(u, { role: u.role === 'admin' ? 'pengguna' : 'admin' }, 'Peran diubah')}>{u.role === 'admin' ? 'Jadikan pengguna' : 'Jadikan admin'}</button>}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function Stats({ stats, setErr, toast }) {
  if (!stats) return <Loading />;
  const max = Math.max(1, ...stats.per_genre.map((g) => g.count));
  return (
    <section className="stack gap-16" style={{ ...box, padding: 20 }}>
      <strong>Cerita baru per genre (30 hari)</strong>
      {stats.per_genre.map((g) => (
        <div key={g.name} className="row gap-12 small">
          <span style={{ width: 90 }}>{g.name}</span>
          <div className="grow" style={{ height: 14, background: '#F3ECEF', borderRadius: 7 }}><div style={{ height: 14, borderRadius: 7, background: 'var(--red)', width: `${(g.count / max) * 100}%` }} /></div>
          <strong style={{ width: 32, textAlign: 'right' }}>{g.count}</strong>
        </div>
      ))}
      <div className="row wrap gap-8" style={{ borderTop: '1px solid #F3ECEF', paddingTop: 16 }}>
        <span className="small muted grow">Peringkat penulis dihitung worker tiap 1 jam. Hitung ulang sekarang jika perlu.</span>
        <button type="button" className="btn btn-sm" onClick={async () => { try { await api('/api/admin/rankings/recompute', { method: 'POST' }); toast('Peringkat dihitung ulang'); } catch (e) { setErr(e.message); } }}>Hitung ulang peringkat</button>
      </div>
    </section>
  );
}
