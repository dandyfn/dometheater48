import Link from 'next/link';

export default function NotFound() {
  return (
    <main style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 12, background: '#FDECEF' }}>
      <span className="logo" style={{ fontSize: 34 }}>dometheater48</span>
      <h1 style={{ margin: 0 }}>Halaman tidak ditemukan</h1>
      <Link href="/" className="btn btn-primary">Kembali ke beranda</Link>
    </main>
  );
}
