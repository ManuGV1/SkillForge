# SkillForge — Vercel Production Deployment Guide

## 1. Required Vercel Project Settings
- **Framework Preset:** Next.js
- **Node.js Version:** `20.x` or `22.x`
- **Install Command:** `npm install` (runs `postinstall`: `prisma generate`)
- **Build Command:** `npm run build` (`prisma generate && next build`)
- **Output Directory:** `.next` (default)

> **Dependency Compatibility Note:** `next` (`^15.5.23`) and `eslint-config-next` (`16.3.0`) are already verified together via `npm run lint` and `npm run build` with 0 errors. Do not upgrade `eslint-config-next` or `next` during deployment without re-verifying the React 19 lint rules.

---

## 2. Vercel Environment Variables
Add these in **Vercel Dashboard → Project Settings → Environment Variables** (never commit `.env` or `.env.local`):

| Variable | Required | Notes |
|---|---|---|
| `DATABASE_URL` | **Yes** | Neon PostgreSQL pooled connection string (`?sslmode=require`) |
| `AUTH_SECRET` | **Yes** | Random 32+ byte secret (`npx auth secret`) |
| `AUTH_TRUST_HOST` | **Yes** | Set to `true` for Vercel proxy headers |
| `AUTH_URL` | **Yes** | Production URL, e.g. `https://your-app.vercel.app` |
| `GOOGLE_CLIENT_ID` | Optional | Required for Google Sign-In |
| `GOOGLE_CLIENT_SECRET` | Optional | Required for Google Sign-In |
| `CLOUDFLARE_ACCOUNT_ID` | **Yes** | Cloudflare account ID for Workers AI |
| `CLOUDFLARE_API_TOKEN` | **Yes** | Workers AI inference token (`@cf/meta/llama-3.1-8b-instruct` & `@cf/baai/bge-base-en-v1.5`) |
| `GEMINI_API_KEY` | Optional | Fallback LLM/embedding key if Cloudflare is unavailable |

### Google OAuth Callback URL
In Google Cloud Console → OAuth 2.0 Client → Authorized redirect URIs, add:
- `https://<your-production-domain>/api/auth/callback/google`

---

## 3. PostgreSQL / Neon & `pgvector` Setup
SkillForge uses `prisma db push` (no `prisma/migrations` folder is currently tracked) plus `pgvector` (`vector(768)`) for `rag_chunks`:

1. Enable `pgvector` in Neon SQL Editor:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
2. Push schema from an environment with `DATABASE_URL` set:
   ```bash
   npx prisma db push
   npx prisma generate
   ```
3. (If `rag_documents`, `rag_chunks`, or `interview_sessions` do not exist yet in a fresh DB, ensure `vector` is enabled before `prisma db push`, then run `POST /api/ai/rag` with `{ "action": "sync" }` as `ADMIN` / `SUPER_ADMIN` to populate the 768-dim Cloudflare BGE embeddings.)

---

## 4. Serverless Runtime & Upload Limits
- `/api/ai/rag`, `/api/interview`, and `/api/admin/placement/pdf-import` explicitly use `runtime = "nodejs"` and `maxDuration = 60` (note: Vercel Hobby caps serverless function execution at 10s–60s depending on Fluid Compute settings).
- Vercel serverless requests have a **4.5 MB** body payload limit for direct `multipart/form-data` PDF uploads; larger scanned PDFs should use the existing client-side PDF.js/OCR extraction path in `/admin/placement`, which sends extracted page text JSON instead of raw binary PDFs.
- Local JSON fallbacks in `placementDb.ts` and `placementResearchDb.ts` automatically write to `os.tmpdir()` in production (`VERCEL` / `NODE_ENV=production`) instead of `process.cwd()`.
