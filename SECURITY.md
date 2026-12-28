# Security Policy

## Supported Versions

Security updates are maintained exclusively on the `main` branch of [`Quantum-Technology-Club/qtc-website`](https://github.com/Quantum-Technology-Club/qtc-website) (maintained by [@elhoceyne](https://github.com/elhoceyne)), which is the sole branch deployed to production (`https://quantum-tech-club.tech`).

| Branch | Supported |
| --- | --- |
| `main` | Yes |
| Other branches / forks | No |

---

## Reporting a Vulnerability

**Please do NOT report security vulnerabilities through public GitHub issues, discussions, or pull requests.**

Instead, please report them privately through either of the following channels:

1. **GitHub Private Vulnerability Reporting (Preferred):** Use the **"Report a vulnerability"** button in the **Security** tab of this repository (`https://github.com/Quantum-Technology-Club/qtc-website/security/advisories/new`).
2. **Email:** Send an encrypted or detailed report to **contact@quantum-tech-club.tech** with the subject `[SECURITY] qtc-website: <brief summary>`.

Please include:
- A clear description of the vulnerability and potential impact.
- Step-by-step reproduction instructions or a minimal proof of concept.
- Affected routes, files, or components (e.g., `proxy.ts`, Better Auth sessions, `HttpOnly` cookies, API routes, RBAC, SSRF/CSRF protections).

---

## Response Timeline

- **Acknowledgement:** Within **72 hours** of receiving your report.
- **Triage & Assessment:** Within **7 days**, we will confirm severity and share an estimated remediation plan.
- **Coordinated Disclosure:** We ask that you keep details confidential until a fix is deployed to `main`. We are happy to credit researchers in release notes if desired.

---

## Safe Harbor

Good-faith security research conducted against local instances or strictly within responsible disclosure boundaries—without exfiltrating user data, disrupting service availability, or accessing other users' accounts—is welcomed by the Quantum Technology Club.
