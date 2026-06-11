---
name: waha
description: >
  Self-hosted WhatsApp HTTP API (WAHA) setup, deployment, and integration guide. Use this
  whenever you want to set up WhatsApp notifications without WABA/Meta approval, deploy a
  WhatsApp API on Railway/Docker/VPS, integrate WhatsApp messaging with n8n workflows, or
  explore unofficial WhatsApp API alternatives. Also covers WAHA engines (WEBJS, NOWEB, GOWS),
  session persistence, security config, webhook setup, and avoiding WhatsApp bans. Doc-verified
  — use it rather than guessing env var names or API shapes.
---

# WAHA Setup Guide

WAHA (WhatsApp HTTP API) is a self-hosted Docker container that exposes WhatsApp as a REST API.
It is NOT an official WhatsApp product — it runs an unofficial client under the hood. Use this
guide for setup, deployment, integration, and anti-ban guidance.

> Source docs: https://waha.devlike.pro/docs/overview/introduction/
> Always check references/ for deep-dives on specific topics.

---

## 1. Core Concepts

### Tiers
| Tier | Image | Cost | Key Limitation |
|------|-------|------|----------------|
| **WAHA Core** | `devlikeapro/waha` | Free forever | Local storage only, no PostgreSQL/S3 |
| **WAHA Plus** | `devlikeapro/waha-plus` | One-time fee | Full storage options, better stability |

### Engines
WAHA wraps multiple open-source WhatsApp engines behind one REST API.

| Engine | Browser | CPU/RAM | Available In | Best For |
|--------|---------|---------|--------------|---------|
| **WEBJS** (default) | Chromium | High | Core + Plus | Most compatible, well-tested |
| **NOWEB** | None | Low | Core + Plus | Lightweight, good for small instances |
| **GOWS** | None | Low | Core + Plus | New generation, Golang-based |
| **WPP** | Chromium | High | Plus only | Alternative browser engine |

Set engine via: `WHATSAPP_DEFAULT_ENGINE=NOWEB`

**For low-RAM/PaaS deployments: prefer NOWEB or GOWS** — no browser means lower RAM footprint.
WEBJS with Chromium can hit 500MB+ RAM easily.

Use image variant `devlikeapro/waha:noweb` to get the no-browser image for Core.

---

## 2. Environment Variables (Complete Reference)

### Security (REQUIRED — set all of these)
```env
# API Key — sent as X-Api-Key header in all API requests
# Recommended: store hash, not plaintext
WAHA_API_KEY=sha512:{SHA512_HEX_HASH}
# Or plain (less secure):
WAHA_API_KEY={YOUR_UUID}
WAHA_API_KEY_PLAIN={YOUR_UUID}   # used for dashboard connection

# Dashboard login
WAHA_DASHBOARD_USERNAME={ADMIN_USER}
WAHA_DASHBOARD_PASSWORD={STRONG_PASSWORD}

# Swagger UI login
WHATSAPP_SWAGGER_USERNAME={ADMIN_USER}
WHATSAPP_SWAGGER_PASSWORD={STRONG_PASSWORD}
```

### Storage
```env
# Session storage path (mount a Volume here — REQUIRED for persistence)
# Default is /app/.sessions — just mount a volume to this path
WAHA_LOCAL_STORE_BASE_DIR=/app/.sessions   # override only if needed

# Media storage (default: local, 180s lifetime)
# For persistent media (optional):
WHATSAPP_FILES_FOLDER=/app/.media
WHATSAPP_FILES_LIFETIME=0   # 0 = never expire
```

### Engine & Webhook
```env
WHATSAPP_DEFAULT_ENGINE=NOWEB    # or WEBJS, GOWS
PORT=3000

# Webhook — where WAHA POSTs events (e.g. your n8n webhook URL)
WHATSAPP_HOOK_URL=https://{YOUR_N8N_HOST}/webhook/waha-incoming
WHATSAPP_HOOK_EVENTS=message,message.ack,session.status
```

### Namespace (usually leave default)
```env
# Share API keys/config across engine switches
WAHA_NAMESPACE=all
# Leave WAHA_SESSION_NAMESPACE unset in most cases
```

### Disable security (DEV ONLY — never in production)
```env
WAHA_API_KEY=
WAHA_NO_API_KEY=True
WAHA_DASHBOARD_PASSWORD=
WAHA_DASHBOARD_NO_PASSWORD=True
WHATSAPP_SWAGGER_PASSWORD=
WHATSAPP_SWAGGER_NO_PASSWORD=True
```

---

## 3. Railway Deployment (Step-by-Step)

### Prerequisites
- A dedicated Railway project for WAHA (keep it separate from your main app)
- A dedicated WhatsApp number (not personal — risk of ban)

### Setup Steps

**Step 1 — Create Service**
1. Railway dashboard → New Project → Empty Project
2. Add Service → Docker Image
3. Image: `devlikeapro/waha:noweb` (lighter) or `devlikeapro/waha` (default WEBJS)
4. Name service: `waha`

**Step 2 — Add Volume (CRITICAL)**
1. Service → Volumes → Add Volume
2. Mount path: `/app/.sessions`
3. Size: 1GB is enough for single session

Without this volume, every Railway restart = QR scan required again.

**Step 3 — Set Environment Variables**
Copy the Security + Storage + Engine sections above into Railway Variables tab.
Generate API key: `uuidgen | tr -d '-'`
Generate hash: `echo -n "YOUR_KEY" | shasum -a 512`

**Step 4 — Deploy**
Railway auto-deploys on save. Wait for green status.

