'use client'

import { useEffect, useState } from 'react'
import { Maximize2, X } from 'lucide-react'

const posts = [
  {
    id: '01',
    kicker: 'Ready to make a quantum leap?',
    title: 'Are you ready?',
    year: '',
    footer: 'QISKIT FALL FEST 2026',
    asset: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Blur%20Glass%20Shape%20%287%29.png-WKkL2QirIlz0qOZrIYEr0gtLF1nLQl.jpeg',
    tone: 'soft',
  },
  {
    id: '02',
    kicker: 'A new kind of thinking',
    title: 'Break the limit',
    year: '',
    footer: 'QISKIT FALL FEST 2026',
    asset: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Blur%20Glass%20Shape%20%282%29.png-U5ioms7n3KDl2ffO2oJainXPHWFc7K.jpeg',
    tone: 'electric',
  },
  {
    id: '03',
    kicker: 'International speakers coming soon',
    title: 'Global minds. Quantum ideas.',
    year: '',
    footer: 'QISKIT FALL FEST 2026  •  USTHB',
    asset: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Blur%20Glass%20Shape%20%285%29.png-6tuxnWdlUcnPUxaYFDSeLekD6c860t.jpeg',
    tone: 'pink',
  },
  {
    id: '04',
    kicker: 'The next quantum frontier',
    title: 'Qiskit Fall Fest',
    year: '2026',
    footer: 'USTHB  •  ALGIERS',
    asset: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Blur%20Glass%20Shape%20%288%29.png-YTOxegEzZoWd1caSbIacUh3kRjOFaC.jpeg',
    tone: 'violet',
  },
  {
    id: '05',
    kicker: '29 OCT — 2 NOV 2026',
    title: 'USTHB • ALGIERS',
    year: '5 DAYS OF QUANTUM DISCOVERY',
    footer: 'QISKIT FALL FEST 2026',
    asset: 'https://hebbkx1anhila5yf.public.blob.vercel-storage.com/Blur%20Glass%20Shape%20%281%29.png-0nXbaaSSpOq4n5RqyCtA9U8srwyn6A.jpeg',
    tone: 'blue',
  },
] as const

const MOBILE_BREAKPOINT = '(max-width: 760px)'
const SLIDE_INTERVAL = 10_000
type Post = (typeof posts)[number]

function PostArtwork({ post }: { post: Post }) {
  return (
    <div className='qff-post-art'>
      <div className='qff-glass-field' aria-hidden='true'>
        <img className='qff-glass-layer qff-glass-layer-a' src={post.asset} alt='' />
        <img className='qff-glass-layer qff-glass-layer-b' src={post.asset} alt='' />
        <img className='qff-glass-layer qff-glass-layer-c' src={post.asset} alt='' />
      </div>
      <div className='qff-light-grid' aria-hidden='true' />
      <div className='qff-art-overlay' aria-hidden='true' />
      <div className='qff-post-copy'>
        <p>{post.kicker}</p>
        <h3>{post.title}</h3>
        {post.year && <strong>{post.year}</strong>}
      </div>
      <span className='qff-post-footer'>{post.footer}</span>
    </div>
  )
}

export function QiskitFallFestCarousel() {
  const [active, setActive] = useState(0)
  const [paused, setPaused] = useState(false)
  const [fullscreenPost, setFullscreenPost] = useState<Post | null>(null)

  useEffect(() => {
    const mobile = window.matchMedia(MOBILE_BREAKPOINT)
    let timer: number | undefined

    const updateTimer = () => {
      window.clearInterval(timer)
      if (mobile.matches && !paused) {
        timer = window.setInterval(() => setActive((current) => (current + 1) % posts.length), SLIDE_INTERVAL)
      }
    }

    updateTimer()
    mobile.addEventListener('change', updateTimer)
    return () => {
      window.clearInterval(timer)
      mobile.removeEventListener('change', updateTimer)
    }
  }, [paused])

  useEffect(() => {
    if (!fullscreenPost) return

    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setFullscreenPost(null)
    }

    document.addEventListener('keydown', closeOnEscape)
    return () => document.removeEventListener('keydown', closeOnEscape)
  }, [fullscreenPost])

  const show = (index: number) => setActive((index + posts.length) % posts.length)

  return (
    <section className='qff-carousel' aria-label='Qiskit Fall Fest campaign posts'>
      <div className='qff-carousel-stage' onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        {posts.map((post, index) => (
          <article
            key={post.id}
            className={`qff-slide qff-post-card ${post.tone} ${post.id === '05' ? 'qff-final-event-card' : ''}`}
            aria-hidden={active !== index}
            data-active={active === index}
          >
            <PostArtwork post={post} />
          </article>
        ))}
        <button
          className='qff-fullscreen-button'
          type='button'
          onClick={() => setFullscreenPost(posts[active])}
          aria-label={`Open ${posts[active].title} full screen`}
        >
          <Maximize2 aria-hidden='true' />
        </button>
      </div>

      <div className='qff-carousel-controls'>
        <button type='button' onClick={() => show(active - 1)} aria-label='Show previous post'>
          <span aria-hidden='true'>←</span>
        </button>
        <div className='qff-carousel-dots' aria-label='Choose a Qiskit Fall Fest post'>
          {posts.map((post, index) => (
            <button
              key={post.id}
              type='button'
              onClick={() => show(index)}
              aria-label={`Show post ${post.id}: ${post.title}`}
              aria-current={active === index ? 'true' : undefined}
            />
          ))}
        </div>
        <button type='button' onClick={() => show(active + 1)} aria-label='Show next post'>
          <span aria-hidden='true'>→</span>
        </button>
      </div>

      {fullscreenPost && (
        <div className='qff-fullscreen-viewer' role='dialog' aria-modal='true' aria-label={`${fullscreenPost.title} full screen`} onClick={() => setFullscreenPost(null)}>
          <button className='qff-viewer-close' type='button' aria-label='Close full screen view' onClick={() => setFullscreenPost(null)}>
            <X aria-hidden='true' />
          </button>
          <article className={`qff-viewer-art qff-post-card ${fullscreenPost.tone} ${fullscreenPost.id === '05' ? 'qff-final-event-card' : ''}`} onClick={(event) => event.stopPropagation()}>
            <PostArtwork post={fullscreenPost} />
          </article>
        </div>
      )}
    </section>
  )
}
