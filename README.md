# LeafCare — Neighborhood Family Support Platform

> **“Together, We Care”**  
> A warm, welcoming community platform connecting parents and caregivers for everyday family support—built with a React + Vite web interface, a Node.js + Express REST API, a SQLite database, and a Flutter mobile companion app.

---

## Features Overview

- **Warm, Accessible Design System:** Off-white background (`#FAF8F4`), soft green primary (`#5B8A6B`), cream highlights (`#F4EEE1`), warm orange accents (`#D97A3E`), dark charcoal text (`#2B2E2B`), rounded cards with light borders, subtle hover movement, and left status strips (amber = pending, soft green = accepted/active, slate grey = completed, muted red = cancelled/reported).
- **Landing Page & Sticky Top Nav:** Links to Home, About, Opportunities, Caregivers, Directory, How It Works, Contact, and Safety—with a leaf logo, live notification bell with unread count, and responsive mobile drawer.
- **Authentication & Role-Based Access:**
  - Parent & Caregiver **Registration** with inline validation, password strength meter, duplicate email blocking, optional photo upload, and salted `scrypt` password hashing.
  - **Sign In**, **Remember Me** sessions (30 days vs 24 hours), **Logout**, and two-step **Password Reset**.
  - Protected dashboards for **Parents**, **Caregivers**, and **Administrators**.
- **Parent Dashboard:** 5-stat overview (Total, Pending, Accepted, Active, Completed exchanges), incoming caregiver offers with Accept/Decline, recent updates, notifications, and quick **Post a new request**.
- **Caregiver Dashboard:** 5-stat overview (Total offers, Open requests, Pending replies, Active, Completed), **Availability Calendar** preview, recent activity, and quick **Share availability**.
- **Childcare Requests & Opportunities:**
  - 2-step **Create / Edit Childcare Request** form with confirmation review screen and owner-only edit/delete.
  - **Explore Opportunities** with search, sort, date/location/status filters, **Load more** pagination, and **Respond** modal.
  - Full-page **Request Details** view with privacy-safe parent summary, exchange lifecycle bar (`pending → accepted → in progress → completed`), saved timestamps, event history, and role-based actions.
- **Explore Caregivers:** Caregivers can post, edit, and remove offers of help with dates, time slots, neighbourhood, experience, skills, preferred ages, and notes.
- **Availability Calendar:** Weekly and monthly views with automatic overlap prevention, accessible only to the caregiver, admins, and approved parents.
- **Community Directory & Connections:** Public profiles (private email/phone always hidden) with search, role/neighbourhood filters, average rating badges, verification badges, and full connection management (send, accept, reject, cancel, remove).
- **Private Messaging:** Real-time polling conversation list with timestamps and unread badges—strictly gated to connected members or accepted exchange partners.
- **Notifications:** Unread numeric count badge, history panel, category filters, and mark single/all as read.
- **Reviews & Ratings:** 1–5 star rating and written feedback once per completed exchange, displayed as average rating pills on caregiver profiles.
- **Safety & Privacy:** Caregiver verification badges (`✓ Verified`, `Pending check`, `Not background-checked`), report tools for suspicious profiles/requests, user blocking, Safety Guidelines page, Privacy Settings & contact-sharing consent, and clear reminders that children's personal info and exact addresses are never shown publicly.
- **Admin Dashboard & Management:** 8-metric live overview, simple activity charts, reported items queue, user search/filter, profile review modal, suspend/restore accounts, verification management, confirmation prompts, and a full **Admin Action Log**.

---

## Project Structure

```text
.
├── client/             # React + Vite web interface (port 5173)
│   ├── src/
│   │   ├── components/ # Feature pages, modals, dashboards & UI kit
│   │   │   └── ui/     # Design system (Button, FormField, Card, Modal, Feedback)
│   │   ├── App.jsx
│   │   ├── main.jsx
│   │   └── styles.css
│   ├── .env.example
│   └── vite.config.js
├── server/             # Node.js + Express REST API + SQLite (port 5000)
│   ├── src/
│   │   ├── db.js       # SQLite schema, migrations & realistic sample seed data
│   │   └── index.js    # REST endpoints, auth, RBAC & validation
│   └── .env.example
└── Source-Code/        # Flutter mobile application companion
```

---

## Prerequisites

- **Node.js** `22+` (uses built-in `node:sqlite`, zero native compilation required)
- **npm** `10+`
- *(Optional)* **Flutter SDK** for the mobile companion in `Source-Code/`

---

## Setup & Database Configuration

1. **Clone the repository:**
   ```bash
   git clone https://github.com/rahulmanojkumar26j24-blip/Mobile-application-demo.git
   cd Mobile-application-demo
   ```

2. **Prepare environment files:**
   - **Server** (`server/.env`, copied from `server/.env.example`):
     ```env
     PORT=5000
     NODE_ENV=development
     CLIENT_ORIGIN=http://localhost:5173
     DATABASE_PATH=./data/leafcare.db
     ```
   - **Client** (`client/.env`, copied from `client/.env.example`):
     ```env
     VITE_API_URL=http://localhost:5000/api
     ```

3. **Install dependencies:**
   ```bash
   cd server && npm install
   cd ../client && npm install
   ```

> **Automatic SQLite Setup:** On first startup, `server/src/db.js` automatically creates `server/data/leafcare.db`, applies all tables and migrations, and seeds realistic sample accounts, requests, offers, calendar slots, a connection, starter messages, and a 5-star review.

---

## Running Locally

Open two terminals:

**Terminal 1 — Start the backend server & database:**
```powershell
cd server
npm run dev
```
Runs at `http://localhost:5000` (health check: `http://localhost:5000/api/health`).

**Terminal 2 — Start the website interface:**
```powershell
cd client
npm run dev
```
Open `http://localhost:5173` in your browser.

### Production Build (Client)
```powershell
cd client
npm run build
```

---

## Demo Accounts (Seeded Automatically)

| Role | Email | Password | Notes |
|---|---|---|---|
| **Parent** | `parent@leafcare.dev` | `Parent!123` | Connected with Rohan Verma; owns sample requests |
| **Caregiver** | `caregiver@leafcare.dev` | `Caregiver!123` | Verified badge, sample offers, calendar & 5★ review |
| **Admin** | `admin@leafcare.dev` | `Admin!123` | Full overview, charts, moderation & audit log |
| **Caregiver (Sample)** | `kavya@leafcare.dev` | `Sample!123` | Additional verified caregiver profile |
| **Parent (Sample)** | `priya@leafcare.dev` | `Sample!123` | Additional parent profile |

---

## Safety & Privacy Note

Joining LeafCare does **not** equal a formal background check. Private contact details (email and phone) are hidden from all public pages, children's personal information and exact addresses are never shown publicly, and members should always verify references and meet in a comfortable public place before confirming childcare.