**Step 5 — First-time QR Scan**
1. Go to `https://{YOUR_WAHA_HOST}/dashboard`
2. Login with WAHA_DASHBOARD_USERNAME/PASSWORD
3. Connect using your API key (WAHA_API_KEY_PLAIN)
4. Start Session → wait for SCAN_QR status → click camera icon → scan with phone
5. Status becomes WORKING — done

**Step 6 — Test**
```bash
curl -X POST https://{YOUR_WAHA_HOST}/api/sendText \
  -H 'X-Api-Key: YOUR_PLAIN_API_KEY' \
  -H 'Content-Type: application/json' \
  -d '{
    "session": "default",
    "chatId": "{COUNTRY_CODE}{PHONE}@c.us",
    "text": "Test message from WAHA"
  }'
```
`chatId` format: `{country_code}{phone_without_plus}@c.us` — e.g. a number `0123456789`
with country code `60` → `60123456789@c.us`

---

## 4. API Quick Reference

### Authentication
All requests need header: `X-Api-Key: YOUR_PLAIN_KEY`
(NOT Basic Auth — that's only for Dashboard/Swagger UI login)

### Core Endpoints
```
POST /api/sendText           — Send text message
POST /api/sendImage          — Send image (WAHA Plus)
POST /api/sendFile           — Send file/PDF (WAHA Plus)
POST /api/sessions           — Create session
POST /api/sessions/{name}/start  — Start session
GET  /api/sessions           — List sessions
GET  /api/health             — Health check
GET  /api/{session}/auth/qr  — Get QR code
POST /api/sendSeen           — Mark message as read
POST /api/startTyping        — Show typing indicator
POST /api/stopTyping         — Stop typing indicator
```

### Send Text Body
```json
{
  "session": "default",
  "chatId": "{COUNTRY_CODE}{PHONE}@c.us",
  "text": "Your message here"
}
```

---

## 5. n8n Integration

### Outbound (Your App → WAHA → Recipient)
Use HTTP Request node in n8n:
- Method: POST
- URL: `https://{YOUR_WAHA_HOST}/api/sendText`
- Authentication: Header Auth
  - Name: `X-Api-Key`
  - Value: `{{ $env.WAHA_API_KEY }}`
- Body (JSON):
```json
{
  "session": "default",
  "chatId": "{{ $json.recipientPhone }}@c.us",
  "text": "{{ $json.message }}"
}
```

### Inbound (Sender → WAHA → n8n)
WAHA POSTs to your `WHATSAPP_HOOK_URL` with this shape:
```json
{
  "event": "message",
  "session": "default",
  "payload": {
    "from": "{COUNTRY_CODE}{PHONE}@c.us",
    "body": "Incoming message text",
    "timestamp": 1234567890,
    "type": "chat"
  }
}
```
Set up a Webhook node in n8n at the path matching your `WHATSAPP_HOOK_URL`.

---

## 6. Storage Reference

| Storage Type | Engine Support | Tier | Use Case |
|---|---|---|---|
| Local (files) | WEBJS, NOWEB, GOWS | Core + Plus | Default, Railway Volume |
| PostgreSQL Session | WEBJS, NOWEB, GOWS | **Plus only** | Multi-worker, production scale |
| PostgreSQL Media | WEBJS, NOWEB, GOWS | **Plus only** | Persistent media storage |
| S3 Media | WEBJS, NOWEB, GOWS | **Plus only** | Cloud media storage |
| ~~MongoDB~~ | Deprecated | Plus only | Don't use for new installs |

**For single-session setups:** Local storage + Railway Volume is sufficient and free.

Media default lifetime is **180 seconds**. For one-way notification bots (no inbound media handling),
this is irrelevant. To persist media set `WHATSAPP_FILES_LIFETIME=0` and mount `/app/.media` volume.

---

## 7. Anti-Ban Guidelines

**Critical rules:**
1. Never initiate conversations — always wait for the recipient to message first, or use wa.me links
2. Only send transactional messages (status updates, confirmations) — not marketing blasts
3. Use a dedicated number, not your personal number
4. Add random delays between messages if sending multiple
5. Simulate human behaviour: sendSeen → startTyping → wait → stopTyping → sendText
6. Don't send 24/7 — give the account "rest" periods

**Human-like message flow (for bots that reply):**
```
POST /api/sendSeen       ← mark their message as read
POST /api/startTyping    ← show "typing..."
[wait random 1-3 seconds]
POST /api/stopTyping
POST /api/sendText       ← send reply
```

---

## 8. Security Checklist

- [ ] `WAHA_API_KEY` set (prefer sha512 hash format)
- [ ] `WAHA_DASHBOARD_PASSWORD` set (non-default)
- [ ] `WHATSAPP_SWAGGER_PASSWORD` set (non-default)
- [ ] Dashboard not exposed without auth
- [ ] Using dedicated WhatsApp number (not personal)
- [ ] Session Volume mounted before first QR scan
- [ ] API key stored in platform secrets, not hardcoded

---

## 9. Troubleshooting

| Issue | Cause | Fix |
|---|---|---|
| QR scan required after every restart | No volume mounted | Add Railway Volume → `/app/.sessions` |
| 401 Unauthorized | Wrong auth method | Use `X-Api-Key` header, not Basic Auth |
| High RAM usage | WEBJS engine running Chromium | Switch to `NOWEB` or `GOWS` engine |
| Session stuck at SCAN_QR | QR expired | Stop session → Start again |
| Webhook not receiving | Wrong hook URL | Check `WHATSAPP_HOOK_URL` env var |
| Number banned | Spam behaviour | Review anti-ban guidelines |

---

Docs source: https://waha.devlike.pro
