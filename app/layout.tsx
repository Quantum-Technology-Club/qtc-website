import type { Metadata, Viewport } from 'next'
import '@fontsource/inter-tight/latin-300.css'
import '@fontsource/inter-tight/latin-400.css'
import '@fontsource/inter-tight/latin-500.css'
import '@fontsource/inter-tight/latin-600.css'
import '@fontsource/inter-tight/latin-700.css'
import '@fontsource/inter/latin-400.css'
import '@fontsource/inter/latin-500.css'
import '@fontsource/inter/latin-600.css'
import '@fontsource/ibm-plex-mono/latin-400.css'
import '@fontsource/ibm-plex-mono/latin-500.css'
import './globals.css'

export const metadata: Metadata = {
  title: 'Quantum Technology Club · QTC Algeria',
  description:
    'Quantum Technology Club (QTC) is one centralized, independent organization advancing quantum computing in Algeria, across Africa, and globally through local campus poles at USTHB, ESI Alger, and Constantine 2.',
  keywords: [
    'Quantum Technology Club',
    'QTC',
    'USTHB',
    'quantum computing',
    'quantum study groups',
    'quantum publications',
    'Algiers',
    'Algeria',
    'Qiskit',
    'quantum research',
  ],
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/favicon-96x96.png', sizes: '96x96', type: 'image/png' },
      { url: '/favicon.ico', sizes: 'any' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
    other: [{ rel: 'manifest', url: '/site.webmanifest' }],
  },
  openGraph: {
    title: 'Quantum Technology Club · QTC Algeria',
    description:
      'One centralized quantum technology organization advancing quantum computing across Algeria, Africa, and globally.',
    type: 'website',
    url: 'https://quantum-tech-club.tech/',
    siteName: 'Quantum Technology Club',
  },
  other: {
    'p:domain_verify': 'cb552e82091e420209d534d69daaa58d',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#050608' },
  ],
}

const themeBootScript = `
(function(){
  try {
    var stored = localStorage.getItem('qtc-theme');
    var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
    var isDark = stored ? stored === 'dark' : prefersDark;
    document.documentElement.classList.toggle('dark', isDark);
  } catch (e) {}
})();
`

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript }} />
        <script
          async
          src="https://www.googletagmanager.com/gtm.js?id=GTM-T6WRFMBF"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer = window.dataLayer || [];
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());`,
          }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: 'Quantum Technology Club',
              alternateName: 'QTC',
              url: 'https://quantum-tech-club.tech/',
              email: 'contact@quantum-tech-club.tech',
              description:
                'Centralized, independent quantum technology organization in Algeria with campus poles at USTHB, ESI Alger, and Constantine 2.',
              sameAs: [
                'https://www.linkedin.com/company/quantum-technology-club-qtc/',
                'https://www.youtube.com/@QuantumTechnologyClub',
                'https://x.com/quantum__club',
                'https://www.tiktok.com/@quantumtechnology39',
                'https://www.threads.com/@quantum.technology.club?hl=en',
                'https://www.facebook.com/profile.php?id=61594105613209',
                'https://www.instagram.com/quantum.technology.club/',
                'https://www.twitch.tv/quantumtechnologyclub',
                'https://kick.com/quantumtechnologyclub',
                'https://discord.com/invite/J8fcXUKc53',
              ],
            }),
          }}
        />
      </head>
      <body className="min-h-screen bg-canvas font-sans text-ink antialiased selection:bg-gold selection:text-obsidian">
        {children}
      </body>
    </html>
  )
}
