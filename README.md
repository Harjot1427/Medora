# Medora — Clinic & Hospital Management System

Medora is a responsive, full-stack MERN clinic operations workspace. It includes a REST API, MongoDB models, JWT cookie authentication, role-based access, demo data, and a React/Vite frontend.

> This is an educational/demo application using fictional sample records. Do not import real patient data or deploy it into clinical production until appropriate security, privacy, access-control, audit, backup, monitoring, and regulatory reviews have been completed.

## 1. Requirements

- Node.js **22 LTS or newer** and npm
- MongoDB Community Server 7+ running locally, or a MongoDB Atlas database
- Two terminal windows (VS Code integrated terminal works)

## 2. Extract and open

Extract the project ZIP, then open the `medora` folder in VS Code. The directory contains separate `client` and `server` projects.

### Install dependencies

**Terminal 1:**

```powershell
cd server
npm ci
Copy-Item .env.example .env
```

On macOS / Linux, replace the last command with `cp .env.example .env`.

Open `server/.env` and configure:

```dotenv
PORT=5000
MONGODB_URI=mongodb://127.0.0.1:27017/medora
JWT_SECRET=replace-with-your-own-long-random-secret
CLIENT_ORIGIN=http://localhost:5173
REGISTRATION_CODE=replace-with-your-own-staff-code
NODE_ENV=development
CLINIC_TIMEZONE=Asia/Kolkata
```

Generate a strong JWT secret from the terminal:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Paste the result into `JWT_SECRET` (minimum 32 characters). Keep this and the staff registration code private.

### Set up MongoDB

**Option A — Local MongoDB on Windows**

1. Install MongoDB Community Server from https://www.mongodb.com/try/download/community.
2. During installation, choose to install MongoDB as a Windows Service.
3. Open **Services** (search for `services.msc`) and ensure MongoDB Server is running. Alternatively, if MongoDB is installed as a service, run `net start MongoDB` from an Administrator terminal.
4. Keep the default local `MONGODB_URI` as shown above. MongoDB Compass is optional.

**Option B — MongoDB Atlas**

1. Create a database cluster at https://www.mongodb.com/atlas.
2. Create a database user and password (not your Atlas account password).
3. Add your current IP to the cluster's Network Access rules. Do not open network access to everyone.
4. In the cluster's Connect menu, select Drivers and copy the connection string.
5. Set `MONGODB_URI` in `server/.env` to the connection string, replacing the password placeholder and specifying the `medora` database, e.g.:

```dotenv
MONGODB_URI=mongodb+srv://YOUR_DB_USER:YOUR_ENCODED_PASSWORD@YOUR_CLUSTER.mongodb.net/medora?retryWrites=true&w=majority
```

Percent-encode reserved characters in the database password. Do not commit `.env`.

### Seed demo data

With MongoDB running, from the `server` folder:

```powershell
npm run seed
```

The seeder creates 40 fictional patients, 10 doctors, appointments covering the past 30 days and the next seven days, 12 medicine records, invoices, eight lab orders, four staff accounts and internal messages. The timeline is relative to today's date.

The seed command will not overwrite a database that already has users. **Only for a disposable demo database**, use `npm run seed -- --reset` to delete all Medora collection records and recreate demos. Never run reset against a real clinic database or another project.

### Start the API

```powershell
npm run dev
```

The API runs at http://localhost:5000/api. Verify with http://localhost:5000/api/health.

**Terminal 2:** open a second terminal from the project root.

```powershell
cd client
npm ci
npm run dev
```

Open **http://localhost:5173**. The Vite development proxy sends all `/api` requests to port 5000. If you change the backend port, also update `client/vite.config.js`. If Vite changes its port, set `CLIENT_ORIGIN` in `server/.env` to the new exact URL and restart the API. Use localhost consistently (do not mix with 127.0.0.1 in browser URLs).

## 3. Demo login accounts

| Role | Email | Password |
|---|---|---|
| Admin | admin@medora.com | admin123 |
| Doctor | doctor@medora.com | admin123 |
| Receptionist | reception@medora.com | admin123 |

The login page includes a **Fill demo** button for convenience. The accounts are deliberately easy to use locally; replace all demo passwords before deployment. Open Settings → Password to change your password.

Registration is invitation-code protected and always creates a **Receptionist** account; the registration form never accepts an elevated role. Administrators can create Doctor/Admin/Receptionist accounts via Settings → Staff. Doctor directory records and login accounts are distinct; optional backend `userId` links a directory record to a Doctor account.

## 4. Modules and permissions

| Module | Admin | Doctor | Receptionist |
|---|---|---|---|
| Overview | Full | Clinical KPIs (no revenue) | Full |
| Appointments | Read/create/update/delete | Read, update status and notes | Read/create/update/cancel |
| Patients | Full CRUD, prescriptions | Read/history, add prescriptions | Read/create/update/history |
| Doctors & staff | Full CRUD, account creation | Read | Read |
| Pharmacy | Full CRUD | Read | Read/create/update |
| Lab & diagnostics | Full CRUD, reports | Read/create/update/report | Read/create/update/report |
| Billing | Full CRUD, print | Patient history billing summary only | Read/create/update/print |
| Messages | Staff chat | Staff chat | Staff chat |
| Settings | Account, password, clinic, staff | Account and password | Account and password |

