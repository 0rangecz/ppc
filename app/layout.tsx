import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Excel → doplnění parametrů z popisku',
  description: 'Lokalní nástroj pro enrich produktových dat'
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="cs">
      <body>{children}</body>
    </html>
  );
}
