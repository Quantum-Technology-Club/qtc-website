import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'Quantum Technology Club · QTC at USTHB',
  description:
    'Quantum Technology Club (QTC) is a student-led quantum technology community at USTHB in Algiers, exploring quantum computing, research, experimentation, education, and collaboration.',
  keywords: [
    'Quantum Technology Club', 'QTC', 'USTHB', 'quantum computing',
    'quantum technology', 'Algiers', 'Algeria', 'Qiskit',
    'quantum research', 'quantum education',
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
    title: 'Quantum Technology Club · QTC at USTHB',
    description: 'A student-led quantum technology community at USTHB, Algiers.',
    type: 'website',
    url: 'https://quantum-tech-club.tech/',
    siteName: 'Quantum Technology Club',
  },
  other: {
    'p:domain_verify': 'cb552e82091e420209d534d69daaa58d',
  },
}

export const viewport: Viewport = { colorScheme: 'dark', themeColor: '#08090b' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="bg-background">
      <head>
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
              description: 'Student-led quantum technology community at USTHB, Algiers.',
              sameAs: [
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
      <body className="antialiased">
        {children}
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
