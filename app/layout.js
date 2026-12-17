import './globals.css';

export const metadata = {
  title: 'Kirana Bill',
  description: 'Bolkar bill banao: kirana dukaan ke liye voice billing'
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#14613a'
};

export default function RootLayout({ children }) {
  return (
    <html lang="hi">
      <body>{children}</body>
    </html>
  );
}
