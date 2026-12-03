import './globals.css';
import { AuthProvider } from '@/lib/auth';

export const metadata = {
  title: 'dometheater48 · cerita fandom JKT48',
  description: 'Tulis dan baca cerita fandom bergaya webtoon dengan latar, stiker, suara, dan video.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="id">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Lora:ital,wght@0,400;0,600;1,400&family=Caveat:wght@600&family=Lobster+Two:ital,wght@1,700&display=swap"
        />
        <link rel="icon" href="/favicon.svg" type="image/svg+xml" />
      </head>
      <body>
        <AuthProvider>{children}</AuthProvider>
      </body>
    </html>
  );
}
