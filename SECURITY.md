# Security Policy

## Reporting a Vulnerability

Please report security vulnerabilities privately through [GitHub Security Advisories](https://github.com/sergiobuilds/accord/security/advisories/new) or by email to **jeongseung.lee@ourolabs.ai** instead of opening a public issue.

We will acknowledge receipt within 48 hours and coordinate a fix and disclosure timeline with you.

## Security Architecture

- Session cookies are `HttpOnly`, `SameSite=Lax`, and `Secure` over HTTPS (`ACCORD_INSECURE_HTTP=0`, `ACCORD_PUBLIC_URL=https://...`, or reverse-proxy `X-Forwarded-Proto: https`).
- Passwords are hashed using Argon2id via Blood's `crypto.awslc` C FFI binding (reference Argon2 + AWS-LC).
- Agent and CLI tokens (`acc_sync_...`) are SHA-256 hashed at rest, strictly workspace-scoped, and enforce `read` vs `write` permissions.
- Direct REST wiki mutations and destructive project/workspace deletions require human session authentication; MCP `wiki_write` and agent sync tokens stage proposed changes in the Approval Queue.
- Personal workspaces and private projects (`visibility = 'members'`) are isolated at the database and API layers.
