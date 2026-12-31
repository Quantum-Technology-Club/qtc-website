import 'node:process'
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { and, eq } from 'drizzle-orm'

// Load .env manually when invoked via tsx CLI so DATABASE_URL is available
const envPath = path.resolve(process.cwd(), '.env')
if (fs.existsSync(envPath)) {
  const raw = fs.readFileSync(envPath, 'utf8')
  for (const line of raw.split('\n')) {
    const trimmed = line.trim()
    if (!trimmed || trimmed.startsWith('#')) continue
    const idx = trimmed.indexOf('=')
    if (idx === -1) continue
    const key = trimmed.slice(0, idx).trim()
    const val = trimmed.slice(idx + 1).trim()
    if (!process.env[key]) process.env[key] = val
  }
}

import { db, pool } from './index'
import {
  campusPoles,
  clubEvents,
  studyGroups,
  studyGroupMembers,
  studyGroupOutputs,
  studyGroupEvents,
} from './schema'

type SeedGroup = {
  slug: string
  code: string
  title: string
  tagline: string
  description: string
  goal: string
  topic: string
  skillLevel: 'beginner' | 'intermediate' | 'advanced' | 'research'
  status: 'open' | 'closed' | 'finished'
  timeCommitment: string
  cohort: string
  maxMembers: number
  classroomUrl: string
  meetUrl: string
  discordUrl: string
  members: Array<{
    displayName: string
    email: string
    discordHandle: string
    role: 'lead' | 'member'
    status: 'approved'
    background: string
  }>
  outputs: Array<{
    title: string
    type: 'publication' | 'preprint' | 'slides' | 'notes' | 'repository' | 'achievement'
    summary: string
    authors: string
    url: string
    venue: string
    publishedAt: string
    featured?: boolean
  }>
  events: Array<{
    title: string
    description: string
    eventType: 'sync' | 'deadline' | 'workshop' | 'milestone'
    startsAt: string
    endsAt: string
    location: string
  }>
}

