# ☁ CloudLedger

[![CI](https://github.com/asmijain28/cloudledger/actions/workflows/ci.yml/badge.svg)](https://github.com/asmijain28/cloudledger/actions/workflows/ci.yml)

**Track cloud resources, costs and budgets in one place, and catch overspending and idle resources early.**

CloudLedger is a full-stack MERN application for small teams that run resources on AWS, Azure and Google Cloud. You group resources into projects with monthly budgets. CloudLedger then shows where the money goes, warns when a project nears or exceeds its budget, and flags resources that look idle but are still costing money.

### Live demo

- **App:** https://cloudledger-sepia.vercel.app
- **API health check:** https://cloudledger-6j5r.onrender.com/api/health
- **Demo login:** `demo@cloudledger.dev` / `Demo1234`

The frontend is on Vercel, the API on Render's free tier and the database on MongoDB Atlas (M0). The free API sleeps when idle, so the first request can take about 50 seconds.

![Dashboard](docs/screenshots/dashboard.png)

### Quick start (needs only Docker)

```bash
git clone https://github.com/asmijain28/cloudledger.git
cd cloudledger
docker compose up --build
```

In a second terminal, load the demo data:

```bash
docker compose exec server node src/seed.js
```

Open **http://localhost:8080** and log in with **`demo@cloudledger.dev` / `Demo1234`**. To run it without Docker, see [Setup and installation](#5-setup-and-installation).

---

## Table of contents

1. [The problem](#1-the-problem)
2. [Features](#2-features)
3. [Technologies used](#3-technologies-used)
4. [Architecture](#4-architecture)
5. [Setup and installation](#5-setup-and-installation)
6. [Running the application](#6-running-the-application)
7. [Screenshots](#7-screenshots)
8. [AI development experience: Code0](#8-ai-development-experience-code0)
9. [Code0 tasks](#9-code0-tasks)
10. [Testing](#10-testing)
11. [Bugs found and fixed](#11-bugs-found-and-fixed)
12. [Known limitations and future work](#12-known-limitations-and-future-work)
13. [Deployment (free tier)](#13-deployment-free-tier)

---

## 1. The problem

Small teams and startups often:

- forget about running VMs, unattached disks or old test environments, and keep paying for them;
- cannot tell which project or service is driving the bill;
- only discover that they are over budget when the monthly invoice arrives.

CloudLedger answers three questions: **What are we spending? Where? Is anything wasted or over budget?**

## 2. Features

| Area | What it does |
|---|---|
| **Accounts** | Register and log in. Passwords are hashed with bcrypt, sessions use JWTs, and every user only ever sees their own data. |
| **Projects** | Create, edit and delete projects with a monthly budget. Each project shows spend, % of budget used and a status: *On track*, *Warning* (≥ 80%) or *Over budget* (≥ 100%). Deleting a project also deletes its resources. |
| **Resources** | Add, edit and delete cloud resources: provider (AWS / Azure / GCP), type (VM, storage, database, network, other), region, monthly cost, status (running / stopped), tags and last-active date. |
| **Search, filters, sorting, pagination** | Search by name, region or tag; filter by project, provider, type and status; sort by cost, name, date or last activity; 10 results per page. |
| **CSV import** | Upload a billing CSV. Every row is validated on its own: valid rows are imported and invalid rows are reported with their line number and reason. Also accepts common column names from the **FOCUS** billing standard (`ResourceName`, `ProviderName`, `ServiceCategory`, `RegionName`, `BilledCost`). |
| **Dashboard** | Total monthly spend, total budget, resource counts and potential savings; donut chart of spend by provider; bar chart of spend vs budget per project; budget alerts; list of idle resources. |
| **Idle detection** | A resource is flagged if it is **stopped but still billed** (e.g. disks, reserved IPs) or has **no activity for more than 30 days**. |
| **Validation and errors** | Checked in the browser for quick feedback, and checked again on the server with Zod. Every error returns the same JSON shape, with per-field messages shown next to the inputs. |

### Main user workflows

1. **Register → log in** → land on the dashboard.
2. **Create a project** with a monthly budget.
3. **Add resources** by hand, or **import a billing CSV**.
4. **Check the dashboard**: spend by provider and project, budget alerts, idle resources.
5. **Act on it**: filter the resource list, update or delete resources, adjust budgets.

## 3. Technologies used

| Layer | Technology |
|---|---|
| Database | **MongoDB** (MongoDB Atlas free tier), **Mongoose** ODM |
| Backend | **Node.js**, **Express.js** 4 |
| Frontend | **React** 19, **Vite**, **React Router**, **Axios**, **Recharts**, **react-hot-toast** |
| Auth & security | **jsonwebtoken** (JWT), **bcryptjs**, **helmet**, **cors**, **express-rate-limit** |
| Validation | **Zod** |
| File upload & CSV | **multer**, **csv-parse** |
| Testing | **Vitest**, **Supertest**, **mongodb-memory-server** |
| Code quality | **ESLint**, **Prettier**, **nodemon** |
| Free hosting | MongoDB Atlas (M0), Render (API), Vercel (frontend) |

## 4. Architecture

### Overview

```mermaid
flowchart LR
    subgraph Browser
      UI[React SPA<br/>pages, components,<br/>AuthContext, Axios]
    end
    subgraph Server[Express API]
      R[Routes] --> M[Middleware<br/>auth · validate · upload]
      M --> C[Controllers]
      C --> S[Services<br/>business logic]
      S --> MD[Mongoose models]
      EH[Central error handler]
    end
    DB[(MongoDB<br/>users · projects · resources)]
    UI -- "HTTPS + JSON<br/>Authorization: Bearer JWT" --> R
    MD --> DB
    C -. errors .-> EH
```

The backend is split into layers, each with one job:

| Layer | Responsibility | Example |
|---|---|---|
| **Routes** | Map a URL and HTTP method to middleware and a controller | `POST /api/projects` |
| **Middleware** | Run before the controller: authentication, validation, file upload | `protect`, `validate(schema)` |
| **Controllers** | Read the request, call a service, send the response | `res.status(201).json(...)` |
| **Services** | Business logic, independent of HTTP | budget status, idle detection, CSV import |
| **Models** | Data shape, rules and indexes | `Project`, `Resource`, `User` |

### What happens when a user adds a resource

1. The React form checks the input and calls `POST /api/resources` through the shared Axios instance.
2. An Axios **request interceptor** adds `Authorization: Bearer <token>`.
3. On the server, `protect` verifies the JWT and puts the user on `req.user` (401 if it is missing or invalid).
4. `validate(createResourceSchema)` checks the body with Zod (400 with per-field errors if invalid).
5. The controller calls the service. The service checks that the target project belongs to this user (404 if not) and saves the resource.
6. The API answers **201** with the new resource. The page shows a toast and reloads the list.
7. Any error thrown along the way reaches the **central error handler**, which returns `{ success: false, message, errors? }`.

### Data model

```mermaid
erDiagram
    USER ||--o{ PROJECT : owns
    PROJECT ||--o{ RESOURCE : contains
    USER ||--o{ RESOURCE : owns
    USER { string name  string email "unique"  string password "bcrypt hash" }
    PROJECT { string name "unique per owner"  string description  number monthlyBudget  ObjectId owner }
    RESOURCE { string name  enum provider  enum type  string region  number monthlyCost  enum status  array tags  date lastActiveAt  ObjectId project  ObjectId owner }
```

- Projects and resources **reference** their owner and project by ObjectId instead of being embedded, because the number of resources keeps growing and resources are queried on their own.
- **Indexes:** unique `email`; unique `{ owner, name }` on projects; `{ owner, project }` and `{ owner, provider }` on resources, because almost every query filters by owner.
- Each resource stores its `owner` directly, so queries are scoped to the user without a join.

### API reference

All routes start with `/api`. 🔒 = requires `Authorization: Bearer <token>`.

| Method | Endpoint | Description | Success |
|---|---|---|---|
| GET | `/health` | Health check | 200 |
| POST | `/auth/register` | Create an account → `{ user, token }` | 201 |
| POST | `/auth/login` | Log in → `{ user, token }` | 200 |
| GET 🔒 | `/auth/me` | Current user | 200 |
| GET 🔒 | `/projects` | List projects with `spent`, `resourceCount`, `usagePercent`, `status` | 200 |
| POST 🔒 | `/projects` | Create a project | 201 |
| GET 🔒 | `/projects/:id` | One project with budget info | 200 |
| PUT 🔒 | `/projects/:id` | Update a project | 200 |
| DELETE 🔒 | `/projects/:id` | Delete a project and its resources | 200 |
| GET 🔒 | `/resources` | List resources. Query: `page`, `limit` (≤ 100), `search`, `project`, `provider`, `type`, `status`, `sortBy` (`name`, `monthlyCost`, `createdAt`, `lastActiveAt`), `order` (`asc`/`desc`) | 200 |
| POST 🔒 | `/resources` | Create a resource | 201 |
| GET 🔒 | `/resources/:id` | One resource | 200 |
| PUT 🔒 | `/resources/:id` | Update a resource | 200 |
| DELETE 🔒 | `/resources/:id` | Delete a resource | 200 |
| POST 🔒 | `/resources/import` | `multipart/form-data` with `file` (CSV, ≤ 1 MB, ≤ 1000 rows) and optional `project` (default project id) → `{ totalRows, imported, failedCount, failed[] }` | 201 / 200 |
| GET 🔒 | `/analytics/summary` | Totals, spend by provider / type / project, alerts, idle resources, potential savings | 200 |

**Response shape**

```json
{ "success": true, "data": { } }
{ "success": false, "message": "Validation failed", "errors": [{ "field": "monthlyCost", "message": "Cost cannot be negative" }] }
```

**Status codes:** 400 invalid input or id · 401 not logged in / bad token · 404 not found or not yours · 409 duplicate (email, project name) · 429 too many login attempts · 500 unexpected error.

### Business rules

- **Budget status:** `usagePercent = spent / monthlyBudget × 100` → `OK` below 80%, `WARNING` from 80%, `OVER_BUDGET` from 100%. A zero budget with any spend counts as over budget (no division by zero).
- **Idle resource:** `STOPPED` with `monthlyCost > 0`, **or** `lastActiveAt` older than 30 days. *Potential savings* is the sum of the idle resources' monthly costs.
- **Dashboard totals** come from one MongoDB aggregation with `$facet` (totals, by provider, by type) plus a `$group` by project. Because `aggregate()` does not cast types the way `find()` does, the user id is converted to an `ObjectId` before `$match`.

### Folder structure

```
cloudledger/
├── server/
│   ├── src/
│   │   ├── config/db.js            # MongoDB connection
│   │   ├── models/                 # User, Project, Resource
│   │   ├── validators/             # Zod schemas
│   │   ├── middleware/             # auth, validate, validateId, upload, errorHandler
│   │   ├── services/               # auth, project, resource, analytics, import
│   │   ├── controllers/            # HTTP request/response handling
│   │   ├── routes/                 # URL → middleware → controller
│   │   ├── utils/                  # ApiError, asyncHandler, escapeRegex
│   │   ├── app.js                  # builds the Express app (imported by tests)
│   │   ├── server.js               # connects to MongoDB and starts listening
│   │   └── seed.js                 # demo data
│   ├── tests/                      # Vitest + Supertest
│   ├── sample-data/                # example CSV files
│   └── .env.example
├── client/
│   ├── src/
│   │   ├── api/                    # Axios instance + API functions
│   │   ├── context/AuthContext.jsx # logged-in user, login/logout
│   │   ├── routes/ProtectedRoute.jsx
│   │   ├── components/             # forms, modal, charts, badges, pagination…
│   │   ├── hooks/useDebounce.js
│   │   ├── pages/                  # Login, Register, Dashboard, Projects, Resources
│   │   └── utils/                  # formatting, error messages
│   ├── vercel.json                 # SPA routing on Vercel
│   └── .env.example
└── docs/screenshots/
```

## 5. Setup and installation

### Prerequisites

- **Node.js 20 or newer** and npm
- A **MongoDB** database: a free [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) M0 cluster, or MongoDB installed locally
- Git

### Steps

```bash
git clone https://github.com/asmijain28/cloudledger.git
cd cloudledger
```

**Backend**

```bash
cd server
npm install
cp .env.example .env        # Windows: copy .env.example .env
```

Edit `server/.env`:

| Variable | Example | Purpose |
|---|---|---|
| `PORT` | `5000` | API port |
| `MONGO_URI` | `mongodb+srv://USER:PASS@cluster0.xxxx.mongodb.net/cloudledger?retryWrites=true&w=majority` | Database connection. `cloudledger` before the `?` is the database name. |
| `JWT_SECRET` | a long random string | Signs login tokens. Keep it secret. |
| `JWT_EXPIRES_IN` | `1d` | How long a login lasts |
| `CLIENT_URL` | `http://localhost:5173` | Frontend origin(s) allowed by CORS, comma-separated |

Generate a strong secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

**Frontend**

```bash
cd ../client
npm install
cp .env.example .env        # optional for local development
```

`VITE_API_URL` defaults to `/api`. In development, Vite forwards `/api` to `http://localhost:5000`, so no CORS setup is needed locally. `VITE_CURRENCY` sets the currency shown (default `USD`).

## 6. Running the application

Use two terminals.

```bash
# Terminal 1 – API on http://localhost:5000
cd server
npm run dev
```

```bash
# Terminal 2 – React app on http://localhost:5173
cd client
npm run dev
```

Open **http://localhost:5173**.

**Optional demo data:**

```bash
cd server
npm run seed
```

Then log in with **`demo@cloudledger.dev` / `Demo1234`**. Re-running the seed only resets the demo account.

**Try the CSV import** with the files in [`server/sample-data/`](server/sample-data):
- `sample-billing.csv` includes two deliberately broken rows, to show the per-line error report;
- `focus-sample.csv` uses FOCUS column names. Choose a default project when importing it.

**Other commands**

| Where | Command | What it does |
|---|---|---|
| server | `npm test` | Run the API test suite |
| server | `npm run lint` | ESLint |
| server | `npm run format` | Prettier |
| server | `npm start` | Production start (no auto-reload) |
| client | `npm run build` | Production build into `client/dist` |
| client | `npm run lint` | ESLint |

### Run everything with Docker (one command)

With Docker installed, this starts MongoDB, the API and the built frontend (served by nginx, which also forwards `/api` to the API):

```bash
docker compose up --build
```

Open **http://localhost:8080**. Data is kept in a Docker volume between runs. To load the demo account, run `docker compose exec server node src/seed.js`. Outside local use, set a real secret first: `JWT_SECRET=$(openssl rand -hex 48) docker compose up --build`.

## 7. Screenshots

| | |
|---|---|
| **Login** ![Login](docs/screenshots/login.png) | **Dashboard** ![Dashboard](docs/screenshots/dashboard.png) |
| **Projects with budget status** ![Projects](docs/screenshots/projects.png) | **Resources: search, filters, sorting, pagination** ![Resources](docs/screenshots/resources.png) |
| **Add / edit resource** ![Add resource](docs/screenshots/add-resource.png) | **CSV import with per-line error report** ![CSV import](docs/screenshots/csv-import.png) |

## 8. AI development experience: Code0

I used the **Code0 (CodeZero) VS Code extension** (OpenRouter, free model, "asks first" mode) to understand the codebase, review it for security issues, make a fix, and improve test coverage. My rule was: **every Code0 claim gets checked against the code, by running it, or with a test before I accept it.** The full log with prompts and results is in [`CODE0_LOG.md`](CODE0_LOG.md).

**How Code0 helped**
- **Understanding the code:** it traced a request through middleware, controller and service, and explained the dashboard aggregation, which gave me a fast map of the codebase.
- **Security review:** it found real gaps, such as no startup check for `JWT_SECRET`, no token revocation, and one rate limiter shared by login and register.
- **Fixing:** it made a small, reviewable edit to `server.js` so the server refuses to start without a strong secret.
- **Testing:** it listed about 11 untested CSV import edge cases and proposed a test for the row limit.

**Where Code0 was wrong, and how I caught it**
- It said CORS returns **403** for disallowed origins. Testing showed the server returns 200 without the CORS header; the browser does the blocking.
- It merged two separate aggregation pipelines into one and claimed `find()` would break without the ObjectId conversion. An experiment showed Mongoose **casts `find()` filters but not `aggregate()` pipelines**: with a string id, dashboard totals dropped to 0 while `find()`-based data still worked.
- One proposed edit would have inserted a **duplicate copy of `server.js`**. I rejected it, confirmed with `git diff` that nothing had changed, and asked for a minimal edit.
- It reported **"Test added"** when no file had changed. `git status` was clean, so I added its test myself and strengthened it to also check the error message.
- It rated a configuration issue "High" severity and said the server "crashed" without the secret. In testing, the server started and only login (500) and `/me` (401) failed.

**What I learned:** Code0 is good at quickly mapping a codebase and suggesting things to check, but its explanations mix up details and overstate severity, and it can claim changes it never made. Verifying with `git diff`, tests, Thunder Client and small experiments, including deliberately breaking code to confirm a test fails, made the work reliable.

## 9. Code0 tasks

| # | Task | What Code0 did | What I verified / changed | Result |
|---|---|---|---|---|
| 1 | **Trace `POST /api/resources`** | Mapped middleware → `protect` → `validate` → controller → service, with a status-code table | Tested 201/400/401/404/413 in Thunder Client and PowerShell. Corrected: CORS doesn't return 403; >1 MB is 413, not 400; invalid ids are rejected by Zod before Mongoose; this route can't return 409 | Accurate understanding of the request path |
| 2 | **Security review of authentication** | Six findings, including no `JWT_SECRET` startup check and no token revocation | Tested each finding; downgraded severity where overstated; found two issues it missed (spoofable `X-Forwarded-For` with `trust proxy`, timing-based email enumeration); rejected a duplicate-file edit | `fix: refuse to start when JWT_SECRET is missing or too short` |
| 3 | **Explain the analytics aggregation** | Stage-by-stage explanation of `$match` → `$facet` | Found it merged two pipelines; proved with an experiment (string id → totals 0, `find()` still works, analytics test fails) that only `aggregate()` needs the cast | Can explain the pipeline and Mongoose casting |
| 4 | **Untested CSV import edge cases** | Listed ~11 gaps; proposed a 1001-row test | Noticed it said "added" but `git status` was clean; added the test myself with a stronger message check; mutation test (`MAX_ROWS = 5000` → test fails) | `test: add CSV import row-limit test` (42 tests) |

Full details of each task, including the prompts used, are in [`CODE0_LOG.md`](CODE0_LOG.md).

## 10. Testing

The API has **42 automated tests** (Vitest + Supertest) in [`server/tests/`](server/tests).

```bash
cd server
npm test
```

By default the tests start a throwaway **in-memory MongoDB** (`mongodb-memory-server`); the first run downloads the MongoDB binary. To use an existing MongoDB server instead, set `MONGO_TEST_URI`:

```bash
MONGO_TEST_URI=mongodb://127.0.0.1:27017 npm test
```

Each test file uses its own database, which is emptied after every test and dropped at the end. Never point `MONGO_TEST_URI` at a database with real data.

| File | What it covers |
|---|---|
| `auth.test.js` | Register, password stored as a bcrypt hash, duplicate email (409), per-field validation errors (400), login, same 401 message for wrong password and unknown email, `/me` with and without a valid token |
| `projects.test.js` | Auth required, create and check the database, negative budget (400), duplicate name for one user (409) but allowed across users, spend and status in the list, **users cannot read, update or delete each other's projects (404)**, invalid id (400), update, cascade delete of resources |
| `resources.test.js` | Create with normalised provider, type and tags; invalid enum and negative cost; no adding to another user's project; update, empty update (400), delete; pagination and sorting; filters; search on name and tags with regex characters treated literally; limit out of range; no leaking between users |
| `analytics.test.js` | Unit tests for `budgetStatus` (thresholds, zero budget) and `idleReason`; summary totals checked against hand-calculated values; a new user sees zeros |
| `import.test.js` | Valid and invalid rows with line numbers; FOCUS column names; non-CSV, missing and empty files; another user's default project; more than 1000 rows rejected with nothing inserted |

**Continuous integration:** every push and pull request runs [GitHub Actions](.github/workflows/ci.yml): server lint and the full test suite, client lint and production build, and a Docker image build.

**Checking the tests would catch real bugs:** removing the `owner` filter from the project lookup on purpose makes the two cross-user tests fail.

**Manual end-to-end check (browser):** register → empty-state dashboard → create projects → duplicate name error → form validation → add, edit and delete resources → CSV import report → search, filter and sort → dashboard totals checked by hand → delete a project with its resources → mobile layout.

## 11. Bugs found and fixed

| Bug | How it was found | Fix |
|---|---|---|
| Creating a project with a name you already used returned **"owner already exists"** | Manual browser test | The unique index is on `{ owner, name }` and the error handler reported the first key. It now skips `owner` and returns `A record with this name already exists`, with a field error on `name`. A test covers it. |
| The test suite **hung and then timed out** under Jest | Running the tests | Jest's module sandbox clashes with the BSON library used by the latest MongoDB driver ("Missing required sub-document 'driver' in the client metadata"). The suite was moved to **Vitest**, which keeps the same `describe` / `it` / `expect` syntax. |
| Password hashing hook written in the old `next()` style | Checking against the installed Mongoose 9 | Mongoose 9 no longer passes `next` to async hooks. The `pre('save')` hook is now a plain `async` function. |
| Deprecation warning from `express-rate-limit` | Server log | Switched to the named `rateLimit` export. |
| The server started even when `JWT_SECRET` was missing, so login failed later with a 500 | Code0 security review, confirmed by testing | `server.js` now refuses to start if the secret is missing or shorter than 32 characters. |
| Refreshing `/projects` on Vercel would show a 404 | Deployment review | Added `client/vercel.json` so every path serves `index.html` and React Router handles it. |

## 12. Known limitations and future work

| Limitation | Possible improvement |
|---|---|
| No live connection to AWS / Azure / GCP. Costs come from manual entry or CSV import, which keeps the project free and needs no cloud credentials. | Provider adapters (e.g. AWS Cost Explorer with a read-only IAM role) behind the existing service layer, run as a scheduled job. |
| Idle detection is rule-based (status + last-active date). | Use real utilisation metrics (CPU, network) from the providers. |
| The JWT is stored in `localStorage`, which an XSS bug could read. | httpOnly cookies with short-lived access tokens and refresh tokens. |
| Tokens can't be revoked before they expire. | Add a `tokenVersion` field on the user, include it in the JWT, and increment it on logout or password change. |
| Login and register share one per-IP rate limiter; there's no per-account lockout. | Separate limiters, and careful per-account throttling (lockouts can be abused to lock users out). |
| `trust proxy` is always on, so without a proxy in front a client can fake `X-Forwarded-For` to avoid the rate limit. | Enable it only through a `TRUST_PROXY` setting on hosts like Render. |
| Unknown emails get a faster login response (bcrypt is skipped), which can reveal registered emails through timing. | Compare against a dummy hash when the user isn't found. |
| Only `/api/auth` routes are rate-limited. | Add a general rate limit for the other API routes. |
| Costs are a single monthly figure; there is no history. | Store monthly snapshots and show cost trends over time. |
| Alerts appear only inside the app. | Email or Slack notifications. |
| One user per project; no teams or roles. | Organisations with roles (admin / viewer). |
| Not deployed publicly; it runs locally with one Docker command. If hosted on Render's free tier, the API sleeps when idle and the first request can take 30–60 seconds. | Paid instance or a keep-alive ping. |
| Frontend has no automated tests; it was tested manually. | React Testing Library and Playwright end-to-end tests. |

## 13. Deployment (free tier)

The app is not hosted publicly; the [quick start](#quick-start-needs-only-docker) runs it locally. These steps deploy it on free hosting services if needed.

**1. Database: MongoDB Atlas**
1. Create a free **M0** cluster and a database user.
2. *Network Access* → allow `0.0.0.0/0` (Render's IP addresses change).
3. Copy the connection string and add `/cloudledger` before the `?`.

**2. API: Render**
1. *New* → *Web Service* → connect this GitHub repository.
2. **Root directory:** `server` · **Build command:** `npm install` · **Start command:** `npm start` · **Instance type:** Free.
3. Environment variables: `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN=1d`, `NODE_ENV=production`, and `CLIENT_URL` (your Vercel URL, added after step 3).
4. Check `https://<your-api>.onrender.com/api/health`.

**3. Frontend: Vercel**
1. *Add New Project* → import this repository → **Root directory:** `client` (framework preset: Vite).
2. Environment variable: `VITE_API_URL=https://<your-api>.onrender.com/api`.
3. Deploy, then put the Vercel URL into `CLIENT_URL` on Render and redeploy the API.


---

Built as a practical full-stack MERN assignment.
