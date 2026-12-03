import { Logo } from './ui';

export default function SimpleCard({ title, children }) {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 24, background: '#FDECEF' }}>
      <div className="panel stack gap-16" style={{ width: '100%', maxWidth: 420 }}>
        <Logo href="/" />
        <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800 }}>{title}</h1>
        {children}
      </div>
    </div>
  );
}
