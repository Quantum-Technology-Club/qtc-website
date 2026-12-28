# Quantum Technology Club (`qtc-website`)

Official web platform for the **Quantum Technology Club (QTC)** — an independent, unified organization advancing quantum computing across Algeria, Africa, and globally through campus chapters (**QTC USTHB**, **QTC ESI Alger**, and **QTC Constantine 2**).

**Live Site:** [https://quantum-tech-club.tech](https://quantum-tech-club.tech) · **Repository:** [Quantum-Technology-Club/qtc-website](https://github.com/Quantum-Technology-Club/qtc-website) · **Maintainer:** [@elhoceyne](https://github.com/elhoceyne)

---

## Key Features

- **Study Groups Hub & Constellation View (`/study-groups`):** Browse `Open`, `Closed (Active)`, and `Finished` collaborative quantum learning and research tracks.
- **Gated Member Workspaces (`/study-groups/[slug]`):** Approved members unlock private links to Google Classroom, Google Meet, and Discord, schedule weekly sessions, sync deadlines to Google Calendar, and publish track outputs.
- **Public Publications Archive (`/publications`):** Searchable showcase of papers, preprints, slides, notes, and code repositories with one-click citation copy.
- **Dynamic Events & 3 Campus Poles (`/events`, `/team`):** Flagship events (including Qiskit Fall Fest) and chapter structures managed dynamically without redeploys.
- **Super Admin Studio (`/admin`):** Role-gated administration for Events, Campus Poles, Study Groups, Applications, Publications, and Member Roles.
- **Hardened Security Architecture:** Better Auth (`HttpOnly` server-side cookies), HMAC-signed frontend gate (`proxy.ts`), same-origin CSRF checks, strict Discord webhook SSRF allowlisting, and hardened HTTP security headers.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, Turbopack), React 19, TypeScript
- **Styling:** Tailwind CSS 4, flat Light & Dark theme system
- **Database:** PostgreSQL + Drizzle ORM
- **Auth & Integrations:** Better Auth (Google OAuth + Google Calendar API), Discord Webhooks
- **Testing:** Playwright E2E suite

---

## Local Development

**Prerequisites:** Node.js `20+` and PostgreSQL `16+`.

```bash
npm ci --legacy-peer-deps
cp .env.example .env
# Edit .env with your local DATABASE_URL and BETTER_AUTH_SECRET
npm run db:push
npm run db:seed
npm run dev
```

Run checks and tests locally (also enforced automatically before every `git push` via `.githooks/pre-push`, configured by `npm ci`):

```bash
npm run env:generate  # Generate complete production .env with fresh CSPRNG secrets (--copy / --local)
npm run prepush:check # Full pre-push verification (branch guard, secret scan, lint, unit tests, build)
npm run lint          # Next typegen + TypeScript strict typecheck + static/security lint
npm run test:unit     # Unit test suite
npm run build         # Production build
npm run test:e2e      # Playwright E2E test suite
```

---

## Contributing & Governance

We welcome community contributions! Before opening a Pull Request, please read:

- **[CONTRIBUTING.md](https://github.com/Quantum-Technology-Club/qtc-website/blob/main/CONTRIBUTING.md)** — Fork/branch workflow, coding & security standards, and PR requirements
- **[CLA.md](https://github.com/Quantum-Technology-Club/qtc-website/blob/main/CLA.md)** — Individual & Corporate Contributor License Agreement (signed via PR comment)
- **[CODE_OF_CONDUCT.md](https://github.com/Quantum-Technology-Club/qtc-website/blob/main/CODE_OF_CONDUCT.md)** — Community standards
- **[SECURITY.md](https://github.com/Quantum-Technology-Club/qtc-website/blob/main/SECURITY.md)** — Private security vulnerability reporting

All pull requests targeting `main` require:
1. Signed CLA (`license/cla`) and checked **Contribution & Copyright Consent** boxes
2. Passing automated CI (`Contribution & Copyright Consent`, `Lint & Typecheck`, `Unit Tests`, and `Services, Build & E2E Feature Tests`)
3. Review and approval from repository owner [@elhoceyne](https://github.com/elhoceyne) ([`.github/CODEOWNERS`](https://github.com/Quantum-Technology-Club/qtc-website/blob/main/.github/CODEOWNERS))

---

## License

Licensed under the **Apache License, Version 2.0**. See [LICENSE](https://github.com/Quantum-Technology-Club/qtc-website/blob/main/LICENSE) for the full text.
