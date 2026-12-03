'use client';
import { useRef, useState } from 'react';
import { uploadMedia } from '@/lib/api';

const LABEL = { diunggah: 'Mengunggah…', diproses: 'Memproses…', siap: 'Selesai' };

// Tombol pilih file -> unggah -> tunggu diproses -> onDone(media)
export default function UploadButton({ kind, accept = 'image/*', onDone, onError, children = 'Pilih file', className = 'btn', style, disabled }) {
  const input = useRef(null);
  const [status, setStatus] = useState(null);
  const pick = async (e) => {
    const file = e.target.files && e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const m = await uploadMedia(file, kind, setStatus);
      setStatus(null);
      onDone && onDone(m);
    } catch (err) {
      setStatus(null);
      if (onError) onError(err.message); else window.alert(err.message);
    }
  };
  return (
    <>
      <input ref={input} type="file" accept={accept} onChange={pick} hidden />
      <button type="button" className={className} style={style} disabled={disabled || !!status} onClick={() => input.current && input.current.click()}>
        {status ? LABEL[status] || 'Memproses…' : children}
      </button>
    </>
  );
}
