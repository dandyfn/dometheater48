'use client';
// Menampilkan satu adegan: latar + elemen yang posisinya dalam persen.
// Ukuran desain adegan 720 x 960. Ukuran px diubah ke satuan cqw (1cqw = 1% lebar adegan),
// sehingga di HP seluruh adegan mengecil sama rata dan posisi elemen tidak bergeser.

export const FONTS = {
  sans: 'var(--sans)',
  serif: 'var(--serif)',
  tulisan: 'var(--hand)',
};

const px = (n) => `${(Number(n) / 7.2).toFixed(3)}cqw`;

export function backgroundStyle(scene, bgOn = true) {
  if (!bgOn) return { background: 'var(--paper)' };
  const bg = scene.background;
  if (scene.background_type === 'bawaan' && bg) {
    if (bg.url) return { backgroundImage: `url(${bg.url})`, backgroundSize: 'cover', backgroundPosition: 'center' };
    return { background: bg.css || 'var(--paper)' };
  }
  if (scene.background_type === 'unggahan' && bg && bg.url) {
    return { backgroundImage: `url(${bg.url})`, backgroundSize: 'cover', backgroundPosition: 'center' };
  }
  return { background: 'var(--paper)' };
}

export function ElementContent({ el, mode }) {
  const st = el.style || {};
  if (el.type === 'teks') {
    const box = st.box || 'putih';
    const color = st.color || (box === 'tanpa' ? '#FFFFFF' : '#2A1F28');
    return (
      <div className={`el-text el-text-${box}`} style={{
        fontFamily: FONTS[st.font || (box === 'putih' ? 'serif' : 'sans')], fontSize: px(st.size || 20), color,
        width: box === 'tanpa' ? 'max-content' : px(st.width || 420), maxWidth: px(680),
        fontWeight: st.bold || box === 'gelembung' ? 700 : 400, fontStyle: st.italic ? 'italic' : 'normal',
        textAlign: st.align || 'left',
      }}>{el.text || (mode === 'edit' ? 'Ketik teks…' : '')}</div>
    );
  }
  if (el.type === 'stiker') {
    const url = el.sticker && el.sticker.url;
    return url ? <img src={url} alt={el.sticker.name || 'stiker'} draggable={false} style={{ width: px(st.width || 180), display: 'block' }} />
      : <div style={{ width: px(160), height: px(160), border: '2px dashed #F9A8C4', borderRadius: '50%' }} />;
  }
  const url = el.media && el.media.url;
  if (el.type === 'gambar') {
    return url ? <img src={url} alt="" draggable={false} style={{ width: px(st.width || 360), display: 'block', borderRadius: px(12) }} />
      : <div style={{ width: px(300), height: px(200), background: '#4B2A3A', color: '#F9A8C4', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: px(16) }}>Gambar diproses…</div>;
  }
  if (el.type === 'suara') {
    if (mode === 'edit') {
      return <div style={{ width: px(st.width || 380), padding: px(14), background: '#2A1F28', color: '#F3E8EE', borderRadius: px(16), fontSize: px(16), fontFamily: 'var(--sans)' }}>♪ Suara {url ? '' : '(diproses…)'}</div>;
    }
    return url ? <audio controls src={url} style={{ width: px(st.width || 380), display: 'block' }} /> : null;
  }
  if (el.type === 'video') {
    if (!url) return <div style={{ width: px(400), height: px(225), background: '#000', color: '#9C8592', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: px(16) }}>Video diproses…</div>;
    return mode === 'edit'
      ? <video src={url} muted playsInline style={{ width: px(st.width || 440), display: 'block', borderRadius: px(12), pointerEvents: 'none' }} />
      : <video src={url} controls playsInline style={{ width: px(st.width || 440), display: 'block', borderRadius: px(12) }} />;
  }
  return null;
}

export function elementTransform(el) {
  const s = (el.scale || 100) / 100;
  return `translate(-50%, -50%) rotate(${el.rotation || 0}deg) scale(${(el.flip_x ? -1 : 1) * s}, ${(el.flip_y ? -1 : 1) * s})`;
}

export default function SceneView({ scene, bgOn = true, mode = 'read', selectedKey, onElementPointerDown, stageRef, onStagePointerMove, onStagePointerUp, onStageClick, style }) {
  const dim = bgOn && scene.background_type !== 'polos' ? (scene.dim_percent || 0) / 100 : 0;
  return (
    <div className="stage" ref={stageRef} style={{ ...backgroundStyle(scene, bgOn), ...style }}
      onPointerMove={onStagePointerMove} onPointerUp={onStagePointerUp} onPointerLeave={onStagePointerUp}
      onPointerDown={(e) => { if (e.target === e.currentTarget && onStageClick) onStageClick(); }}>
      {dim > 0 && <div className="dim" style={{ background: `rgba(0,0,0,${dim})` }} />}
      {scene.elements.map((el, i) => {
        const key = el.key || el.id || i;
        return (
          <div key={key} className={`el ${mode === 'edit' ? 'editable' : ''} ${selectedKey === key ? 'selected' : ''}`}
            style={{ left: `${el.x}%`, top: `${el.y}%`, transform: elementTransform(el), opacity: el.type === 'teks' ? (el.opacity || 100) / 100 : 1, zIndex: i + 1 }}
            onPointerDown={onElementPointerDown ? (e) => onElementPointerDown(e, key) : undefined}>
            <ElementContent el={el} mode={mode} />
          </div>
        );
      })}
    </div>
  );
}
