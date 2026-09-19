import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowUpRight, MoveDown } from 'lucide-react'

import {
  PageFrame,
  QuantumLines,
  Eyebrow,
  LogoImage,
  SectionHeading,
  Stats,
  EventCard,
  FounderCard,
  JoinBand,
  ArrowLink,
  SocialGrid,
} from '@/components/site-shell'
import { site, founders, upcomingEvents } from '@/lib/data'

export const metadata: Metadata = {
  title: 'Quantum Technology Club · QTC at USTHB',
  description:
    'QTC is a student-led quantum technology community at USTHB, Algiers. Learn, build, research, and connect around quantum computing and emerging quantum technologies.',
}

export default function HomePage() {
  return (
    <PageFrame>
      {/* ── Hero ──────────────────────────────────────────── */}
      <section className="hero container">
        <QuantumLines />

        <div className="hero-copy">
          <Eyebrow>USTHB · Algiers · Quantum Technology</Eyebrow>

          <h1>
            Exploring
            <br />
            <span>the quantum frontier.</span>
          </h1>

          <p className="hero-lede">
            QTC is a student-led quantum technology community at USTHB, Algiers.
            We learn, experiment, research, and build together around the
            technologies shaping the next generation of computing.
          </p>

          <div className="hero-actions">
            <Link className="button button-gold" href="/events">
              Explore QTC <ArrowUpRight aria-hidden="true" />
            </Link>
            <a
              className="text-link"
              href={site.discord}
              target="_blank"
              rel="noreferrer"
            >
              Join the community <ArrowUpRight aria-hidden="true" />
            </a>
          </div>
        </div>

        <div className="hero-visual">
          <span className="orbit-label">QTC / 01</span>
          <div className="hero-crosshair-h" aria-hidden="true" />
          <LogoImage />
          <div className="hero-caption">
            <span>Quantum Technology Club</span>
            <span>University of Science &amp; Technology Houari Boumediene</span>
          </div>
        </div>

        <div className="scroll-cue">
          <MoveDown />
          <span>Scroll to explore</span>
        </div>
      </section>

      {/* ── Current Event Banner ──────────────────────────── */}
      <section className="event-banner container">
        <Eyebrow>NEXT EVENT</Eyebrow>
        <div>
          <h3>Qiskit Fall Fest 2026</h3>
          <span>29 OCT — 02 NOV · USTHB</span>
        </div>
        <ArrowLink href={upcomingEvents[0].url} external>
          Explore event
        </ArrowLink>
      </section>

      {/* ── Intro ─────────────────────────────────────────── */}
      <section className="intro-section container">
        <Stats />

        <div className="intro-copy">
          <Eyebrow>Why quantum?</Eyebrow>
          <p>
            The next generation of computing is already being explored. Quantum
            technology sits at the intersection of computer science, physics,
            mathematics, engineering, and cybersecurity. QTC exists to make that
            intersection accessible to students while creating a space for
            serious experimentation, research, and collaboration.
          </p>
        </div>
      </section>

      {/* ── Our Orbit ─────────────────────────────────────── */}
      <section className="explore-section container">
        <SectionHeading
          eyebrow="Our orbit"
          title="Learn. Build. Research. Connect."
          copy="QTC brings quantum technologies closer to students through practical learning, technical experimentation, research-oriented activities, and community collaboration."
        />

        <div className="explore-grid">
          <div className="explore-card large">
            <span className="card-index">01</span>
            <h3>Learn</h3>
            <p>
              Build the foundations: qubits, quantum circuits, algorithms, error
              correction, quantum information, and the tools used to work with
              real quantum systems.
            </p>
            <span className="card-glyph">|ψ⟩</span>
          </div>

          <div className="explore-card">
            <span className="card-index">02</span>
            <h3>Build</h3>
            <p>
              Turn concepts into code, simulations, experiments, open-source
              projects, and practical prototypes.
            </p>
            <span className="card-arrow">↗</span>
          </div>

          <div className="explore-card dark">
            <span className="card-index">03</span>
            <h3>Research</h3>
            <p>
              Explore current quantum research and create pathways for students
              to engage with academic work, emerging technologies, and
              international communities.
            </p>
            <span className="card-arrow">↗</span>
          </div>

          <div className="explore-card">
            <span className="card-index">04</span>
            <h3>Connect</h3>
            <p>
              Meet students, researchers, engineers, companies, and quantum
              communities working across Algeria and beyond.
            </p>
            <span className="card-arrow">↗</span>
          </div>
        </div>
      </section>

      {/* ── Upcoming Event ────────────────────────────────── */}
      <section className="events-preview container">
        <SectionHeading
          eyebrow="Upcoming · QTC / USTHB"
          title="Qiskit Fall Fest 2026"
        />

        <div className="event-list">
          <EventCard event={upcomingEvents[0]} featured />
        </div>

        <div className="center-link">
          <ArrowLink href={upcomingEvents[0].url} external>
            Explore Qiskit Fall Fest
          </ArrowLink>
        </div>
      </section>

      {/* ── Founders Preview ──────────────────────────────── */}
      <section className="founders-preview container">
        <SectionHeading
          eyebrow="QTC / Founders"
          title={
            <>
              Built by people
              <br />
              <em>exploring what comes next.</em>
            </>
          }
        />

        <div className="founders-grid">
          {founders.map((founder) => (
            <FounderCard key={founder.name} founder={founder} />
          ))}
        </div>

        <div className="center-link">
          <ArrowLink href="/team">Meet the team</ArrowLink>
        </div>
      </section>

      {/* ── Join Band ─────────────────────────────────────── */}
      <JoinBand />
    </PageFrame>
  )
}