const SEED_GROUPS: SeedGroup[] = [
  {
    slug: 'variational-quantum-algorithms',
    code: 'Q1',
    title: 'Variational Quantum Algorithms',
    tagline: 'Benchmarking VQE and QAOA ansatze on noisy simulators and real IBM backends.',
    description:
      'A hands-on collaborative reading and coding track exploring hybrid quantum-classical optimization. Each week we unpack one foundational paper, replicate key experiments in Qiskit, and compare parameter initialization, barren plateau mitigation, and error-mitigated expectation estimates.',
    goal:
      'Publish an open Qiskit benchmark suite comparing hardware-efficient and chemically inspired ansatze across molecular Hamiltonians, accompanied by a student-authored technical preprint.',
    topic: 'Quantum Optimization & Chemistry',
    skillLevel: 'intermediate',
    status: 'open',
    timeCommitment: '4 hrs / week · 10 weeks',
    cohort: 'Winter 2026–27',
    maxMembers: 16,
    classroomUrl: 'https://classroom.google.com/c/qtc-vqa-winter-2026',
    meetUrl: 'https://meet.google.com/qtc-vqa-sync',
    discordUrl: 'https://discord.com/invite/J8fcXUKc53',
    members: [
      {
        displayName: 'El-Houssine Souala',
        email: 'souala.elhoussine@quantum-tech-club.tech',
        discordHandle: 'elhoceyne',
        role: 'lead',
        status: 'approved',
        background: 'Full-Stack Software Engineer · Ph.D. Candidate in Quantum Computing, USTHB',
      },
      {
        displayName: 'Ibrahim Hadji',
        email: 'ibrahim.hadji@quantum-tech-club.tech',
        discordHandle: 'ibrahim_qtc',
        role: 'member',
        status: 'approved',
        background: 'PhD Student in Quantum Computing, USTHB',
      },
      {
        displayName: 'Amina Benali',
        email: 'amina.benali@example.edu',
        discordHandle: 'amina_b',
        role: 'member',
        status: 'approved',
        background: 'M2 Physics · Quantum Information',
      },
    ],
    outputs: [
      {
        title: 'Parameter Shift Rules & Gradient Landscapes in VQE',
        type: 'slides',
        summary:
          'Session 02 seminar deck deriving analytical gradients for Pauli-rotation gates and visualizing barren plateau scaling with circuit depth.',
        authors: 'Souala Elhoussine, QTC VQA Track',
        url: 'https://github.com/quantum-technology-club/vqa-track-slides',
        venue: 'QTC Weekly Seminar · USTHB',
        publishedAt: '2026-12-08T16:00:00Z',
        featured: true,
      },
      {
        title: 'Reading Companion: Peruzzo et al. (2014) & McClean et al. (2018)',
        type: 'notes',
        summary:
          'Annotated study notes connecting the original photonic VQE experiment with modern Qiskit Estimator primitives and variance bounds.',
        authors: 'Amina Benali, Souala Elhoussine',
        url: 'https://github.com/quantum-technology-club/vqa-reading-notes',
        venue: 'QTC Study Archive',
        publishedAt: '2026-12-14T18:00:00Z',
        featured: false,
      },
    ],
    events: [
      {
        title: 'Weekly Sync: Barren Plateaus & Cost Function Locality',
        description:
          'Group discussion on Cerezo et al. (2021) followed by live Qiskit statevector gradient norm plots.',
        eventType: 'sync',
        startsAt: '2026-12-26T17:00:00Z',
        endsAt: '2026-12-26T18:30:00Z',
        location: 'Google Meet · Link in private workspace',
      },
      {
        title: 'Classroom Deadline: H2 & LiH Ansatz Notebook',
        description:
          'Submit your reproducible Jupyter notebook comparing UCCSD and RealAmplitudes convergence under depolarizing noise.',
        eventType: 'deadline',
        startsAt: '2027-01-03T22:59:00Z',
        endsAt: '2027-01-03T23:59:00Z',
        location: 'Google Classroom · Assignment 03',
      },
      {
        title: 'Milestone Review: Draft Benchmark Tables',
        description:
          'Consolidate energy error metrics and shot-budget comparisons for the public technical report.',
        eventType: 'milestone',
        startsAt: '2027-01-16T17:00:00Z',
        endsAt: '2027-01-16T19:00:00Z',
        location: 'Google Meet & USTHB Lab B',
      },
    ],
  },
  {
    slug: 'quantum-error-correction',
    code: 'Q2',
    title: 'Quantum Error Correction',
    tagline: 'From stabilizer formalism and surface codes to Stim decoding benchmarks.',
    description:
      'A research-grade study group focused on fault-tolerant quantum computation. We work rigorously through Gottesman’s stabilizer thesis, surface code syndromes, lattice surgery, and modern LDPC code families, implementing fast Monte Carlo threshold simulations using Stim and PyMatching.',
    goal:
      'Build a reproducible Stim + PyMatching threshold explorer and co-author an expository preprint on decoding correlated errors in small rotated surface codes.',
    topic: 'Fault Tolerance & Stabilizer Codes',
    skillLevel: 'research',
    status: 'open',
    timeCommitment: '5 hrs / week · 12 weeks',
    cohort: 'Winter 2026–27',
    maxMembers: 12,
    classroomUrl: 'https://classroom.google.com/c/qtc-qec-winter-2026',
    meetUrl: 'https://meet.google.com/qtc-qec-sync',
    discordUrl: 'https://discord.com/invite/J8fcXUKc53',
    members: [
      {
        displayName: 'Ibrahim Hadji',
        email: 'ibrahim.hadji@quantum-tech-club.tech',
        discordHandle: 'ibrahim_qtc',
        role: 'lead',
        status: 'approved',
        background: 'PhD Student in Quantum Computing, USTHB',
      },
      {
        displayName: 'Yacine Khelifi',
        email: 'yacine.khelifi@example.edu',
        discordHandle: 'ykhelifi',
        role: 'member',
        status: 'approved',
        background: 'M2 Computer Science · Theory & Algorithms',
      },
    ],
    outputs: [
      {
        title: 'Threshold Scaling of Rotated Surface Codes Under Circuit-Level Noise',
        type: 'preprint',
        summary:
          'Working draft presenting MWPM logical error rate curves across code distances d = 3, 5, 7 with correlated two-qubit depolarizing channels.',
        authors: 'Ibrahim Hadji, Yacine Khelifi',
        url: 'https://arxiv.org/abs/2601.00000',
        venue: 'QTC Preprint Draft · arXiv Target',
        publishedAt: '2026-12-10T12:00:00Z',
        featured: true,
      },
      {
        title: 'qtc-stim-bench: Reproducible Syndrome Decoding Harness',
        type: 'repository',
        summary:
          'Open-source Python harness wrapping Stim circuit generation, PyMatching decoding, and automated threshold plotting.',
        authors: 'QTC Error Correction Track',
        url: 'https://github.com/quantum-technology-club/qtc-stim-bench',
        venue: 'GitHub · MIT License',
        publishedAt: '2026-12-12T15:00:00Z',
        featured: true,
      },
    ],
    events: [
      {
        title: 'Weekly Sync: Minimum-Weight Perfect Matching Internals',
        description:
          'Deep dive into detector error models, graph construction, and PyMatching v2 sparse blossom performance.',
        eventType: 'sync',
        startsAt: '2026-12-28T18:00:00Z',
        endsAt: '2026-12-28T19:30:00Z',
        location: 'Google Meet · Link in private workspace',
      },
      {
        title: 'Classroom Deadline: Distance-5 Noise Sweep CSV',
        description:
          'Upload benchmark JSON/CSV runs for physical error rates p ∈ [0.001, 0.012] with at least 10^5 shots per point.',
        eventType: 'deadline',
        startsAt: '2027-01-08T22:59:00Z',
        endsAt: '2027-01-08T23:59:00Z',
        location: 'Google Classroom · Lab 04',
      },
    ],
  },
  {
    slug: 'post-quantum-cryptography',
    code: 'Q3',
    title: 'Post-Quantum Cryptography',
    tagline: 'Implementing and profiling ML-KEM and ML-DSA under real network workloads.',
    description:
      'Active cohort studying lattice-based cryptography following NIST’s finalized PQC standards (FIPS 203 & 204). Members examine Ring-LWE hardness assumptions, NTT polynomial multiplication, side-channel resistance, and hybrid TLS handshake benchmarks.',
    goal:
      'Deliver a comprehensive benchmark report measuring latency, bandwidth overhead, and memory footprint of ML-KEM-768 hybrid handshakes on constrained student hardware.',
    topic: 'Quantum-Safe Security & Lattices',
    skillLevel: 'intermediate',
    status: 'closed',
    timeCommitment: '4 hrs / week · 8 weeks',
    cohort: 'Autumn 2026',
    maxMembers: 10,
    classroomUrl: 'https://classroom.google.com/c/qtc-pqc-autumn-2026',
    meetUrl: 'https://meet.google.com/qtc-pqc-sync',
    discordUrl: 'https://discord.com/invite/J8fcXUKc53',
    members: [
      {
        displayName: 'El-Houssine Souala',
        email: 'souala.elhoussine@quantum-tech-club.tech',
        discordHandle: 'elhoceyne',
        role: 'lead',
        status: 'approved',
        background: 'Full-Stack Software Engineer · Ph.D. Candidate in Quantum Computing, USTHB',
      },
      {
        displayName: 'Meriem Boudiaf',
        email: 'meriem.boudiaf@example.edu',
        discordHandle: 'meriem_sec',
        role: 'member',
        status: 'approved',
        background: 'M1 Cybersecurity · USTHB',
      },
      {
        displayName: 'Karim Ziane',
        email: 'karim.ziane@example.edu',
        discordHandle: 'kziane',
        role: 'member',
        status: 'approved',
        background: 'Final-year Engineering · Distributed Systems',
      },
    ],
    outputs: [
      {
        title: 'Field Guide to Module-LWE and Number Theoretic Transforms',
        type: 'notes',
        summary:
          'Self-contained mathematical primer walking from modular arithmetic to Cooley–Tukey butterflies used in Kyber / ML-KEM.',
        authors: 'Meriem Boudiaf, Karim Ziane',
        url: 'https://github.com/quantum-technology-club/pqc-field-guide',
        venue: 'QTC Technical Notes',
        publishedAt: '2026-11-22T14:00:00Z',
        featured: false,
      },
      {
        title: 'pqc-tls-bench: Hybrid X25519 + ML-KEM Handshake Profiler',
        type: 'repository',
        summary:
          'Automated dockerized benchmarking harness capturing packet captures, handshake timings, and certificate chain sizes.',
        authors: 'QTC PQC Cohort',
        url: 'https://github.com/quantum-technology-club/pqc-tls-bench',
        venue: 'GitHub · Apache-2.0',
        publishedAt: '2026-12-02T11:00:00Z',
        featured: true,
      },
    ],
    events: [
      {
        title: 'Workshop: Side-Channel Timing Audits on Toy NTT',
        description:
          'Hands-on profiling session identifying branch-dependent timing leaks and verifying constant-time masking fixes.',
        eventType: 'workshop',
        startsAt: '2026-12-29T16:00:00Z',
        endsAt: '2026-12-29T18:00:00Z',
        location: 'Google Meet · Recorded for cohort',
      },
      {
        title: 'Final Report Submission Deadline',
        description:
          'Upload finalized LaTeX PDF and benchmark CSV artifacts prior to archiving the cohort on quantum-tech-club.tech.',
        eventType: 'deadline',
        startsAt: '2027-01-12T22:59:00Z',
        endsAt: '2027-01-12T23:59:00Z',
        location: 'Google Classroom · Final Deliverable',
      },
    ],
  },
  {
    slug: 'quantum-circuits-foundations',
    code: 'Q4',
    title: 'Quantum Circuits Foundations',
    tagline: 'Completed six-week onboarding cohort covering qubits, entanglement, and core algorithms.',
    description:
      'QTC’s inaugural structured study group guiding students from complex linear algebra and Dirac notation to running Bell states, Deutsch–Jozsa, Bernstein–Vazirani, and Grover’s search on real quantum processors. All materials remain permanently open as a public club archive.',
    goal:
      'Equip first-time quantum learners at USTHB with verified circuit intuition, clean Qiskit code templates, and presentation confidence ahead of Qiskit Fall Fest 2026.',
    topic: 'Quantum Computing Foundations',
    skillLevel: 'beginner',
    status: 'finished',
    timeCommitment: '3 hrs / week · 6 weeks',
    cohort: 'Summer 2026',
    maxMembers: 24,
    classroomUrl: 'https://classroom.google.com/c/qtc-foundations-summer-2026',
    meetUrl: 'https://meet.google.com/qtc-foundations-archive',
    discordUrl: 'https://discord.com/invite/J8fcXUKc53',
    members: [
      {
        displayName: 'El-Houssine Souala',
        email: 'souala.elhoussine@quantum-tech-club.tech',
        discordHandle: 'elhoceyne',
        role: 'lead',
        status: 'approved',
        background: 'Co-Founder, QTC · USTHB',
      },
      {
        displayName: 'Ibrahim Hadji',
        email: 'ibrahim.hadji@quantum-tech-club.tech',
        discordHandle: 'ibrahim_qtc',
        role: 'lead',
        status: 'approved',
        background: 'Co-Founder, QTC · USTHB',
      },
      {
        displayName: 'Nour El-Houda Mansouri',
        email: 'nour.mansouri@example.edu',
        discordHandle: 'nour_q',
        role: 'member',
        status: 'approved',
        background: 'L3 Mathematics · USTHB',
      },
    ],
    outputs: [
      {
        title: 'From Bloch Spheres to Grover’s Oracle: A Student Lab Monograph',
        type: 'publication',
        summary:
          'Peer-reviewed internal monograph documenting six lab experiments, noise tomography comparisons on real hardware, and common implementation pitfalls.',
        authors: 'Souala Elhoussine, Ibrahim Hadji, Nour El-Houda Mansouri',
        url: 'https://quantum-tech-club.tech/publications',
        venue: 'QTC Technical Series · Vol. 01',
        publishedAt: '2026-09-25T10:00:00Z',
        featured: true,
      },
      {
        title: 'Complete Lecture Slides: Weeks 01–06',
        type: 'slides',
        summary:
          'All six weekly decks covering superposition, CNOT entanglement, CHSH inequality, phase kickback, and amplitude amplification.',
        authors: 'QTC Foundations Cohort',
        url: 'https://github.com/quantum-technology-club/foundations-slides',
        venue: 'QTC Public Archive',
        publishedAt: '2026-09-18T14:00:00Z',
        featured: false,
      },
      {
        title: 'qtc-foundations-labs: Verified Qiskit 2.x Notebooks',
        type: 'repository',
        summary:
          'Clean, automated-test-verified notebooks with step-by-step exercises for newcomers preparing for Qiskit Fall Fest.',
        authors: 'Nour El-Houda Mansouri, QTC Team',
        url: 'https://github.com/quantum-technology-club/qtc-foundations-labs',
        venue: 'GitHub · MIT License',
        publishedAt: '2026-09-20T09:00:00Z',
        featured: true,
      },
      {
        title: '22 Students Completed Full Hardware Circuit Verification',
        type: 'achievement',
        summary:
          'All graduating cohort participants executed Bell-state tomography and Grover oracle experiments directly on IBM Quantum open-access backends.',
        authors: 'Quantum Technology Club · USTHB',
        url: 'https://quantum-tech-club.tech/events',
        venue: 'Summer 2026 Cohort Outcome',
        publishedAt: '2026-09-30T17:00:00Z',
        featured: true,
      },
    ],
    events: [
      {
        title: 'Archive Demo Day: Cohort Final Presentations',
        description:
          'Recording and final capstone demonstrations from the inaugural Summer 2026 cohort.',
        eventType: 'milestone',
        startsAt: '2026-09-28T15:00:00Z',
        endsAt: '2026-09-28T17:30:00Z',
        location: 'USTHB Amphitheater & Google Meet',
      },
    ],
  },
]

