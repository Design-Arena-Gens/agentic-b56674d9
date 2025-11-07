import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Polygon Bridge Union',
  description: 'Merge disjoint polygons via shortest bridges (MST) and union.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <main className="container">
          <header className="header">
            <h1>Polygon Bridge Union</h1>
            <p>Merge disjoint polygons by shortest-distance bridges</p>
          </header>
          {children}
          <footer className="footer">
            <span>Built with Next.js + Turf.js</span>
          </footer>
        </main>
      </body>
    </html>
  );
}
