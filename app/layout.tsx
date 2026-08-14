import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import './globals.css'

export const metadata: Metadata = {
  title: 'QTC — Quantum Technology Club · USTHB',
  description: 'QTC is a student-led quantum technology community at USTHB, Algiers.',
  generator: 'QTC USTHB',
  icons: { icon: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/QTC-ICON-9CrFsFEFbKlt9u6zP0UFYufgxWhnmZ.png' },
}

export const viewport: Viewport = { colorScheme: 'dark', themeColor: '#08090b' }

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en" className="bg-background"><body className="antialiased">{children}{process.env.NODE_ENV === 'production' && <Analytics />}</body></html>
}
