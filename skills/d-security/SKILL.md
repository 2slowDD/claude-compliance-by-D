---
name: d-security
description: Use when building, reviewing, or auditing any web application for security compliance. Covers authentication, sessions and CSRF, API security, database safety, infrastructure hardening, production code hygiene, and the common OWASP gaps (access control, injection, data integrity, SSRF, file upload).
---

# D-security — Web Application Security Checklist

## How to run it

**WordPress plugin or theme code → run the `wp-compliance` skill first.** It is mandatory for WP code and covers the WP-specific rules (nonces, capabilities, escaping, `$wpdb->prepare`). This checklist covers everything else: the SaaS backend, workers, APIs, infrastructure — and the non-WP layers of a WP product.

Mark **every** item with exactly one status, never from memory:

| Status | Needs |
|---|---|
| ✅ pass | the evidence — `file:line`, the command and its output, or the config value seen |
| ❌ fail | where, and what is wrong |
| N/A | one line on why it does not apply (no uploads, no cookies, …) |
| ⚠️ not checked | why — outside the visible code, needs production access, etc. |

A box ticked without evidence is ⚠️, not ✅. Finish with a short report: every ❌ (most severe first, each with its fix), then every ⚠️ with what would settle it. Do not describe an **unfixed** vulnerability in a public repo, changelog, issue or PR.

## AUTHENTICATION
- [ ] Passwords hashed with **Argon2id** (minimum m = 19 MiB memory, t = 2 iterations, p = 1 — OWASP Password Storage Cheat Sheet); fallbacks: scrypt (N = 2^17, r = 8, p = 1), bcrypt for legacy systems (cost ≥ 10, enforce the 72-byte input limit), PBKDF2-HMAC-SHA256 ≥ 600,000 iterations where FIPS-140 is required
- [ ] JWT / signing secret is random, at least 32 bytes, not from a tutorial or sample config
- [ ] Access tokens expire (15 to 60 minutes max)
- [ ] Refresh token rotation implemented
- [ ] Rate limiting on /login, /register and password reset
- [ ] Account lockout or progressive delay after repeated failures
- [ ] Sessions invalidated server-side on logout and on password change
- [ ] Email verification required before access granted (where the product needs a verified address)
- [ ] Password-reset tokens are single-use, expire quickly, are stored hashed, and do not reveal whether the account exists
- [ ] MFA available — required for admin accounts

## SESSIONS, COOKIES & CSRF
- [ ] Session / auth tokens in cookies flagged `HttpOnly`, `Secure`, `SameSite=Lax` or `Strict` — not in `localStorage`
- [ ] **CSRF protection on every state-changing request** that relies on cookies — a synchronizer or double-submit token, or a verified `Origin` / `Fetch-Metadata` check; `SameSite` alone is not enough
- [ ] Session ID regenerated at login and privilege change (no session fixation)

## API SECURITY
- [ ] Every route verified for authentication (check all endpoints, not just obvious ones)
- [ ] Authorization checked: each user can only access their own data
- [ ] All request inputs validated with schema validation (Zod, Joi, etc.)
- [ ] API responses never include passwords, hashes, or internal fields
- [ ] Error messages don't reveal system internals or file paths
- [ ] Rate limiting on all public-facing endpoints
- [ ] CORS restricted to your domain (not wildcard `*`, never `*` with credentials)
- [ ] HTTPS enforced, HTTP redirected
- [ ] Incoming webhooks verify the sender's signature (HMAC over the raw body, constant-time compare) and reject stale timestamps / replays
- [ ] No open redirects — redirect targets come from an allow-list or are same-origin paths
- [ ] Values carried in a URL or query string and later **printed** (notices, messages, redirect args) are bound — a nonce, an enum allow-list or a signature — not just escaped; escaping stops markup, not spoofed meaning

## DATABASE
- [ ] No SQL string concatenation (use parameterized queries or ORM)
- [ ] Application uses a limited-permission DB user, not root
- [ ] Database not publicly accessible (behind VPC or firewall rule)
- [ ] Backups configured and restore has been tested (not just backup)
- [ ] Sensitive fields encrypted at rest

