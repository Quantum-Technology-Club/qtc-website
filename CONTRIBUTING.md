# Contributing to Quantum Technology Club (`qtc-website`)

Thank you for contributing to the **Quantum Technology Club (QTC)** web platform ([`Quantum-Technology-Club/qtc-website`](https://github.com/Quantum-Technology-Club/qtc-website))! By participating in this repository, you agree to abide by our [Code of Conduct](https://github.com/Quantum-Technology-Club/qtc-website/blob/main/CODE_OF_CONDUCT.md) and our [Contributor License Agreement (CLA)](https://github.com/Quantum-Technology-Club/qtc-website/blob/main/CLA.md).

> **Reporting a security vulnerability?** Do **not** open a public issue or pull request. Follow [SECURITY.md](https://github.com/Quantum-Technology-Club/qtc-website/blob/main/SECURITY.md) to report it privately.

---

## 1. Branching & Fork Workflow

The `main` branch is strictly protected by a GitHub ruleset and is the **only branch that drives production deployments**. Direct pushes to `main` are blocked for everyone.

1. **Fork** [`Quantum-Technology-Club/qtc-website`](https://github.com/Quantum-Technology-Club/qtc-website/fork) on GitHub to your personal account.
2. **Clone** your fork and configure the upstream remote:
   ```bash
   git clone https://github.com/<your-github-username>/qtc-website.git
   cd qtc-website
   git remote add upstream https://github.com/Quantum-Technology-Club/qtc-website.git
   ```
3. **Sync `main` and create a feature branch** from `upstream/main`:
   ```bash
   git fetch upstream
   git checkout -b feat/<short-description> upstream/main
   ```
   Use clear branch prefixes: `feat/`, `fix/`, `docs/`, `refactor/`, `test/`, or `chore/`.
4. **Never commit or push directly to `main`.** Always submit changes via a Pull Request from your feature branch into `Quantum-Technology-Club/qtc-website:main`.

---

## 2. Local Development Setup

**Prerequisites:** Node.js `20+`, PostgreSQL `16+`.

```bash
npm ci --legacy-peer-deps
cp .env.example .env
# Update DATABASE_URL and BETTER_AUTH_SECRET in .env (never commit .env!)
npm run db:push
npm run db:seed
npm run dev
```

Open `http://localhost:3000`.

---

## 3. Commit Conventions & Code Quality

### Commit Messages & Optional Signed Commits
Follow [Conventional Commits](https://www.conventionalcommits.org/) with small, single-objective commits:

- `feat(study-groups): add filter by campus pole`
- `fix(security): reject non-HTTPS webhook URLs`
- `docs(contributing): clarify local Postgres setup`
- `test(e2e): add mobile navigation regression spec`

Commit signing is **optional (recommended)** so your commits show a `Verified` badge on GitHub without blocking first-time contributors. To enable one-time SSH commit signing locally, generate a key and add the `.pub` file in **GitHub → Settings → SSH and GPG keys → New SSH key (Key type: Signing Key)**:

```bash
ssh-keygen -t ed25519 -C "<your-github-email>" -f ~/.ssh/id_ed25519_github_signing
git config gpg.format ssh
git config user.signingkey ~/.ssh/id_ed25519_github_signing.pub
git config commit.gpgsign true
```

### Security & Architecture Standards
- **Never commit secrets:** Never commit `.env`, `.env.*` (other than `.env.example`), API keys, OAuth secrets, or `*.pem`/`*.key` files.
- **Frontend-only backend gate:** Client components must call internal APIs via `frontendFetch` from `lib/client-api.ts` (never raw `fetch('/api/...')`).
- **Server-side cookies only:** Authentication and gate tokens must stay strictly in `HttpOnly` cookies — never store tokens in `localStorage`, `sessionStorage`, or readable cookies.
- **Input validation & RBAC:** Validate all request payloads with Zod, verify `assertSameOrigin` on mutating endpoints, and enforce authorization before database mutations.

### Required Local Checks & Automatic Pre-Push Hook
Installing dependencies (`npm ci --legacy-peer-deps`) automatically configures Git's `core.hooksPath` to `.githooks/`. Before **every** `git push` to the remote repository, `.githooks/pre-push` (`scripts/pre-push-check.mjs`) automatically:
- Blocks direct pushes to `main`
- Scans outgoing commits for `.env` files, private keys, Discord webhooks, Google OAuth secrets, and GitHub tokens
- Runs `npm run lint`, `npm run test:unit`, and `npm run build`

You can also run all checks manually at any time:

```bash
npm run prepush:check # Full pre-push check (branch guard + secret scan + lint + unit tests + build)
npm run lint          # Next typegen + TypeScript strict typecheck + security/static lint rules
npm run test:unit     # Node unit test suite (SSRF, CSRF, gate, auth, formatting, pre-push rules)
npm run build         # Next.js production build
npm run test:e2e      # Playwright E2E suite (against local server)
```

---

## 4. Pull Request, Copyright Consent & CLA Process

When your branch is ready, open a Pull Request targeting `main`:

1. **Complete the PR template:** Fill in the summary, testing notes, and check both mandatory **Contribution & Copyright Consent** boxes confirming your work is original (or authorized) and licensed under [Apache-2.0](https://github.com/Quantum-Technology-Club/qtc-website/blob/main/LICENSE) and [CLA.md](https://github.com/Quantum-Technology-Club/qtc-website/blob/main/CLA.md).
2. **Sign the CLA (first-time contributors):** On your first PR, the CLA Assistant bot will prompt you to review [CLA.md](https://github.com/Quantum-Technology-Club/qtc-website/blob/main/CLA.md). Sign by commenting verbatim on the PR:
   ```text
   I have read the CLA Document and I hereby sign the CLA
   ```
   *(Comment `recheck` if you need to re-trigger the CLA check.)*
3. **Pass all automated checks:** Every PR must pass:
   - **`license/cla`** (`CLA Assistant` workflow)
   - **`Contribution & Copyright Consent`** (PR consent checkboxes + secret leak guard)
   - **`Lint & Typecheck`** (`npm run lint`)
   - **`Unit Tests`** (`npm run test:unit`)
   - **`Services, Build & E2E Feature Tests`** (PostgreSQL 16 + Drizzle push + seed + Next.js build + all 25 Playwright E2E tests)
4. **Code Owner review:** Repository owner [@elhoceyne](https://github.com/elhoceyne) (configured in [`.github/CODEOWNERS`](https://github.com/Quantum-Technology-Club/qtc-website/blob/main/.github/CODEOWNERS)) must review and approve your PR before it can be merged into `main`. New pushes dismiss stale approvals.
