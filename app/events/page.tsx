'use client'

import { useState } from 'react'
import { PageFrame, Eyebrow, EventCard, JoinBand, SectionHeading } from '@/components/site-shell'
import { eventData } from '@/lib/qtc-data'

export default function EventsPage() {
  const [filter, setFilter] = useState('All')
  const filters = ['All', 'Workshop', 'Talk', 'Hackathon', 'Meetup']
  const events = filter === 'All' ? eventData : eventData.filter((event) => event.category === filter)
  return <PageFrame><main className="archive-page container"><div className="archive-intro"><Eyebrow>QTC / The archive</Eyebrow><h1>Signals from<br /><em>the past.</em></h1><p>A record of the questions we&apos;ve explored, the circuits we&apos;ve built, and the people we&apos;ve met along the way.</p></div><div className="filter-row" aria-label="Filter events">{filters.map((item) => <button key={item} className={filter === item ? 'filter active' : 'filter'} onClick={() => setFilter(item)}>{item}</button>)}</div><div className="archive-grid">{events.map((event) => <EventCard key={event.title} event={event} featured={event.title === 'Quantum Circuits, From Zero'} />)}</div><div className="archive-footer"><span>Showing {events.length} of {eventData.length} events</span><span>2025 — 2026</span></div></main><JoinBand /></PageFrame>
}
