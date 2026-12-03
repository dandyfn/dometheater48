'use client';
// Masuk / Daftar. Setiap kesalahan ditampilkan tepat di bawah kolom yang salah,
// kolom itu diberi warna merah, lalu layar otomatis digulir ke kolom tersebut.
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth';
import { useQuery } from '@/lib/hooks';
import { FieldError, FieldOk, Logo } from '@/components/ui';
import { explainUsername } from '@/lib/validate';

const LABEL = {
  username: 'Nama pengguna', email: 'Email', identifier: 'Email atau nama pengguna',
  password: 'Kata sandi', birth_date: 'Tanggal lahir', agree: 'Persetujuan Aturan Komunitas',
};
const ORDER = ['username', 'identifier', 'email', 'password', 'birth_date', 'agree'];
function ageOn(iso) {
  const b = new Date(`${iso}T00:00:00`);
  const t = new Date();
  let a = t.getFullYear() - b.getFullYear();
  if (t.getMonth() < b.getMonth() || (t.getMonth() === b.getMonth() && t.getDate() < b.getDate())) a -= 1;
  return a;
}

function validate(mode, f) {
  const e = {};
  if (mode === 'masuk') {
    if (!f.identifier.trim()) e.identifier = 'Isi email atau nama pengguna.';
    if (!f.password) e.password = 'Isi kata sandi.';
    return e;
  }
  const u = explainUsername(f.username.trim());
  if (u) e.username = u;
  if (!f.email.trim()) e.email = 'Isi email.';
  else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(f.email.trim())) e.email = 'Format email belum benar. Contoh: nama@gmail.com';
  if (f.password.length < 8) e.password = f.password ? `Kata sandi minimal 8 karakter (sekarang ${f.password.length}).` : 'Isi kata sandi (minimal 8 karakter).';
  if (!f.birth_date) e.birth_date = 'Isi tanggal lahir.';
  else if (new Date(`${f.birth_date}T00:00:00`) > new Date()) e.birth_date = 'Tanggal lahir tidak boleh di masa depan.';
  else if (ageOn(f.birth_date) < 13) e.birth_date = `Usia minimal 13 tahun untuk membuat akun (usiamu ${ageOn(f.birth_date)} tahun).`;
  if (!f.agree) e.agree = 'Centang persetujuan Aturan Komunitas untuk melanjutkan.';
  return e;
}