async function seed() {
  console.log('Seeding Quantum Technology Club Study Groups database...')

  for (const g of SEED_GROUPS) {
    const existing = await db
      .select({ id: studyGroups.id })
      .from(studyGroups)
      .where(eq(studyGroups.slug, g.slug))
      .limit(1)

    let groupId: string
    if (existing[0]) {
      groupId = existing[0].id
      await db
        .update(studyGroups)
        .set({
          code: g.code,
          title: g.title,
          tagline: g.tagline,
          description: g.description,
          goal: g.goal,
          topic: g.topic,
          skillLevel: g.skillLevel,
          status: g.status,
          timeCommitment: g.timeCommitment,
          cohort: g.cohort,
          maxMembers: g.maxMembers,
          classroomUrl: g.classroomUrl,
          meetUrl: g.meetUrl,
          discordUrl: g.discordUrl,
          updatedAt: new Date(),
        })
        .where(eq(studyGroups.id, groupId))
    } else {
      groupId = `sg_${crypto.randomUUID()}`
      await db.insert(studyGroups).values({
        id: groupId,
        slug: g.slug,
        code: g.code,
        title: g.title,
        tagline: g.tagline,
        description: g.description,
        goal: g.goal,
        topic: g.topic,
        skillLevel: g.skillLevel,
        status: g.status,
        timeCommitment: g.timeCommitment,
        cohort: g.cohort,
        maxMembers: g.maxMembers,
        classroomUrl: g.classroomUrl,
        meetUrl: g.meetUrl,
        discordUrl: g.discordUrl,
      })
    }

    for (const m of g.members) {
      await db
        .insert(studyGroupMembers)
        .values({
          id: `sgm_${crypto.randomUUID()}`,
          groupId,
          displayName: m.displayName,
          email: m.email.toLowerCase(),
          discordHandle: m.discordHandle,
          role: m.role,
          status: m.status,
          background: m.background,
          approvedAt: new Date(),
        })
        .onConflictDoNothing({
          target: [studyGroupMembers.groupId, studyGroupMembers.email],
        })
    }

    for (const o of g.outputs) {
      const exists = await db
        .select({ id: studyGroupOutputs.id })
        .from(studyGroupOutputs)
        .where(
          and(
            eq(studyGroupOutputs.groupId, groupId),
            eq(studyGroupOutputs.title, o.title),
          ),
        )
        .limit(1)
      if (!exists[0]) {
        await db.insert(studyGroupOutputs).values({
          id: `sgo_${crypto.randomUUID()}`,
          groupId,
          title: o.title,
          type: o.type,
          summary: o.summary,
          authors: o.authors,
          url: o.url,
          venue: o.venue,
          publishedAt: new Date(o.publishedAt),
          featured: Boolean(o.featured),
        })
      }
    }

    for (const e of g.events) {
      const exists = await db
        .select({ id: studyGroupEvents.id })
        .from(studyGroupEvents)
        .where(
          and(
            eq(studyGroupEvents.groupId, groupId),
            eq(studyGroupEvents.title, e.title),
          ),
        )
        .limit(1)
      if (!exists[0]) {
        await db.insert(studyGroupEvents).values({
          id: `sge_${crypto.randomUUID()}`,
          groupId,
          title: e.title,
          description: e.description,
          eventType: e.eventType,
          startsAt: new Date(e.startsAt),
          endsAt: new Date(e.endsAt),
          location: e.location,
        })
      }
    }
  }

  // Seed club-wide flagship event (Qiskit Fall Fest 2026) dynamically in Postgres
  const qffExisting = await db
    .select({ id: clubEvents.id })
    .from(clubEvents)
    .where(eq(clubEvents.slug, 'qiskit-fall-fest-2026'))
    .limit(1)

  if (qffExisting[0]) {
    await db
      .update(clubEvents)
      .set({
        title: 'Qiskit Fall Fest 2026',
        subtitle:
          '83 participants (28 onsite, 55 remote) · 5 days of quantum talks, Qiskit labs, and a 24-hour 3-track hackathon.',
        category: 'Flagship Event',
        status: 'past',
        dateDisplay: '29 OCT — 02 NOV 2026',
        startsAt: new Date('2026-10-29T09:00:00Z'),
        endsAt: new Date('2026-11-02T18:00:00Z'),
        location: 'USTHB · Bab Ezzouar · Algiers',
        description:
          "Five days of quantum computing talks, hands-on Qiskit labs, and a 24-hour 3-track hackathon uniting 83 participants (28 onsite at USTHB and 55 remote) with international speakers from IBM Research MEA, TU Delft, Niels Bohr Institute / Quantum Africa, AUAS, and CETQAP—supported by IBM Quantum, Africa Quantum Consortium, Quantum Africa, and USTHB's Faculty of Computer Science.",
        externalUrl: 'https://qff-26.kodotiq.com/',
        featured: true,
        published: true,
        updatedAt: new Date(),
      })
      .where(eq(clubEvents.id, qffExisting[0].id))
  } else {
    await db.insert(clubEvents).values({
      id: `ce_${crypto.randomUUID()}`,
      slug: 'qiskit-fall-fest-2026',
      title: 'Qiskit Fall Fest 2026',
      subtitle:
        '83 participants (28 onsite, 55 remote) · 5 days of quantum talks, Qiskit labs, and a 24-hour 3-track hackathon.',
      category: 'Flagship Event',
      status: 'past',
      dateDisplay: '29 OCT — 02 NOV 2026',
      startsAt: new Date('2026-10-29T09:00:00Z'),
      endsAt: new Date('2026-11-02T18:00:00Z'),
      location: 'USTHB · Bab Ezzouar · Algiers',
      description:
        "Five days of quantum computing talks, hands-on Qiskit labs, and a 24-hour 3-track hackathon uniting 83 participants (28 onsite at USTHB and 55 remote) with international speakers from IBM Research MEA, TU Delft, Niels Bohr Institute / Quantum Africa, AUAS, and CETQAP—supported by IBM Quantum, Africa Quantum Consortium, Quantum Africa, and USTHB's Faculty of Computer Science.",
      externalUrl: 'https://qff-26.kodotiq.com/',
      featured: true,
      published: true,
    })
  }

  // Seed QTC's 3 initial campus poles (membership form kept unpublished until admin validation)
  const SEED_POLES: Array<{
    slug: string
    code: string
    name: string
    institution: string
    city: string
    status: 'establishing' | 'active' | 'planned'
    description: string
    mapsUrl: string
    membershipFormUrl: string
    membershipFormPublished: boolean
    published: boolean
    sortOrder: number
  }> = [
    {
      slug: 'qtc-usthb',
      code: 'P1',
      name: 'QTC USTHB',
      institution: 'University of Science and Technology Houari Boumediene',
      city: 'Bab Ezzouar, Algiers',
      status: 'active',
      description:
        'Founding campus pole of QTC at USTHB, hosting flagship workshops, Qiskit Fall Fest 2026, and collaborative research tracks.',
      mapsUrl: 'https://maps.google.com/?q=USTHB+Bab+Ezzouar+Algiers',
      membershipFormUrl:
        'https://docs.google.com/forms/d/e/1FAIpQLSdEtdKGzQrQETFrtHXDsIcVSQ3MFW1_8tXukamrVFIFOjW1kg/viewform?usp=dialog',
      membershipFormPublished: false,
      published: true,
      sortOrder: 1,
    },
    {
      slug: 'qtc-esi-alger',
      code: 'P2',
      name: 'QTC ESI Alger',
      institution: "École nationale Supérieure d'Informatique (ESI)",
      city: 'Oued Smar, Algiers',
      status: 'establishing',
      description:
        'Expanding local QTC chapter connecting computer science and engineering students at ESI Alger to quantum algorithms, software, and research.',
      mapsUrl: 'https://maps.google.com/?q=ESI+Oued+Smar+Algiers',
      membershipFormUrl:
        'https://docs.google.com/forms/d/e/1FAIpQLSdEtdKGzQrQETFrtHXDsIcVSQ3MFW1_8tXukamrVFIFOjW1kg/viewform?usp=dialog',
      membershipFormPublished: false,
      published: true,
      sortOrder: 2,
    },
    {
      slug: 'qtc-constantine-2',
      code: 'P3',
      name: 'QTC Constantine 2',
      institution: 'University of Constantine 2 Abdelhamid Mehri',
      city: 'Constantine, Algeria',
      status: 'establishing',
      description:
        'Local QTC extension in eastern Algeria building a student community for quantum computing education, events, and cross-campus collaboration.',
      mapsUrl:
        'https://maps.google.com/?q=University+of+Constantine+2+Abdelhamid+Mehri',
      membershipFormUrl:
        'https://docs.google.com/forms/d/e/1FAIpQLSdEtdKGzQrQETFrtHXDsIcVSQ3MFW1_8tXukamrVFIFOjW1kg/viewform?usp=dialog',
      membershipFormPublished: false,
      published: true,
      sortOrder: 3,
    },
  ]

  for (const p of SEED_POLES) {
    const existing = await db
      .select({ id: campusPoles.id })
      .from(campusPoles)
      .where(eq(campusPoles.slug, p.slug))
      .limit(1)

    if (existing[0]) {
      await db
        .update(campusPoles)
        .set({
          code: p.code,
          name: p.name,
          institution: p.institution,
          city: p.city,
          status: p.status,
          description: p.description,
          mapsUrl: p.mapsUrl,
          membershipFormUrl: p.membershipFormUrl,
          sortOrder: p.sortOrder,
          updatedAt: new Date(),
        })
        .where(eq(campusPoles.id, existing[0].id))
    } else {
      await db.insert(campusPoles).values({
        id: `pole_${crypto.randomUUID()}`,
        slug: p.slug,
        code: p.code,
        name: p.name,
        institution: p.institution,
        city: p.city,
        status: p.status,
        description: p.description,
        mapsUrl: p.mapsUrl,
        membershipFormUrl: p.membershipFormUrl,
        membershipFormPublished: p.membershipFormPublished,
        published: p.published,
        sortOrder: p.sortOrder,
      })
    }
  }

  console.log('Seed completed cleanly.')
}

seed()
  .catch((err) => {
    console.error('Seed failed:', err)
    process.exitCode = 1
  })
  .finally(async () => {
    await pool.end()
  })
