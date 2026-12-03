'use client';
// Editor bab: adegan berlatar + elemen bebas posisi (geser, putar 0-360, balik, ukuran, transparansi teks).
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { api } from '@/lib/api';
import { useRequireAuth, useToast } from '@/lib/hooks';
import SceneView, { backgroundStyle } from '@/components/SceneView';
import UploadButton from '@/components/UploadButton';
import { ErrorBox, Loading, Logo } from '@/components/ui';

let keySeq = 0;
const newKey = () => `k${Date.now().toString(36)}${(keySeq++).toString(36)}`;
const COLORS = ['#2A1F28', '#FFFFFF', '#BE123C', '#FB7199', '#7E22CE', '#1D4ED8', '#15803D', '#F59E0B'];
const GRID = [['Kiri atas', 18, 15], ['Tengah atas', 50, 15], ['Kanan atas', 82, 15], ['Kiri tengah', 18, 50], ['Tengah', 50, 50], ['Kanan tengah', 82, 50], ['Kiri bawah', 18, 85], ['Tengah bawah', 50, 85], ['Kanan bawah', 82, 85]];
const TYPE_NAME = { teks: 'Teks', gambar: 'Gambar', stiker: 'Stiker', suara: 'Suara', video: 'Video' };

function fromApi(scenes) {
  return scenes.map((s) => ({
    key: newKey(), background_type: s.background_type, dim_percent: s.dim_percent,
    background_id: s.background && s.background.type === 'bawaan' ? s.background.id : null,
    background_media_id: s.background && s.background.type === 'unggahan' ? s.background.media.id : null,
    background: s.background,
    elements: s.elements.map((e) => ({ ...e, key: newKey() })),
  }));
}

function toApi(scenes) {
  return scenes.map((s) => ({
    background_type: s.background_type, background_id: s.background_id, background_media_id: s.background_media_id,
    dim_percent: s.dim_percent,
    elements: s.elements.map((e) => ({
      type: e.type, x: Math.round(e.x * 10) / 10, y: Math.round(e.y * 10) / 10, rotation: Math.round(e.rotation) % 361,
      flip_x: !!e.flip_x, flip_y: !!e.flip_y, scale: e.scale, opacity: e.opacity, text: e.text || '',
      media_id: e.media ? e.media.id : null, sticker_id: e.sticker ? e.sticker.id : null, style: e.style || {},
    })),
  }));
}

const blankScene = () => ({ key: newKey(), background_type: 'polos', background_id: null, background_media_id: null, background: null, dim_percent: 20, elements: [] });

