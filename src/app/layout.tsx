import type { Metadata } from 'next';
import Script from 'next/script';
import {
  Archivo,
  Caveat,
  Fredoka,
  Inter,
  JetBrains_Mono,
  Lilita_One,
  Manrope,
  Plus_Jakarta_Sans,
  Poppins,
  Space_Grotesk,
} from 'next/font/google';
import './globals.css';
import { AuthModal } from '@/components/auth/auth-modal';

const inter = Inter({
  subsets: ['latin'],
  weight: ['400', '500'],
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

const lilitaOne = Lilita_One({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-lilita',
  display: 'swap',
});

const fredoka = Fredoka({
  subsets: ['latin'],
  weight: ['600', '700'],
  variable: '--font-fredoka',
  display: 'swap',
});

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: '500',
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const spaceGrotesk = Space_Grotesk({
  subsets: ['latin'],
  weight: '700',
  variable: '--font-space-grotesk',
  display: 'swap',
});

const poppins = Poppins({
  subsets: ['latin'],
  weight: '600',
  variable: '--font-poppins',
  display: 'swap',
});

const caveat = Caveat({
  subsets: ['latin'],
  weight: '700',
  variable: '--font-caveat',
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
      className={`${inter.variable} ${archivo.variable} ${manrope.variable} ${jetbrains.variable} ${lilitaOne.variable} ${fredoka.variable} ${plusJakartaSans.variable} ${spaceGrotesk.variable} ${poppins.variable} ${caveat.variable}`}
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
