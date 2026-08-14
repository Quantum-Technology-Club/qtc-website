import Link from 'next/link'
import { ArrowUpRight, MoveDown } from 'lucide-react'
import { ArrowLink, EventCard, Eyebrow, JoinBand, LogoImage, PageFrame, QuantumLines, SectionHeading, Stats, USTHBImage } from '@/components/site-shell'
import { eventData } from '@/lib/qtc-data'

export default function HomePage() {
  return <PageFrame>
    <main>
      <section className="hero container">
        <QuantumLines />
        <div className="hero-copy"><Eyebrow>USTHB · Algiers · Est. 2024</Eyebrow><h1>Computing<br /><span>the impossible.</span></h1><p className="hero-lede">QTC is a student-led community making quantum technology feel a little less mysterious—and a lot more human.</p><div className="hero-actions"><Link className="button button-gold" href="/events">Explore our work <ArrowUpRight aria-hidden="true" /></Link><Link className="text-link" href="/team">Meet the people <ArrowUpRight aria-hidden="true" /></Link></div></div>
        <div className="hero-visual"><div className="orbit-label">QTC / 01</div><LogoImage /><div className="hero-caption"><span>Quantum Technology Club</span><span>University of Science & Technology Houari Boumediene</span></div></div>
        <div className="scroll-cue"><MoveDown aria-hidden="true" /> Scroll to explore</div>
      </section>
      <section className="intro-section container"><Stats /><div className="intro-copy"><Eyebrow>Why quantum?</Eyebrow><p>Because the next leap in computing won&apos;t happen in a vacuum. We learn out loud, build together, and make space for every kind of curious mind.</p></div></section>
      <section className="explore-section container"><SectionHeading eyebrow="Our orbit" title={<>Where ideas<br /><em>get entangled.</em></>} copy="We sit at the intersection of physics, computer science, and the courage to ask questions that don&apos;t have easy answers." /><div className="explore-grid"><div className="explore-card large"><span className="card-index">01</span><div><h3>Learn the language</h3><p>From qubits to quantum error correction, we turn intimidating concepts into shared vocabulary.</p></div><div className="card-glyph">|ψ⟩</div></div><div className="explore-card"><span className="card-index">02</span><h3>Build the future</h3><p>Hands-on workshops, open-source projects, and experiments that make theory tangible.</p><span className="card-arrow">↗</span></div><div className="explore-card dark"><span className="card-index">03</span><h3>Find your people</h3><p>A welcoming, interdisciplinary community for students at every stage.</p><span className="card-arrow">↗</span></div></div></section>
      <section className="events-preview container"><SectionHeading eyebrow="From the archive" title="Recent signals" /><div className="event-list"><EventCard event={eventData[0]} featured /><EventCard event={eventData[1]} /></div><div className="center-link"><ArrowLink href="/events">View all past events</ArrowLink></div></section>
      <JoinBand />
    </main>
  </PageFrame>
}
