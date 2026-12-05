# Ministry Management System

A full-stack ministry management platform for a high-school outreach ministry serving multiple schools. Built to survive leadership turnover: every record belongs to the **role and term**, never to the person who entered it.

**Live:** https://ministry-management-system.pages.dev
**Backend:** https://ministry-backend.ministry-sys.workers.dev/api/health

---

## What It Does

Manages a 7-member executive board (Chair, VC/Mom, Dad, OS, Secretary, Treasurer, Prayer Secretary) plus a Patron, plus one facilitator per school. Every role gets a tailored dashboard, tools, and accountability tracking.

### Core Features

**Unified Member Registry**
- One `people` table serves every screen
- Phone as unique member ID
- Year of study (1-6) required for all members
- Member type: New / Existing
- Fuzzy-match duplicate detection (Levenshtein distance)
- Soft delete with audit trail
- Filters by member type and year
- Per-member profile with 6-month activity chart
- WhatsApp deep links (`wa.me/<phone>`) from People, Profile, Reports
- Cross-department activity aggregation (ministrations, events, minutes, action items)
- Engagement band: Highly Active / Steady / Drifting / Inactive

**Goals & Onboarding**
- Every leader sets 3+ goals on first login (title + measures + timeline)
- Chair reviews and approves/rejects per-goal (not all-or-nothing)
- Rejected goals show reason to the leader
- Approved goals visible on "My Goals" page
- Onboarding gate: leaders blocked from all routes except goals until submitted
- Full goal history preserved

**Ministration Reports**
- Facilitators submit per-school reports (students count, ministers, topic, speaker, topic covered, challenges, recommendations)
- Facilitator school auto-locked to their login
- Secretary/Chair can edit within 24h with revision log
- Beyond 24h: Chair-only with mandatory reason
- Role-filtered list view (facilitators see own school only)

**Treasury**
- Append-only ledger with 24h edit lock
- Line items with auto-calculated totals
- Running balance per row
- Income / Expense / Balance filters
- By Month / By Week / By Day filters
- Transaction cost tracking (M-Pesa etc.)
- Balance markers (c/f, b/d)
- Print-friendly CSV-style sheet
- Only Chair and Treasurer can access

**Minutes (Meetings)**
- Full wizard: meeting details, attendance (present/absent/apology), opening, previous minutes, matters arising, agenda, actions, closing
- Dynamic agenda items (add/remove)
- Dynamic matters arising
- Action items assigned to specific roles
- Print/PDF professional format
- Draft → Approved workflow
- Chair-only approval
- Nested actions under each agenda in print view

**Action Items**
- Assigned to exec roles (not individuals)
- Flow to role's dashboard as "My Actions" widget
- Assignee marks done → Pending Review
- Chair reviews → Approve or Send Back (with required reason)
- All changes audit-logged

**Events**
- Prayer events (Prayer Sec)
- Bonding events + hikes (Dad/Mum)
- Fellowship (Secretary)
- Checkbox attendance from unified member registry

**OS Challenges**
- Weekend challenges, high school day, etc.
- Severity: low / medium / high / critical
- Status: open / in progress / resolved
- Attendance tracking per challenge
- Only OS, Chair, Patron can create

**Messages (WhatsApp-style)**
- Conversations between roles
- Facilitators ↔ Secretary only
- Exec ↔ exec (all 7 + patron)
- Facilitators never appear in exec chats
- Unread count per conversation
- Auto-refresh every 10s
- Read receipts

**Auth & Security**
- Web Crypto PBKDF2 password hashing (Workers-compatible)
- Bearer tokens in localStorage (cross-domain safe)
- Forced password change on first login
- Forgot password → Chair approval → reset → user changes on next login
- Sessions table (revocable)
- Role-based access control enforced server-side
- Audit log for every sensitive action

**Chair Admin**
- Account creation (create/reset/toggle)
- School management (add creates facilitator account automatically)
- Goals approval queue (Pending / Approved / Rejected)
- Password reset requests
- Audit log viewer

---

## Stack

- **Frontend:** React 18, TypeScript, Vite, Tailwind CSS, React Router, Recharts, Lucide icons
- **Backend:** Hono (Web-standard fetch handler), Drizzle ORM, Zod validation
- **Database:** Neon serverless Postgres
- **Deployment:** Cloudflare Pages (frontend) + Cloudflare Workers (backend)
- **Auth:** Bearer tokens + Web Crypto PBKDF2
- **No paid services** — fits Cloudflare + Neon free tiers

---

## Architecture

Monorepo with three npm workspaces:
/backend Hono API (Cloudflare Workers)
/frontend React SPA (Cloudflare Pages)
/shared Zod schemas + shared types

text

**Why Cloudflare Workers instead of Vercel:** Vercel Hobby is non-commercial-use only. Workers free tier is 100,000 requests/day with no commercial restriction. The backend uses only Web-standard APIs — it can run on Deno Deploy or Node too.

**Why Bearer tokens instead of cookies:** Cross-domain cookies (pages.dev → workers.dev) require `SameSite=None; Secure` and are frequently blocked by browsers on Cloudflare's edge. Bearer tokens are reliable everywhere.

---

## Local Development

### Prerequisites

- Node.js 20+
- Neon Free account (https://neon.tech)
- Cloudflare account (for deployment)

### Setup

```bash
git clone https://github.com/HezdaneNaxlube254/ministry-management-system.git
cd ministry-management-system
npm install

# Backend env
cp backend/.env.example backend/.env
# Edit backend/.env — add DATABASE_URL (Neon pooled connection string)

# Run migrations
cd backend
npx drizzle-kit push
npx tsx src/db/seed-schools.ts  # seeds categories only
cd ..

# Start both servers
npm run dev
Frontend: http://localhost:5173
Backend: http://localhost:3000

Test Credentials
After resetting the DB (only Chair + categories):

Role	Username	Password
Chair	chair	ministry2026 (forced change on first login)
Create other accounts via Admin Panel → Accounts.

Deployment
Backend (Cloudflare Workers)
bash
cd backend
npx wrangler login          # one-time
npx wrangler secret put DATABASE_URL   # one-time, paste Neon pooled URL
npx wrangler deploy         # after every backend change
Frontend (Cloudflare Pages)
Auto-deploys from GitHub on push to main. Build settings:

Root directory: frontend

Build command: npm run build

Output directory: dist

After every backend change
Cloudflare Workers does NOT auto-deploy from GitHub. Run:

bash
cd backend && npx wrangler deploy && cd ..
Design Principles
Accountability by role, not by person — when the Treasurer changes, data stays with the "treasurer" role and term

24-hour edit lock — records lock 24h after creation; only Chair can override with reason

Append-only treasury — no hard deletes; corrections are reversing entries

Audit everything — every sensitive action logged with who/when/what

Server-side enforcement — UI hiding is cosmetic; policy middleware blocks everything

Students are counts only — privacy compliance; only ministry members are named

Portable data — plain Postgres, no vendor lock-in

What's Not Built (Future Work)
Per-member engagement color bands (green/amber/red) — data exists, just needs UI

Weekly exec summary generator (WhatsApp-ready text)

Per-school analytics drilldown with attendance trends

PDF export (currently print-to-PDF via browser)

Bulk member import (currently one at a time)

Term rollover UI (schema supports, no wizard)

Patron password recovery via DB script (documented, not automated)

License
MIT — see LICENSE.

Status
Production-ready MVP with all 7 exec roles + facilitators + Chair admin functional. Deployed on Cloudflare's free tier. Ready for a small ministry (~40 members, 8 schools) with room to grow.
