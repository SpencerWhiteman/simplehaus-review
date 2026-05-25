import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Simplehaus Review',
  description: 'Video review and approval for Simplehaus clients',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
