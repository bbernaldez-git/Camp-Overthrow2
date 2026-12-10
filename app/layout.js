import './globals.css';

export const metadata = {
  title: 'Camp Overthrow | Muay Thai, Jiu-jitsu & Kali in Francisco Homes, SJDM',
  description: 'Book Muay Thai, Jiu-jitsu and Kali training at Camp Overthrow, Francisco Homes, San Jose del Monte, Bulacan.',
};
export const viewport = { width: 'device-width', initialScale: 1, themeColor: '#000000' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:ital,wght@1,700;1,800;1,900&family=Barlow:wght@400;500;600&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
