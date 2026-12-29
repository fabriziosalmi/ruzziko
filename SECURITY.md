# Security Policy

## Reporting a Vulnerability

Please do not report security vulnerabilities through public GitHub issues.

Report vulnerabilities privately using GitHub Private Vulnerability Reporting (the **Security** tab of this repository) or by contacting the maintainer directly.

Please include:
- A clear description of the vulnerability and its impact.
- Steps to reproduce or a minimal proof of concept.
- Affected files, endpoints, or Socket.io events.

You can expect an initial acknowledgment as soon as possible and coordinated disclosure once a fix is ready.

## Production Security Checklist

When self-hosting Ruzziko in production:
- Set a strong random `JWT_SECRET` (never reuse development values).
- Set `CORS_ORIGIN` to your exact public origin(s).
- Set `INVITE_CODE` if the deployment is intended for a private group.
- Leave `ADMIN_EMAIL` empty unless you explicitly want automatic admin promotion for a specific address on registration.
- Terminate TLS upstream (for example via Cloudflare Tunnel or a reverse proxy) and expose only the frontend container publicly.