Appointments prevent a duplicate doctor/date/time slot via a unique MongoDB index. Cancellation releases the slot; rebooking and rescheduling check doctor status and availability days. Referenced patients and doctors cannot be deleted while linked records exist. Invoices calculate totals on the server, link appointments to the correct patient, and record payment dates; payment/overdue status is managed by staff. Bed availability is a clinic-level capacity setting, not a ward-admission module. Lab notes are downloadable as a text report for completed orders. Messaging uses a five-second polling interval for the selected conversation.

## 5. REST API

All routes start with `/api`. Authentication uses an HttpOnly JWT cookie, not local storage. Protected routes return HTTP 401 without a session, 403 without role permissions, 400 on invalid payloads, 404 for missing records, and 409 for conflicts.

| Method | Path | Purpose |
|---|---|---|
| GET | /health | Health check |
| POST | /auth/login | Sign in |
| POST | /auth/register | Staff registration |
| POST | /auth/logout | Clear session cookie |
| GET | /auth/me | Current account |
| PATCH | /auth/account | Profile/password update |
| GET/PATCH | /auth/clinic | Read/update clinic settings |
| POST | /auth/staff | Admin creates staff login |
| GET | /dashboard?range=7D | KPIs, chart data, today's appointments |
| GET | /appointment-counts | Status counts |
| GET | /summary/:type | Pharmacy, billing, lab and doctor summaries |
| GET | /notifications | Current action alerts |
| GET | /search?q=... | Global patient/doctor/medicine search |
| GET | /staff | Contact directory |
| GET | /messages | Conversation list |
| GET/POST | /messages/:id | Read/send message to staff member |
| GET | /patients/:id/history | Patient profile and history |
| POST | /patients/:id/prescriptions | Record a prescription |

CRUD collections: `/appointments`, `/patients`, `/doctors`, `/pharmacy`, `/billing`, `/lab`. List routes accept `q`, `page`, `limit`, and resource-specific filters. GET by ID, POST, PATCH by ID, and DELETE by ID are permission-controlled. List responses have `data`, `total`, `page`, and `pages` properties.

## 6. Test and build

To run automated REST smoke tests, start the API against a **seeded disposable** database. In a second terminal in the server folder:

```powershell
$env:TEST_API_URL="http://localhost:5000/api"
npm test
```

On macOS/Linux: `TEST_API_URL=http://localhost:5000/api npm test`. The test suite creates and cleans up temporary records (a test chat remains in the demo database). It verifies server authentication, authorization, input validation, CRUD, search, chart data, duplicate time slot protection, invoice totals, lab status, messaging, origin checks, and logout.

Build the frontend:

```powershell
cd client
npm run build
```

The production React bundle is generated into `client/dist`. `npm run preview` previews the static bundle; configure an API reverse proxy for that preview or production host.

## 7. Deployment notes

For production, serve the Vite `dist` files through a web server with history fallback to `index.html`, and reverse-proxy requests under `/api` to the Express service on the **same HTTPS origin**. Set `CLIENT_ORIGIN` to the exact public HTTPS origin, `NODE_ENV=production`, a strong unique JWT secret, and a private Atlas URI. Secure cookies are required in production. Do not seed public systems with demo credentials. Update dependency versions, configure HTTPS and a deployment-specific CSP, use encrypted databases/backups, audit staff access, and add clinical-grade tenant/patient-level authorization and data retention safeguards. This project is a single-clinic staff operations demo; not a certified or production-hardened electronic health record.

## 8. Structure

```
medora/
├── client/
│   ├── src/
│   │   ├── App.jsx
│   │   ├── Dashboard.jsx
│   │   ├── AuthPage.jsx
│   │   ├── Resources.jsx
│   │   ├── ResourceForm.jsx
│   │   ├── PatientProfile.jsx
│   │   ├── Messages.jsx
│   │   ├── Settings.jsx
│   │   ├── components.jsx
│   │   ├── context.jsx
│   │   ├── api.js
│   │   └── styles.css
│   ├── package.json
│   └── vite.config.js
├── server/
│   ├── src/
│   │   ├── models/
│   │   ├── controllers/
│   │   ├── routes/
│   │   ├── middleware/
│   │   ├── app.js
│   │   ├── index.js
│   │   └── seed.js
│   ├── test/api.test.js
│   ├── .env.example
│   └── package.json
└── README.md
```

The visual design uses white cards, medical blue, restrained clinical greens and amber, responsive sidebar navigation, Inter, Recharts, Lucide icons, avatar initials, status pills and tabular data. All artwork and styling are original to this implementation.

## 9. Verification

The final project was built successfully with Vite and exercised against a real temporary MongoDB 7 database. All 13 Node test-runner checks passed. Browser smoke checks covered seeded admin sign-in, opening all management sections, adding and searching a patient, opening the patient profile, submitting a new appointment, the notification dropdown, and the mobile navigation at 390 px with no page-level JavaScript errors or horizontal page overflow. The intentionally horizontally scrollable data tables remain usable on narrow screens.
