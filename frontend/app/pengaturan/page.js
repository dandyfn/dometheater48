'use client';
// Edit profil: foto & banner profil, nama, bio, nama pengguna, email, kata sandi.
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useRequireAuth } from '@/lib/hooks';
import Header from '@/components/Header';
import UploadButton from '@/components/UploadButton';
import { Avatar, ErrorBox, FieldError, FieldOk, Loading } from '@/components/ui';
import { explainPassword, explainUsername } from '@/lib/validate';

function strength(v) {
  if (!v) return 0;
  let n = 0;
  if (v.length >= 8) n++;
  if (/[A-Z]/.test(v) && /[a-z]/.test(v)) n++;
  if (/[0-9]/.test(v)) n++;
  if (/[^A-Za-z0-9]/.test(v)) n++;
  return Math.max(1, n);
}

export default function Pengaturan() {
  const user = useRequireAuth();
  const { setUser } = useAuth();
  const [tab, setTab] = useState('profil');
  const [f, setF] = useState(null);
  const [uCheck, setUCheck] = useState(null);
  const [pw, setPw] = useState({ current: '', new: '', again: '' });
  const [msg, setMsg] = useState('');
  const [err, setErr] = useState('');
  const [fe, setFe] = useState({});

  useEffect(() => { if (user && !f) setF({ display_name: user.display_name, bio: user.bio || '', username: user.username, email: user.email }); }, [user, f]);
  useEffect(() => {
    if (!f || !user || f.username === user.username) { setUCheck(null); return undefined; }
    const t = setTimeout(() => api(`/api/users/check-username?u=${encodeURIComponent(f.username)}`).then(setUCheck).catch(() => {}), 300);
    return () => clearTimeout(t);
  }, [f, user]);

  if (!user || !f) return <Loading />;
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });
  // tampilkan error di bawah kolom yang salah, lalu gulir ke kolom itu
  const showFieldErrors = (errors) => {
    setFe(errors);
    const first = Object.keys(errors)[0];
    setTimeout(() => { const el = document.getElementById(`p-${first}`); if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus({ preventScroll: true }); } }, 50);
  };
  const run = async (fn) => {
    setErr(''); setMsg(''); setFe({});
    try { await fn(); } catch (e) { if (e.errors) showFieldErrors(e.errors); else setErr(e.message); }
  };
  const cls = (k, base = 'input') => `${base} ${fe[k] ? 'input-invalid' : ''}`;
  const aria = (k) => ({ id: `p-${k}`, 'aria-invalid': fe[k] ? true : undefined, 'aria-describedby': fe[k] ? `pe-${k}` : undefined });
  const saveProfile = (extra = {}) => {
    if (!f.display_name.trim()) { showFieldErrors({ display_name: 'Nama tampilan wajib diisi.' }); return; }
    run(async () => { const u = await api('/api/me/profile', { method: 'PATCH', body: { display_name: f.display_name, bio: f.bio, ...extra } }); setUser(u); setMsg('Perubahan disimpan.'); });
  };
  const saveAccount = () => {
    const e = {};
    const ue = explainUsername(f.username.trim());
    if (ue) e.username = ue; else if (uCheck && !uCheck.ok) e.username = uCheck.message;
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Format email belum benar. Contoh: nama@gmail.com';
    if (Object.keys(e).length) { showFieldErrors(e); return; }
    run(async () => { const r = await api('/api/me/account', { method: 'PATCH', body: { username: f.username, email: f.email } }); setUser(r.user); setMsg(r.message); });
  };
  const savePw = () => {
    const e = {};
    if (user.has_password && !pw.current) e.current = 'Isi kata sandi yang sekarang kamu pakai.';
    const pe = explainPassword(pw.new);
    if (pe) e.new = pe;
    if (!e.new && pw.new !== pw.again) e.again = 'Belum sama dengan kata sandi baru di atas.';
    if (Object.keys(e).length) { showFieldErrors(e); return; }
    run(async () => {
    await api('/api/me/password', { method: 'POST', body: { current: pw.current, new: pw.new } });
    setPw({ current: '', new: '', again: '' }); setMsg('Kata sandi diganti.');
  });
  };
  const lvl = strength(pw.new);
  const colors = ['#F3ECEF', '#E11D48', '#F59E0B', '#22C55E', '#15803D'];
  const banner = user.banner_url ? { backgroundImage: `url(${user.banner_url})`, backgroundSize: 'cover', backgroundPosition: 'center' } : { background: '#F3ECEF' };

  return (
    <>
      <Header />
      <main className="row wrap gap-24" style={{ maxWidth: 1000, margin: '0 auto', padding: '28px 24px 64px', alignItems: 'flex-start' }}>
        <nav className="stack gap-4" style={{ flex: '0 0 210px' }} aria-label="Bagian pengaturan">
          <h1 style={{ margin: '0 0 10px', fontSize: 22, fontWeight: 800 }}>Edit profil</h1>
          {[['profil', 'Profil'], ['akun', 'Akun'], ['sandi', 'Kata sandi']].map(([k, l]) => (
            <button key={k} type="button" onClick={() => { setTab(k); setMsg(''); setErr(''); setFe({}); }} style={{ minHeight: 44, textAlign: 'left', padding: '0 14px', borderRadius: 10, border: 0, cursor: 'pointer', fontSize: 15, background: tab === k ? 'var(--pink-soft)' : 'transparent', color: tab === k ? 'var(--red-dark)' : 'var(--ink-2)', fontWeight: tab === k ? 700 : 500 }}>{l}</button>
          ))}
          <Link href={`/profil/${user.username}`} className="small" style={{ padding: '10px 14px' }}>Lihat profil</Link>
        </nav>

        <div className="stack gap-16 grow" style={{ flex: '1 1 520px' }}>
          <ErrorBox error={err} />
          {msg && <p className="notice notice-green" role="status">{msg}</p>}

          {tab === 'profil' && (
            <>
              <section className="card" style={{ overflow: 'hidden' }}>
                <div style={{ position: 'relative', height: 170, ...banner }}>
                  <div className="row gap-8" style={{ position: 'absolute', right: 14, bottom: 14 }}>
                    <UploadButton kind="banner_profil" className="btn btn-sm" onError={setErr} onDone={(m) => saveProfile({ banner_media_id: m.id })}>{user.banner_url ? 'Ganti banner' : 'Tambah banner'}</UploadButton>
                    {user.banner_url && <button type="button" className="btn btn-sm btn-dark" onClick={() => saveProfile({ clear_banner: true })}>Hapus</button>}
                  </div>
                </div>
                <div className="row wrap gap-16" style={{ padding: '0 24px 20px', alignItems: 'flex-end' }}>
                  <span style={{ marginTop: -52, border: '4px solid #fff', borderRadius: '50%', display: 'inline-flex' }}><Avatar user={user} size={104} /></span>
                  <div className="stack"><strong style={{ fontSize: 18 }}>{f.display_name || 'Tanpa nama'}</strong><span className="small muted">@{user.username}</span></div>
                  <span className="grow" />
                  <UploadButton kind="avatar" className="btn btn-sm btn-primary" onError={setErr} onDone={(m) => saveProfile({ avatar_media_id: m.id })}>Ganti foto profil</UploadButton>
                  {user.avatar_url && <button type="button" className="btn btn-sm" onClick={() => saveProfile({ clear_avatar: true })}>Hapus foto</button>}
                </div>
                <p className="tiny muted" style={{ margin: 0, padding: '0 24px 20px' }}>Foto profil: persegi, minimal 400 × 400 px. Banner profil: 1600 × 400 px (4:1). JPG, PNG, atau WebP, maks 5 MB. Otomatis dipotong dan dikompres.</p>
              </section>
              <section className="panel stack gap-16">
                <label className="field">Nama tampilan<input {...aria('display_name')} className={cls('display_name')} value={f.display_name} onChange={set('display_name')} maxLength={60} /><FieldError id="pe-display_name">{fe.display_name}</FieldError></label>
                <label className="field">Bio<textarea className="textarea" rows={3} value={f.bio} onChange={set('bio')} maxLength={500} /></label>
              </section>
              <div className="row gap-8" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn btn-primary" onClick={() => saveProfile()}>Simpan perubahan</button></div>
            </>
          )}

          {tab === 'akun' && (
            <section className="panel stack gap-16">
              <label className="field">Nama pengguna
                <span className={`row ${fe.username || (uCheck && !uCheck.ok) || (f.username !== user.username && explainUsername(f.username.trim())) ? 'input-invalid' : ''}`} style={{ border: '1.5px solid #E5CFD9', borderRadius: 10, overflow: 'hidden' }}><span className="muted" style={{ paddingLeft: 14 }}>@</span><input {...aria('username')} className="input" style={{ border: 0, background: 'transparent' }} value={f.username} onChange={(e) => { setF({ ...f, username: e.target.value.toLowerCase() }); setFe({ ...fe, username: undefined }); }} /></span>
                {fe.username ? <FieldError id="pe-username">{fe.username}</FieldError>
                  : f.username !== user.username && explainUsername(f.username.trim()) ? <FieldError id="pe-username">{explainUsername(f.username.trim())}</FieldError>
                    : uCheck ? (uCheck.ok ? <FieldOk>{uCheck.message}</FieldOk> : <FieldError id="pe-username">{uCheck.message}</FieldError>)
                      : <span className="hint">3–20 karakter: huruf a–z, angka, titik (.), garis bawah (_).</span>}
              </label>
              <label className="field">Email<input {...aria('email')} className={cls('email')} type="email" value={f.email} onChange={set('email')} /><FieldError id="pe-email">{fe.email}</FieldError>
                <span className="hint">{user.email_verified ? 'Email terverifikasi.' : 'Email belum terverifikasi.'} Email baru aktif setelah kamu klik tautan verifikasi yang dikirim.</span>
              </label>
              {!user.email_verified && <button type="button" className="btn btn-sm" style={{ alignSelf: 'flex-start' }} onClick={() => run(async () => { await api('/api/auth/resend-verification', { method: 'POST' }); setMsg('Tautan verifikasi dikirim ulang.'); })}>Kirim ulang verifikasi</button>}
              <p className="notice" style={{ background: 'var(--pink-bg)', margin: 0, color: 'var(--muted-2)' }}>Nama pengguna bisa diganti 1 kali tiap 30 hari.</p>
              <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn btn-primary" onClick={saveAccount}>Simpan perubahan</button></div>
            </section>
          )}

          {tab === 'sandi' && (
            <section className="panel stack gap-16">
              {user.has_password && <label className="field">Kata sandi saat ini<input {...aria('current')} className={cls('current')} type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} autoComplete="current-password" /><FieldError id="pe-current">{fe.current}</FieldError></label>}
              {!user.has_password && <p className="notice notice-pink" style={{ margin: 0 }}>Akunmu dibuat lewat Google. Buat kata sandi agar bisa masuk dengan email juga.</p>}
              <label className="field">Kata sandi baru<input {...aria('new')} className={cls('new')} type="password" value={pw.new} onChange={(e) => setPw({ ...pw, new: e.target.value })} autoComplete="new-password" placeholder="Minimal 8 karakter" /><FieldError id="pe-new">{fe.new}</FieldError></label>
              <div className="row gap-4" aria-hidden="true">{[1, 2, 3, 4].map((i) => <span key={i} className="grow" style={{ height: 6, borderRadius: 3, background: i <= lvl ? colors[lvl] : '#F3ECEF' }} />)}</div>
              <span className="tiny muted">Kekuatan: {['belum diisi', 'lemah', 'sedang', 'kuat', 'sangat kuat'][lvl]}</span>
              <label className="field">Ulangi kata sandi baru<input {...aria('again')} className={cls('again')} type="password" value={pw.again} onChange={(e) => setPw({ ...pw, again: e.target.value })} autoComplete="new-password" /><FieldError id="pe-again">{fe.again}</FieldError></label>
              <Link href="/lupa-sandi" className="small">Lupa kata sandi saat ini?</Link>
              <div className="row" style={{ justifyContent: 'flex-end' }}><button type="button" className="btn btn-primary" onClick={savePw}>Simpan kata sandi</button></div>
            </section>
          )}
        </div>
      </main>
    </>
  );
}