export default function EditorPage() {
  const user = useRequireAuth();
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [title, setTitle] = useState('');
  const [scenes, setScenes] = useState([]);
  const [si, setSi] = useState(0);
  const [selKey, setSelKey] = useState(null);
  const [tab, setTab] = useState('elemen');
  const [bgs, setBgs] = useState([]);
  const [sets, setSets] = useState([]);
  const [setIdx, setSetIdx] = useState(0);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState(null);
  const [err, setErr] = useState('');
  const stageRef = useRef(null);
  const drag = useRef(null);
  const [toastNode, toast] = useToast();

  const loadSets = () => api('/api/sticker-sets').then(setSets).catch(() => {});
  useEffect(() => {
    if (!user) return;
    api(`/api/chapters/${id}?edit=true`).then((d) => {
      setData(d); setTitle(d.chapter.title);
      const sc = fromApi(d.scenes);
      setScenes(sc.length ? sc : [blankScene()]);
    }).catch((e) => setErr(e.message));
    api('/api/backgrounds').then(setBgs).catch(() => {});
    loadSets();
  }, [user, id]);

  const scene = scenes[si];
  const el = scene ? scene.elements.find((e) => e.key === selKey) : null;

  const updateScene = useCallback((patch) => {
    setScenes((all) => all.map((s, i) => (i === si ? { ...s, ...(typeof patch === 'function' ? patch(s) : patch) } : s)));
    setDirty(true);
  }, [si]);
  const updateEl = useCallback((patch) => {
    updateScene((s) => ({ elements: s.elements.map((e) => (e.key === selKey ? { ...e, ...patch, style: patch.style ? { ...e.style, ...patch.style } : e.style } : e)) }));
  }, [updateScene, selKey]);

  const addElement = (partial) => {
    const e = { key: newKey(), x: 50, y: 50, rotation: 0, flip_x: false, flip_y: false, scale: 100, opacity: 100, text: '', style: {}, media: null, sticker: null, ...partial };
    updateScene((s) => ({ elements: [...s.elements, e] }));
    setSelKey(e.key);
    setTab('elemen');
  };

  const save = useCallback(async (silent = false) => {
    setSaving(true); setErr('');
    try {
      const d = await api(`/api/chapters/${id}`, { method: 'PUT', body: { title, scenes: toApi(scenes) } });
      setData((old) => ({ ...old, chapter: d.chapter }));
      setDirty(false); setSavedAt(new Date());
      if (!silent) toast('Draf tersimpan');
      return true;
    } catch (e) { setErr(e.message); return false; } finally { setSaving(false); }
  }, [id, title, scenes, toast]);

  // simpan otomatis tiap 20 detik jika ada perubahan
  useEffect(() => {
    if (!dirty) return undefined;
    const t = setTimeout(() => save(true), 20000);
    return () => clearTimeout(t);
  }, [dirty, scenes, title, save]);
  useEffect(() => {
    const warn = (e) => { if (dirty) { e.preventDefault(); e.returnValue = ''; } };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  // tombol keyboard: Delete hapus elemen, panah geser 1%
  useEffect(() => {
    const onKey = (e) => {
      if (!selKey || ['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement && document.activeElement.tagName)) return;
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); removeEl(); }
      const step = e.shiftKey ? 5 : 1;
      const mv = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
      if (mv && el) { e.preventDefault(); updateEl({ x: Math.max(0, Math.min(100, el.x + mv[0])), y: Math.max(0, Math.min(100, el.y + mv[1])) }); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const onElementPointerDown = (e, key) => {
    e.preventDefault();
    setSelKey(key); setTab('elemen');
    const target = scene.elements.find((x) => x.key === key);
    const rect = stageRef.current.getBoundingClientRect();
    drag.current = { key, sx: e.clientX, sy: e.clientY, ox: target.x, oy: target.y, w: rect.width, h: rect.height };
  };
  const onMove = (e) => {
    const d = drag.current;
    if (!d) return;
    const x = Math.max(0, Math.min(100, d.ox + ((e.clientX - d.sx) / d.w) * 100));
    const y = Math.max(0, Math.min(100, d.oy + ((e.clientY - d.sy) / d.h) * 100));
    setScenes((all) => all.map((s, i) => (i === si ? { ...s, elements: s.elements.map((x2) => (x2.key === d.key ? { ...x2, x, y } : x2)) } : s)));
    setDirty(true);
  };
  const onUp = () => { drag.current = null; };

  const removeEl = () => { updateScene((s) => ({ elements: s.elements.filter((x) => x.key !== selKey) })); setSelKey(null); };
  const layer = (dir) => updateScene((s) => {
    const rest = s.elements.filter((x) => x.key !== selKey);
    const cur = s.elements.find((x) => x.key === selKey);
    return { elements: dir > 0 ? [...rest, cur] : [cur, ...rest] };
  });
  const duplicate = () => {
    if (!el) return;
    const { key: _old, id: _id, ...rest } = el;
    addElement({ ...rest, x: Math.min(100, el.x + 4), y: Math.min(100, el.y + 4) });
  };

  const moveScene = (dir) => {
    const j = si + dir;
    if (j < 0 || j >= scenes.length) return;
    const n = [...scenes];
    [n[si], n[j]] = [n[j], n[si]];
    setScenes(n); setSi(j); setDirty(true);
  };
  const deleteScene = () => {
    if (scenes.length <= 1) { setScenes([blankScene()]); setSi(0); setDirty(true); return; }
    if (!window.confirm('Hapus adegan ini?')) return;
    const n = scenes.filter((_, i) => i !== si);
    setScenes(n); setSi(Math.max(0, si - 1)); setSelKey(null); setDirty(true);
  };
  const addScene = () => { const n = [...scenes]; n.splice(si + 1, 0, blankScene()); setScenes(n); setSi(si + 1); setSelKey(null); setDirty(true); };
  const dupScene = () => { const c = { ...scene, key: newKey(), elements: scene.elements.map((x) => ({ ...x, key: newKey() })) }; const n = [...scenes]; n.splice(si + 1, 0, c); setScenes(n); setSi(si + 1); setDirty(true); };

  const publish = async () => {
    if (!(await save(true))) return;
    try {
      await api(`/api/chapters/${id}/publish`, { method: 'POST' });
      setData((d) => ({ ...d, chapter: { ...d.chapter, status: 'terbit' } }));
      toast('Bab terbit!');
    } catch (e) { setErr(e.message); }
  };

  if (!user || (!data && !err)) return <Loading />;
  if (!data) return <main className="container" style={{ padding: 40 }}><ErrorBox error={err} /></main>;

  const curSet = sets[setIdx];
  const st = (el && el.style) || {};
  const chipStyle = (on) => ({ flex: 1, minHeight: 36, borderRadius: 8, border: `1.5px solid ${on ? '#E11D48' : '#F3D9E1'}`, background: on ? '#FFE4EC' : '#fff', color: on ? '#9F1239' : '#4A3B47', fontWeight: 600, fontSize: 12, cursor: 'pointer' });

  return (
    <div style={{ minHeight: '100vh', background: '#F6EEF2', display: 'flex', flexDirection: 'column' }}>
      <header style={{ background: '#fff', borderBottom: '1px solid var(--line)', position: 'sticky', top: 0, zIndex: 20 }}>
        <div className="row wrap gap-12" style={{ padding: '10px 20px' }}>
          <Logo href="/beranda" size={22} />
          <Link href={`/tulis/${data.story.id}`} className="small">‹ {data.story.title}</Link>
          <label className="grow" style={{ minWidth: 200 }}><span className="sr-only">Judul bab</span>
            <input className="input" style={{ minHeight: 40, fontWeight: 700 }} value={title} onChange={(e) => { setTitle(e.target.value); setDirty(true); }} />
          </label>
          <span className="tiny muted">{saving ? 'Menyimpan…' : dirty ? 'Belum disimpan' : savedAt ? `Tersimpan ${savedAt.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}` : 'Tersimpan'}</span>
          <span className={`pill ${data.chapter.status === 'terbit' ? 'pill-green' : 'pill-gray'}`}>{data.chapter.status}</span>
          <button type="button" className="btn btn-sm" onClick={() => save()} disabled={saving}>Simpan draf</button>
          <Link href={`/baca/${id}`} className="btn btn-sm" onClick={(e) => { if (dirty && !window.confirm('Ada perubahan yang belum disimpan. Tetap buka pratinjau?')) e.preventDefault(); }}>Pratinjau</Link>
          <button type="button" className="btn btn-sm btn-primary" onClick={publish}>{data.chapter.status === 'terbit' ? 'Simpan & perbarui' : 'Terbitkan bab'}</button>
        </div>
        {err && <div style={{ padding: '0 20px 10px' }}><ErrorBox error={err} /></div>}
      </header>

      <div className="row" style={{ flex: 1, alignItems: 'stretch', flexWrap: 'wrap' }}>
        {/* kiri: tambah elemen + daftar adegan */}
        <aside className="stack gap-8" style={{ flex: '0 0 210px', background: '#fff', borderRight: '1px solid var(--line)', padding: '18px 14px' }}>
          <span className="eyebrow" style={{ color: 'var(--muted)' }}>Tambah ke adegan</span>
          <button type="button" className="btn" style={{ justifyContent: 'flex-start', borderRadius: 12 }} onClick={() => addElement({ type: 'teks', text: 'Teks baru', style: { box: 'putih', font: 'serif', size: 22, width: 420 } })}>T · Teks</button>
          <button type="button" className="btn" style={{ justifyContent: 'flex-start', borderRadius: 12 }} onClick={() => addElement({ type: 'teks', text: 'Dialog…', style: { box: 'gelembung', font: 'sans', size: 22, width: 360 } })}>“ · Gelembung dialog</button>
          <UploadButton kind="gambar" className="btn" style={{ justifyContent: 'flex-start', borderRadius: 12 }} onError={setErr} onDone={(m) => addElement({ type: 'gambar', media: m, style: { width: 360 } })}>G · Gambar</UploadButton>
          <button type="button" className="btn" style={{ justifyContent: 'flex-start', borderRadius: 12 }} onClick={() => setTab('stiker')}>S · Stiker</button>
          <UploadButton kind="suara" accept="audio/*" className="btn" style={{ justifyContent: 'flex-start', borderRadius: 12 }} onError={setErr} onDone={(m) => addElement({ type: 'suara', media: m, style: { width: 380 } })}>♪ · Suara</UploadButton>
          <UploadButton kind="video" accept="video/*" className="btn" style={{ justifyContent: 'flex-start', borderRadius: 12 }} onError={setErr} onDone={(m) => addElement({ type: 'video', media: m, style: { width: 440 } })}>▶ · Video</UploadButton>
          <p className="tiny muted" style={{ margin: 0 }}>Gambar maks 5 MB, suara 10 MB, video 50 MB.</p>

          <span className="eyebrow" style={{ color: 'var(--muted)', marginTop: 14 }}>Adegan di bab ini</span>
          {scenes.map((s, i) => (
            <button key={s.key} type="button" onClick={() => { setSi(i); setSelKey(null); }}
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 6, borderRadius: 12, border: `1.5px solid ${i === si ? '#E11D48' : '#F3D9E1'}`, background: i === si ? '#FFE4EC' : '#fff', cursor: 'pointer', textAlign: 'left' }}>
              <span style={{ width: 30, height: 40, borderRadius: 6, flex: 'none', ...backgroundStyle(s), border: '1px solid #eee' }} />
              <span className="small" style={{ fontWeight: i === si ? 700 : 500 }}>Adegan {i + 1}<br /><span className="tiny muted">{s.elements.length} elemen</span></span>
            </button>
          ))}
          <button type="button" className="btn btn-sm" style={{ borderStyle: 'dashed', color: 'var(--red-deep)' }} onClick={addScene}>+ Adegan baru</button>
          <div className="row gap-4">
            <button type="button" className="btn btn-sm grow" onClick={() => moveScene(-1)} aria-label="Naikkan adegan">↑</button>
            <button type="button" className="btn btn-sm grow" onClick={() => moveScene(1)} aria-label="Turunkan adegan">↓</button>
            <button type="button" className="btn btn-sm grow" onClick={dupScene}>Salin</button>
          </div>
          <button type="button" className="btn btn-sm btn-danger" onClick={deleteScene}>Hapus adegan</button>
        </aside>

        {/* tengah: panggung adegan */}
        <main className="stack gap-8" style={{ flex: '1 1 480px', minWidth: 0, padding: 20, alignItems: 'center' }}>
          <p className="small muted center" style={{ margin: 0 }}>Seret elemen ke mana saja. Klik elemen untuk memilih. Delete untuk hapus, panah untuk geser.</p>
          <div style={{ width: '100%', maxWidth: 560, borderRadius: 18, overflow: 'hidden', boxShadow: '0 4px 20px rgba(28,18,32,.12)' }}>
            {scene && (
              <SceneView scene={scene} mode="edit" selectedKey={selKey} stageRef={stageRef}
                onElementPointerDown={onElementPointerDown} onStagePointerMove={onMove} onStagePointerUp={onUp}
                onStageClick={() => setSelKey(null)} />
            )}
          </div>
          <span className="tiny muted">Ukuran adegan 720 × 960, diperkecil proporsional di layar HP.</span>
        </main>

        {/* kanan: panel properti */}
        <aside className="stack gap-16" style={{ flex: '0 0 310px', background: '#fff', borderLeft: '1px solid var(--line)', padding: 18, overflowY: 'auto' }}>
          <div className="seg" style={{ alignSelf: 'stretch', justifyContent: 'space-between' }}>
            {[['elemen', 'Elemen'], ['latar', 'Latar'], ['stiker', 'Stiker']].map(([k, l]) => <button key={k} type="button" className={tab === k ? 'active' : ''} onClick={() => setTab(k)} style={{ flex: 1 }}>{l}</button>)}
          </div>

          {tab === 'elemen' && !el && <p className="small muted">Pilih elemen di adegan untuk mengatur posisi, putaran, ukuran, dan gayanya.</p>}
          {tab === 'elemen' && el && (
            <div className="stack gap-12">
              <strong>{TYPE_NAME[el.type]} terpilih</strong>
              {el.type === 'teks' && (
                <>
                  <label className="field">Isi teks<textarea className="textarea" rows={4} value={el.text} onChange={(e) => updateEl({ text: e.target.value })} maxLength={3000} /></label>
                  <span className="small" style={{ fontWeight: 600 }}>Bentuk kotak</span>
                  <div className="row gap-4">{[['putih', 'Putih'], ['gelembung', 'Gelembung'], ['tanpa', 'Tanpa']].map(([k, l]) => <button key={k} type="button" style={chipStyle((st.box || 'putih') === k)} onClick={() => updateEl({ style: { box: k } })}>{l}</button>)}</div>
                  <span className="small" style={{ fontWeight: 600 }}>Font</span>
                  <div className="row gap-4">{[['sans', 'Sans', 'var(--sans)'], ['serif', 'Serif', 'var(--serif)'], ['tulisan', 'Tulisan', 'var(--hand)']].map(([k, l, ff]) => <button key={k} type="button" style={{ ...chipStyle(st.font === k), fontFamily: ff }} onClick={() => updateEl({ style: { font: k } })}>{l}</button>)}</div>
                  <span className="small" style={{ fontWeight: 600 }}>Ukuran huruf: {st.size || 20}px</span>
                  <input type="range" min="12" max="110" value={st.size || 20} onChange={(e) => updateEl({ style: { size: Number(e.target.value) } })} style={{ accentColor: '#E11D48' }} />
                  {(st.box || 'putih') !== 'tanpa' && (<>
                    <span className="small" style={{ fontWeight: 600 }}>Lebar kotak: {st.width || 420}px</span>
                    <input type="range" min="140" max="680" value={st.width || 420} onChange={(e) => updateEl({ style: { width: Number(e.target.value) } })} style={{ accentColor: '#E11D48' }} />
                  </>)}
                  <span className="small" style={{ fontWeight: 600 }}>Warna</span>
                  <div className="row wrap gap-8">
                    {COLORS.map((c) => <button key={c} type="button" aria-label={`Warna ${c}`} onClick={() => updateEl({ style: { color: c } })} style={{ width: 30, height: 30, borderRadius: '50%', background: c, border: `3px solid ${st.color === c ? '#FB7199' : '#fff'}`, boxShadow: '0 0 0 1px #E5CFD9', cursor: 'pointer' }} />)}
                    <input type="color" value={st.color || '#2A1F28'} onChange={(e) => updateEl({ style: { color: e.target.value } })} aria-label="Warna lain" style={{ width: 34, height: 30, border: 0, background: 'none' }} />
                  </div>
                  <div className="row gap-4">
                    <button type="button" style={{ ...chipStyle(st.bold), fontWeight: 800 }} onClick={() => updateEl({ style: { bold: !st.bold } })}>Tebal</button>
                    <button type="button" style={{ ...chipStyle(st.italic), fontStyle: 'italic' }} onClick={() => updateEl({ style: { italic: !st.italic } })}>Miring</button>
                    {['left', 'center', 'right'].map((a) => <button key={a} type="button" style={chipStyle((st.align || 'left') === a)} onClick={() => updateEl({ style: { align: a } })}>{{ left: 'Kiri', center: 'Tengah', right: 'Kanan' }[a]}</button>)}
                  </div>
                  <span className="small" style={{ fontWeight: 600 }}>Transparansi teks: {el.opacity}%</span>
                  <input type="range" min="10" max="100" value={el.opacity} onChange={(e) => updateEl({ opacity: Number(e.target.value) })} style={{ accentColor: '#E11D48' }} />
                </>
              )}
              {el.type !== 'teks' && (
                <>
                  <span className="small" style={{ fontWeight: 600 }}>Lebar: {st.width || (el.type === 'stiker' ? 180 : 360)}px</span>
                  <input type="range" min="60" max="720" value={st.width || (el.type === 'stiker' ? 180 : 360)} onChange={(e) => updateEl({ style: { width: Number(e.target.value) } })} style={{ accentColor: '#E11D48' }} />
                </>
              )}
              {el.type === 'stiker' && <p className="notice notice-pink tiny" style={{ margin: 0 }}>Stiker selalu berlatar transparan, jadi yang tampil hanya bentuk stikernya.</p>}

              <span className="small" style={{ fontWeight: 600 }}>Posisi cepat</span>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 6 }}>
                {GRID.map(([n, x, y]) => <button key={n} type="button" aria-label={n} style={{ ...chipStyle(false), fontSize: 11 }} onClick={() => updateEl({ x, y })}>{n}</button>)}
              </div>
              <span className="small" style={{ fontWeight: 600 }}>Putar: {Math.round(el.rotation)}°</span>
              <input type="range" min="0" max="360" value={el.rotation} onChange={(e) => updateEl({ rotation: Number(e.target.value) })} style={{ accentColor: '#E11D48' }} />
              <div className="row gap-4">
                {[['-15°', -15], ['0°', 'z'], ['90°', 90], ['180°', 180], ['+15°', 15]].map(([l, v]) => (
                  <button key={l} type="button" style={chipStyle(false)} onClick={() => updateEl({ rotation: v === 'z' ? 0 : (l.startsWith('+') || l.startsWith('-')) ? ((el.rotation + v) % 360 + 360) % 360 : v })}>{l}</button>
                ))}
              </div>
              <div className="row gap-4">
                <button type="button" style={chipStyle(el.flip_x)} onClick={() => updateEl({ flip_x: !el.flip_x })}>Balik kiri-kanan</button>
                <button type="button" style={chipStyle(el.flip_y)} onClick={() => updateEl({ flip_y: !el.flip_y })}>Balik atas-bawah</button>
              </div>
              <span className="small" style={{ fontWeight: 600 }}>Skala: {el.scale}%</span>
              <input type="range" min="20" max="300" value={el.scale} onChange={(e) => updateEl({ scale: Number(e.target.value) })} style={{ accentColor: '#E11D48' }} />
              <div className="row gap-4">
                <button type="button" style={chipStyle(false)} onClick={() => layer(1)}>Ke depan</button>
                <button type="button" style={chipStyle(false)} onClick={() => layer(-1)}>Ke belakang</button>
                <button type="button" style={chipStyle(false)} onClick={duplicate}>Salin</button>
              </div>
              <button type="button" className="btn btn-danger btn-sm" onClick={removeEl}>Hapus elemen</button>
            </div>
          )}

          {tab === 'latar' && scene && (
            <div className="stack gap-12">
              <strong>Latar adegan {si + 1}</strong>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8 }}>
                {bgs.map((b) => {
                  const on = scene.background_type === 'bawaan' && scene.background_id === b.id;
                  return (
                    <button key={b.id} type="button" aria-label={`Latar ${b.name}`} onClick={() => updateScene({ background_type: 'bawaan', background_id: b.id, background_media_id: null, background: { type: 'bawaan', ...b } })}
                      style={{ aspectRatio: '1', borderRadius: 12, cursor: 'pointer', display: 'flex', alignItems: 'flex-end', justifyContent: 'center', padding: 6, border: `3px solid ${on ? '#E11D48' : '#F3D9E1'}`, ...(b.url ? { backgroundImage: `url(${b.url})`, backgroundSize: 'cover' } : { background: b.css }) }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: '#fff', background: 'rgba(0,0,0,.5)', padding: '2px 6px', borderRadius: 6 }}>{b.name}</span>
                    </button>
                  );
                })}
                <button type="button" onClick={() => updateScene({ background_type: 'polos', background_id: null, background_media_id: null, background: null })}
                  style={{ aspectRatio: '1', borderRadius: 12, cursor: 'pointer', background: '#FFFBF5', border: `3px solid ${scene.background_type === 'polos' ? '#E11D48' : '#F3D9E1'}`, fontSize: 11, fontWeight: 700 }}>Polos</button>
              </div>
              <UploadButton kind="latar" className="btn btn-outline-red" onError={setErr}
                onDone={(m) => updateScene({ background_type: 'unggahan', background_id: null, background_media_id: m.id, background: { type: 'unggahan', media: m, url: m.url } })}>
                {scene.background_type === 'unggahan' ? 'Ganti latar unggahan' : '+ Unggah latar sendiri'}
              </UploadButton>
              <span className="tiny muted">Gambar latar dipotong otomatis ke 3:4 (1080 × 1440).</span>
              <span className="small" style={{ fontWeight: 600 }}>Redupkan latar: {scene.dim_percent}%</span>
              <div className="row gap-4">{[0, 20, 40, 60].map((n) => <button key={n} type="button" style={chipStyle(scene.dim_percent === n)} onClick={() => updateScene({ dim_percent: n })}>{n}%</button>)}</div>
              <p className="tiny muted" style={{ margin: 0 }}>Latar berlaku untuk adegan ini. Pembaca bisa mematikan latar untuk hemat kuota.</p>
            </div>
          )}

          {tab === 'stiker' && (
            <div className="stack gap-12">
              <div className="row wrap gap-4">
                {sets.map((s, i) => <button key={s.id || 'mine'} type="button" style={{ ...chipStyle(setIdx === i), flex: 'none', padding: '0 10px' }} onClick={() => setSetIdx(i)}>{s.name}</button>)}
              </div>
              {curSet && (
                <div className="sticker-grid">
                  {curSet.stickers.map((s) => (
                    <button key={s.id} type="button" className="checker" title={s.name} disabled={!s.url} onClick={() => addElement({ type: 'stiker', sticker: s, style: { width: 180 } })}
                      style={{ aspectRatio: '1', borderRadius: 12, border: '1.5px solid #F3D9E1', cursor: 'pointer', padding: 4, position: 'relative' }}>
                      {s.url ? <img src={s.url} alt={s.name} style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <span className="tiny">{s.media_status === 'gagal' ? 'Gagal' : '…'}</span>}
                      {!curSet.official && s.review_status !== 'disetujui' && <span style={{ position: 'absolute', bottom: 2, left: 2, right: 2, fontSize: 9, background: s.review_status === 'ditolak' ? '#FFE4EC' : '#FEF3C7', borderRadius: 4 }}>{s.review_status}</span>}
                    </button>
                  ))}
                  {!curSet.stickers.length && <span className="small muted" style={{ gridColumn: '1 / -1' }}>Belum ada stiker di set ini.</span>}
                </div>
              )}
              {curSet && !curSet.official && (
                <div className="stack gap-8" style={{ border: '2px dashed #F9A8C4', borderRadius: 12, padding: 12, background: '#FFF7F9' }}>
                  <UploadButton kind="stiker" accept="image/png,image/webp" className="btn btn-outline-red" onError={setErr}
                    onDone={async (m) => { try { await api('/api/stickers/mine', { method: 'POST', body: { media_id: m.id, name: 'Stikerku' } }); await loadSets(); toast('Stiker ditambahkan'); } catch (e) { setErr(e.message); } }}>
                    + Unggah stiker sendiri
                  </UploadButton>
                  <span className="tiny" style={{ color: '#881337', lineHeight: 1.5 }}>Wajib PNG/WebP berlatar transparan. Stikermu langsung bisa kamu pakai; admin meninjau sebelum stiker dipakai pengguna lain.</span>
                </div>
              )}
            </div>
          )}
        </aside>
      </div>
      {toastNode}
    </div>
  );
}