export default function MasukPage() {
  const query = useQuery();
  const router = useRouter();
  const { signIn, user, ready } = useAuth();
  const [mode, setMode] = useState('masuk');
  const [form, setForm] = useState(false);
  const [showPw, setShowPw] = useState(false);
  const [f, setF] = useState({ identifier: '', password: '', username: '', email: '', birth_date: '', agree: false });
  const [touched, setTouched] = useState({});
  const [submitted, setSubmitted] = useState(false);
  const [serverErr, setServerErr] = useState({});
  const [uCheck, setUCheck] = useState(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [unconfirmed, setUnconfirmed] = useState(null);
  const [registered, setRegistered] = useState(null);
  const [resent, setResent] = useState(false);
  const [googleId, setGoogleId] = useState(null);
  const gRef = useRef(null);
  const refs = useRef({});
  const next = (query && query.next) || '/beranda';
  const masuk = mode === 'masuk';

  useEffect(() => { if (query && query.mode === 'daftar') setMode('daftar'); }, [query]);
  useEffect(() => { if (ready && user) router.replace(next); }, [ready, user, router, next]);
  useEffect(() => { api('/api/auth/config', { auth: false }).then((c) => setGoogleId(c.google_client_id)).catch(() => {}); }, []);

  // cek nama pengguna ke server (sudah dipakai atau belum) 400 ms setelah berhenti mengetik
  useEffect(() => {
    const u = f.username.trim();
    if (masuk || !u || explainUsername(u)) { setUCheck(null); return undefined; }
    const t = setTimeout(() => {
      api(`/api/users/check-username?u=${encodeURIComponent(u)}`, { auth: false }).then((r) => setUCheck({ ...r, for: u })).catch(() => {});
    }, 400);
    return () => clearTimeout(t);
  }, [f.username, masuk]);

  // tombol Google Identity Services (muncul jika GOOGLE_CLIENT_ID diisi di backend)
  useEffect(() => {
    if (!googleId || form || registered) return undefined;
    const render = () => {
      if (!window.google || !gRef.current) return;
      window.google.accounts.id.initialize({
        client_id: googleId,
        callback: async (resp) => {
          try {
            const r = await api('/api/auth/google', { method: 'POST', body: { credential: resp.credential }, auth: false });
            signIn(r.token, r.user);
            router.replace(next);
          } catch (e) { setErr(e.message); }
        },
      });
      gRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(gRef.current, { theme: 'outline', size: 'large', shape: 'pill', width: 312, text: masuk ? 'signin_with' : 'signup_with' });
    };
    if (window.google) { render(); return undefined; }
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = render;
    document.body.appendChild(s);
    return undefined;
  }, [googleId, form, registered, masuk, signIn, router, next]);

  // gabungkan: kesalahan dari pemeriksaan langsung + dari server + nama pengguna sudah dipakai
  const clientErr = validate(mode, f);
  if (!masuk && uCheck && !uCheck.ok && uCheck.for === f.username.trim()) clientErr.username = uCheck.message;
  const allErr = { ...clientErr, ...serverErr };
  const shown = (k) => ((touched[k] || submitted) ? allErr[k] : null);
  const fieldsInForm = masuk ? ['identifier', 'password'] : ['username', 'email', 'password', 'birth_date', 'agree'];
  const shownList = ORDER.filter((k) => fieldsInForm.includes(k) && shown(k));

  const focusField = (k) => {
    const el = refs.current[k];
    if (el) { el.scrollIntoView({ behavior: 'smooth', block: 'center' }); el.focus({ preventScroll: true }); }
  };

  const set = (k) => (e) => {
    let v = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    if (k === 'username') v = v.toLowerCase();
    setF({ ...f, [k]: v });
    if (serverErr[k]) { const n = { ...serverErr }; delete n[k]; setServerErr(n); }
  };
  const blur = (k) => () => setTouched((t) => ({ ...t, [k]: true }));
  const inputProps = (k) => ({
    id: `f-${k}`,
    ref: (el) => { refs.current[k] = el; },
    onBlur: blur(k),
    'aria-invalid': shown(k) ? true : undefined,
    'aria-describedby': shown(k) ? `e-${k}` : undefined,
    className: `input input-gray ${shown(k) ? 'input-invalid' : ''}`,
  });

  const submit = async (e) => {
    e.preventDefault();
    setErr(''); setUnconfirmed(null); setResent(false); setSubmitted(true);
    const first = ORDER.find((k) => fieldsInForm.includes(k) && allErr[k]);
    if (first) { focusField(first); return; }
    setBusy(true);
    try {
      if (masuk) {
        const r = await api('/api/auth/login', { method: 'POST', body: { identifier: f.identifier.trim(), password: f.password }, auth: false });
        signIn(r.token, r.user);
        router.replace(next);
      } else {
        const r = await api('/api/auth/register', { method: 'POST', body: { username: f.username.trim(), email: f.email.trim(), password: f.password, birth_date: f.birth_date, agree: f.agree }, auth: false });
        setRegistered(r);
      }
    } catch (e2) {
      if (e2.code === 'EMAIL_BELUM_DIKONFIRMASI') setUnconfirmed({ message: e2.message, email: e2.data && e2.data.email });
      else if (e2.errors) {
        setServerErr(e2.errors);
        const k = ORDER.find((x) => e2.errors[x]);
        if (k) setTimeout(() => focusField(k), 50);
      } else setErr(e2.message);
    } finally { setBusy(false); }
  };

  const resend = async (email) => {
    try { await api('/api/auth/resend', { method: 'POST', body: { email }, auth: false }); setResent(true); } catch (e2) { setErr(e2.message); }
  };

  const reset = () => { setErr(''); setUnconfirmed(null); setServerErr({}); setTouched({}); setSubmitted(false); setResent(false); };
  const swap = () => { setMode(masuk ? 'daftar' : 'masuk'); setForm(false); setRegistered(null); reset(); };

  const uTrim = f.username.trim();
  const usernameOk = !masuk && uTrim && !allErr.username && uCheck && uCheck.ok && uCheck.for === uTrim;

  return (
    <div style={{ minHeight: '100vh', position: 'relative', overflow: 'hidden', background: '#fff' }}>
      <svg aria-hidden="true" width="420" height="760" viewBox="0 0 420 760" style={{ position: 'absolute', left: -120, top: -60 }}><path d="M60 0h220c40 60-30 120 10 180s110 50 100 140-120 80-110 170 90 120 40 190-150 60-200 20S0 620 0 560V0z" fill="#E11D48" /></svg>
      <svg aria-hidden="true" width="300" height="420" viewBox="0 0 300 420" style={{ position: 'absolute', right: -90, top: -40 }}><path d="M300 0v400c-60 30-120-20-150-70s-90-40-110-110 50-100 40-160S20 20 60 0z" fill="#E11D48" /></svg>
      <svg aria-hidden="true" width="260" height="300" viewBox="0 0 260 300" style={{ position: 'absolute', right: -60, bottom: -80 }}><path d="M260 300H40c-50-40-20-100 30-120s40-90 100-110 90 20 90 60z" fill="#FB7199" /></svg>

      <header className="row gap-16" style={{ position: 'relative', maxWidth: 1200, margin: '0 auto', padding: '22px 40px' }}>
        <span style={{ background: '#fff', padding: '2px 10px', borderRadius: 10 }}><Logo href="/" size={28} /></span>
        <span className="grow" />
        <button type="button" onClick={swap} className="btn btn-ghost" style={{ color: '#fff', fontSize: 15 }}>{masuk ? 'Daftar' : 'Masuk'}</button>
      </header>

      <main className="row wrap gap-40" style={{ position: 'relative', maxWidth: 1200, margin: '0 auto', padding: '10px 40px 60px', justifyContent: 'center', alignItems: 'flex-start' }}>
        <div aria-hidden="true" className="hide-mobile" style={{ flex: '1 1 460px', maxWidth: 560, position: 'relative', height: 420, marginTop: 40 }}>
          <div style={{ position: 'absolute', left: 0, top: 30, width: 470, height: 300, borderRadius: '18px 18px 0 0', background: '#1C1220', padding: 12 }}>
            <div style={{ width: '100%', height: '100%', borderRadius: 6, background: '#FFF7F9', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}>
              <div className="row gap-8" style={{ height: 26, background: '#fff', borderBottom: '1px solid #F3D9E1', padding: '0 10px' }}><span style={{ fontFamily: 'var(--logo)', fontStyle: 'italic', fontWeight: 700, fontSize: 11, color: '#E11D48' }}>dometheater48</span><span className="grow" style={{ height: 10, borderRadius: 5, background: '#F3ECEF', margin: '0 20px' }} /><span style={{ width: 40, height: 12, borderRadius: 6, background: '#E11D48' }} /></div>
              <div style={{ margin: 10, height: 84, borderRadius: 10, background: 'linear-gradient(120deg,#2A0A14,#5B0F24)' }} />
              <div className="row gap-8" style={{ padding: '0 10px' }}>{['#FBCFE0', '#E9D5FF', '#FDE68A', '#BAE6FD'].map((c) => <span key={c} className="grow" style={{ height: 96, borderRadius: 8, background: c }} />)}</div>
            </div>
          </div>
          <div style={{ position: 'absolute', left: -24, top: 330, width: 518, height: 16, borderRadius: '0 0 14px 14px', background: '#D9CDD3' }} />
          <div style={{ position: 'absolute', left: 380, top: 120, width: 130, height: 260, borderRadius: 22, background: '#1C1220', padding: 7 }}>
            <div style={{ width: '100%', height: '100%', borderRadius: 16, background: 'radial-gradient(ellipse at 50% 0%,rgba(255,220,160,.5),transparent 55%),linear-gradient(#2A0A14,#5B0F24)', padding: 8, display: 'flex', flexDirection: 'column', gap: 6 }}>
              <span style={{ marginTop: 20, height: 30, borderRadius: 6, background: 'rgba(255,251,245,.94)' }} />
              <span style={{ alignSelf: 'flex-end', width: 60, height: 18, borderRadius: 10, background: '#fff' }} />
              <span style={{ alignSelf: 'center', width: 40, height: 40, borderRadius: '46% 54% 50% 50%', background: '#FB7199', transform: 'rotate(-12deg)' }} />
            </div>
          </div>
        </div>

        <section className="stack gap-16" style={{ flex: '0 1 420px', background: '#fff', border: '1px solid #EDE4E8', borderRadius: 8, boxShadow: '0 2px 12px rgba(28,18,32,.08)', padding: '40px 44px' }}>
          {registered ? (
            <div className="stack gap-12">
              <h1 className="center" style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>Cek email kamu</h1>
              <p className="notice notice-green" style={{ margin: 0 }}>{registered.message}</p>
              <p className="small muted" style={{ margin: 0 }}>Tidak menemukan emailnya? Cek folder Spam atau Promosi, atau kirim ulang.</p>
              {resent && <FieldOk>Tautan konfirmasi sudah dikirim ulang.</FieldOk>}
              <button type="button" className="btn" onClick={() => resend(registered.email)}>Kirim ulang tautan</button>
              <button type="button" className="btn btn-dark" onClick={() => { const em = registered.email; setRegistered(null); setMode('masuk'); setForm(true); reset(); setF({ ...f, identifier: em, password: '' }); }}>Sudah konfirmasi? Masuk</button>
            </div>
          ) : !form ? (
            <>
              <h1 className="center" style={{ margin: '0 0 10px', fontSize: 26, fontWeight: 800 }}>{masuk ? 'Masuk ke dometheater48' : 'Daftar ke dometheater48'}</h1>
              {googleId ? <div ref={gRef} style={{ display: 'flex', justifyContent: 'center', minHeight: 44 }} />
                : <p className="tiny muted center" style={{ margin: 0 }}>Masuk dengan Google aktif setelah GOOGLE_CLIENT_ID diisi di backend.</p>}
              <div className="row gap-12 small muted"><span className="grow" style={{ height: 1, background: '#EDE4E8' }} />atau<span className="grow" style={{ height: 1, background: '#EDE4E8' }} /></div>
              <button type="button" className="btn btn-dark" style={{ minHeight: 50 }} onClick={() => { setForm(true); reset(); }}>{masuk ? 'Masuk dengan email' : 'Daftar dengan email'}</button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn-ghost" style={{ alignSelf: 'center', color: 'var(--ink)', fontWeight: 700 }} onClick={() => { setForm(false); reset(); }}>‹ Kembali ke semua opsi</button>
              <form className="stack gap-16" onSubmit={submit} noValidate>
                {!masuk && (
                  <div className="field">
                    <label htmlFor="f-username">Nama pengguna</label>
                    <input {...inputProps('username')} value={f.username} onChange={set('username')} placeholder="contoh: dandy.fn" autoComplete="username" autoCapitalize="none" spellCheck={false} />
                    {shown('username') ? <FieldError id="e-username">{shown('username')}</FieldError>
                      : usernameOk ? <FieldOk>{uCheck.message}</FieldOk>
                        : <span className="hint">3–20 karakter: huruf a–z, angka, titik (.), garis bawah (_). Huruf besar otomatis jadi huruf kecil.</span>}
                  </div>
                )}
                <div className="field">
                  <label htmlFor={masuk ? 'f-identifier' : 'f-email'}>{masuk ? 'Email atau nama pengguna' : 'Email'}</label>
                  {masuk
                    ? <input {...inputProps('identifier')} type="text" value={f.identifier} onChange={set('identifier')} autoComplete="username" autoCapitalize="none" />
                    : <input {...inputProps('email')} type="email" value={f.email} onChange={set('email')} autoComplete="email" placeholder="nama@gmail.com" />}
                  <FieldError id={masuk ? 'e-identifier' : 'e-email'}>{shown(masuk ? 'identifier' : 'email')}</FieldError>
                </div>
                <div className="field">
                  <label htmlFor="f-password">Kata sandi</label>
                  <span className={`row ${shown('password') ? 'input-invalid' : ''}`} style={{ background: '#F3F1F2', borderRadius: 4, border: '1.5px solid transparent' }}>
                    <input {...inputProps('password')} className="input input-gray grow" style={{ background: 'transparent' }} type={showPw ? 'text' : 'password'} value={f.password} onChange={set('password')} autoComplete={masuk ? 'current-password' : 'new-password'} />
                    <button type="button" className="btn btn-ghost" style={{ color: 'var(--red-deep)' }} onClick={() => setShowPw(!showPw)}>{showPw ? 'Sembunyikan' : 'Tampilkan'}</button>
                  </span>
                  {shown('password') ? <FieldError id="e-password">{shown('password')}</FieldError>
                    : !masuk && <span className={f.password.length >= 8 ? 'field-ok' : 'hint'}>{f.password.length >= 8 ? 'Panjang kata sandi sudah cukup.' : `Minimal 8 karakter (sekarang ${f.password.length}).`}</span>}
                </div>
                {!masuk && (
                  <>
                    <div className="field">
                      <label htmlFor="f-birth_date">Tanggal lahir</label>
                      <input {...inputProps('birth_date')} type="date" value={f.birth_date} onChange={set('birth_date')} max={new Date().toISOString().slice(0, 10)} />
                      {shown('birth_date') ? <FieldError id="e-birth_date">{shown('birth_date')}</FieldError>
                        : <span className="hint">Dipakai untuk menyaring cerita sesuai umur. Tidak ditampilkan di profil.</span>}
                    </div>
                    <div className="stack gap-8">
                      <label className={`row gap-8 small ${shown('agree') ? 'check-invalid' : ''}`} style={{ alignItems: 'flex-start', lineHeight: 1.5 }}>
                        <input id="f-agree" ref={(el) => { refs.current.agree = el; }} type="checkbox" checked={f.agree} onChange={set('agree')} onBlur={blur('agree')} aria-invalid={shown('agree') ? true : undefined} aria-describedby={shown('agree') ? 'e-agree' : undefined} style={{ width: 20, height: 20, accentColor: '#E11D48', flex: 'none' }} />
                        Saya setuju dengan Aturan Komunitas: tanpa konten seksual tentang member dan tanpa romance yang melibatkan member di bawah 18 tahun.
                      </label>
                      <FieldError id="e-agree">{shown('agree')}</FieldError>
                    </div>
                  </>
                )}

                {submitted && shownList.length > 0 && (
                  <div className="error-summary" role="alert">
                    <span>Belum bisa {masuk ? 'masuk' : 'daftar'}. Perbaiki:</span>
                    {shownList.map((k) => <button key={k} type="button" onClick={() => focusField(k)}>{LABEL[k]}</button>)}
                  </div>
                )}
                {err && <FieldError id="e-general">{err}</FieldError>}
                {unconfirmed && (
                  <div className="notice notice-amber stack gap-8" role="alert">
                    <span>{unconfirmed.message}</span>
                    {resent ? <strong>Tautan konfirmasi sudah dikirim ulang.</strong>
                      : unconfirmed.email && <button type="button" className="btn btn-sm" onClick={() => resend(unconfirmed.email)}>Kirim ulang tautan konfirmasi</button>}
                  </div>
                )}
                <button type="submit" className="btn btn-dark" style={{ minHeight: 50 }} disabled={busy}>{busy ? 'Memproses…' : masuk ? 'Masuk' : 'Daftar'}</button>
              </form>
            </>
          )}
          {!form && err && <FieldError id="e-general2">{err}</FieldError>}
          {masuk && !registered && <Link href="/lupa-sandi" className="center" style={{ fontWeight: 700, color: 'var(--ink)' }}>Lupa kata sandi?</Link>}
          <p className="center small" style={{ margin: 0, borderTop: '1px solid #EDE4E8', paddingTop: 16 }}>
            {masuk ? 'Belum punya akun?' : 'Sudah punya akun?'}{' '}
            <button type="button" onClick={swap} style={{ border: 0, background: 'transparent', color: 'var(--red)', fontWeight: 700, cursor: 'pointer' }}>{masuk ? 'Daftar' : 'Masuk'}</button>
          </p>
        </section>
      </main>
    </div>
  );
}