## INFRASTRUCTURE
- [ ] All secrets in environment variables or a secret store, not source code
- [ ] .env not in git history (run: `git log --all -- .env`)
- [ ] TLS certificate installed, valid and auto-renewing
- [ ] Security headers set: `Strict-Transport-Security`, `X-Content-Type-Options: nosniff`, framing blocked (`Content-Security-Policy: frame-ancestors` or `X-Frame-Options`), a `Referrer-Policy`
- [ ] Server not running as root user
- [ ] Only the needed ports publicly reachable (typically 80 / 443); SSH, if exposed, key-only and IP-restricted

## CODE
- [ ] Logs never contain secrets, tokens, passwords, session IDs or full personal data; debug logging off in production
- [ ] The project's dependency audit run (`npm audit`, `composer audit`, `pip-audit`, …) and every critical / high finding resolved or explicitly accepted
- [ ] No hardcoded credentials anywhere in the codebase — including tests, probe scripts and fixtures
- [ ] Secret scanning runs on commits / CI

## OWASP TOP 10 — COMMON GAPS

These complement the categories above. Focus on vulns that frequently slip past generic checklists. Categories are named, not numbered — the OWASP numbering changes between editions.

### Broken Access Control (IDOR)
- [ ] Every object lookup verifies ownership server-side: `GET /orders/:id` must confirm the order belongs to the requesting user
- [ ] Object IDs are not sequential/guessable **or** ownership is enforced regardless (prefer both)
- [ ] Admin/user role separation enforced server-side on every privileged route (never trust client-supplied role claims)
- [ ] Direct object references via URL, form body, JSON body, and query string are all revalidated
- [ ] Default deny: unknown routes and unknown permissions return 403, not 200

### Injection (XSS)
- [ ] User input escaped **at render time, per context** (HTML body, attribute, JS, URL, CSS — different rules for each)
- [ ] Framework's default auto-escaping not bypassed: no `dangerouslySetInnerHTML`, `v-html`, `{{{ }}}`, or `innerHTML` with user data
- [ ] Rich-text / user HTML run through an **allowlist** sanitizer (DOMPurify, bluemonday) — never a blocklist
- [ ] `Content-Security-Policy` header set with a strict `script-src` — no `'unsafe-inline'`, no wildcard origins
- [ ] Stored-XSS sinks (comments, profiles, admin views) tested with payloads, not only by eyeballing the live DOM

### Software & Data Integrity (Deserialization & Supply Chain)
- [ ] Never deserialize untrusted data with native language deserializers: `pickle`, PHP `unserialize`, Java `ObjectInputStream`, `yaml.load`
- [ ] Use safe formats: JSON with schema validation, `yaml.safe_load`, MessagePack with a strict schema
- [ ] Signed/encrypted payloads (JWT, cookies) verified **before** parsing — never parse first, verify after
- [ ] Lockfile committed (`package-lock.json`, `yarn.lock`, `poetry.lock`, `composer.lock`); CI fails on unexpected lockfile mutation
- [ ] Private/internal packages pinned to a private registry; npm scope spoofing blocked

### Server-Side Request Forgery (SSRF)
- [ ] Server-side HTTP clients block requests to private/internal ranges: `10/8`, `172.16/12`, `192.168/16`, `127/8`, `169.254/16`, IPv6 link-local and ULA
- [ ] DNS rebinding blocked — resolve, validate, then connect by IP; or enforce at the HTTP-client layer
- [ ] URL schemes restricted to `http`/`https` only — no `file://`, `gopher://`, `dict://`, `ftp://`
- [ ] Redirects followed only within an allowlist, or disabled entirely — and each redirect hop re-validated against the same guard
- [ ] Webhooks, "import from URL", link-previews, and PDF/image generation features all route through the same SSRF guard

### File Upload
- [ ] File type validated by **content** (magic bytes), not by extension or the client-supplied `Content-Type` header
- [ ] Uploads stored outside the web root, or served via a download endpoint that sets `Content-Disposition: attachment`
- [ ] Filenames sanitized: strip path separators and null bytes; prefer a server-generated UUID over any client-supplied name
- [ ] Size limits enforced at **both** the web server (e.g. nginx `client_max_body_size`) and the application layer
- [ ] No execution permissions on the upload directory; SVG and HTML uploads treated as hostile by default
- [ ] Image uploads re-encoded server-side (strips EXIF metadata and any embedded scripts)
- [ ] Malware scanning applied where the uploaded file will be shared with other users (ClamAV or cloud equivalent)
