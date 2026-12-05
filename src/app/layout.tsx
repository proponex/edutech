import type { Metadata } from 'next';
import Script from 'next/script';
import { Archivo, Inter, Manrope, JetBrains_Mono } from 'next/font/google';
import './globals.css';
import { AuthModal } from '@/components/auth/auth-modal';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const archivo = Archivo({
  subsets: ['latin'],
  weight: 'variable',
  axes: ['wdth'],
  variable: '--font-archivo',
  display: 'swap',
});

const manrope = Manrope({
  subsets: ['latin'],
  variable: '--font-manrope',
  display: 'swap',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Prepnx — Learn, Practice, Achieve',
  description: 'Empowering students, parents, and teachers with world-class education tools and resources.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${inter.variable} ${archivo.variable} ${manrope.variable} ${jetbrains.variable}`}
    >
      <head>
        <Script
          id="edutech-theme-initializer"
          strategy="beforeInteractive"
          dangerouslySetInnerHTML={{
            __html: `(function(){try{localStorage.removeItem('edutech-theme');document.documentElement.classList.remove('dark');}catch(e){}})();`,
          }}
        />
      </head>
      <body className="antialiased min-h-screen bg-[var(--background)] text-[var(--foreground)] selection:bg-primary-200 selection:text-primary-950">
        {children}
        <AuthModal />
      </body>
    </html>
  );
}
