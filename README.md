# ParkSmart – Smart Parking Reservation System (MERN)

Customers search facilities, see **time-window** availability, reserve slots (booking reference + QR), staff check vehicles in/out, and fees are computed **server-side**. Admin configures facilities, slots, rate plans; dashboards show occupancy and revenue.

## Run locally (Windows / Mac / Linux)
**Prerequisites:** Node.js 18+ (https://nodejs.org) and MongoDB — either MongoDB Community running locally, or a free MongoDB Atlas cluster.

1. Unzip, open a terminal in the `parksmart` folder.
2. **Backend**
   ```
   cd backend
   npm install
   ```
   Edit `backend/.env` (already created from `.env.example`):
   - `MONGO_URI` – already set to your MongoDB Atlas cluster (`mongodb+srv://...`, database `parksmart`). Special characters in the password must be URL-encoded (`@` → `%40`). For local MongoDB use `mongodb://127.0.0.1:27017/parksmart`.
   - `JWT_SECRET` – already set to a random string
   - In **Atlas → Network Access**, add your current IP (or `0.0.0.0/0` for testing), otherwise the connection times out.
   ```
   npm run check-db  # verifies the Atlas connection
   npm run seed      # sample facilities, slots, rates, users
   npm run dev       # API on http://localhost:5000  (or: npm start)
   ```
3. **Frontend** (new terminal)
   ```
   cd frontend
   npm install
   npm run dev       # http://localhost:5173
   ```
4. Open http://localhost:5173 — demo logins (password `Password@123`):
   `customer@parksmart.com`, `staff@parksmart.com`, `admin@parksmart.com`

Fee tests: `cd backend && npm test`

## Demo flow
Admin: create facility/slots/rates → Customer: add vehicle, pick date/time, reserve (QR shown in My bookings) → try overlapping booking (rejected 409) → Staff: enter reference, Check in → Check out (itemised fee) → Dashboard.

## Key design points
- Intervals are `[start, end)`; conflict = `existing.start < new.end AND existing.end > new.start` (active statuses only). Back-to-back bookings are allowed.
- Booking creation runs under a per-facility lock with a conflict re-check right before insert. This is safe for a single server instance; for multiple instances use MongoDB transactions (Atlas/replica set).
- Fee = flat first hour + each additional *started* hour, after deducting grace minutes; min charge and daily cap supported. Example: 10:05–12:20, 10-min grace → 125 billable min → ₹30 + 2×₹20 = ₹70. Rate-plan snapshot is stored on each session.
- Roles: customers see only their own bookings/vehicles; staff only their assigned facilities; staff slot changes and fee overrides need a reason and are audit-logged.
- No-show sweep runs every minute (`NOSHOW_GRACE_MIN`, default 30).
- Simplifications: payment recorded on the session (cash/demo); passwords use `bcryptjs`; Socket.IO not included (dashboard auto-refreshes every 15 s).

## API (all under /api)
`POST auth/register|login`, `GET|PATCH users/me`, `GET|POST vehicles`, `GET|POST facilities`, `GET|PATCH facilities/:id`, `GET|POST facilities/:id/slots`, `PATCH slots/:id/status`, `GET facilities/:id/availability?start&end&category`, `POST reservations`, `GET reservations/my`, `GET reservations/ref/:ref`, `PATCH reservations/:id` (cancel), `POST reservations/:id/check-in|check-out`, `GET sessions/open`, `GET sessions/:id/receipt`, `GET|POST rate-plans`, `GET dashboard/summary`, `GET admin/audit-logs`, `POST admin/staff`.
Errors are JSON `{ "message": "..." }` with proper status codes.

## Deployment
1. **Database:** MongoDB Atlas free cluster → create user, allow network access, copy connection string.
2. **Backend (Render/Railway):** root `backend`, build `npm install`, start `npm start`. Env vars: `MONGO_URI`, `JWT_SECRET`, `CLIENT_URL` (your frontend URL), run `npm run seed` once.
3. **Frontend (Vercel/Netlify):** root `frontend`, build `npm run build`, output `dist`. Env var `VITE_API_URL=https://<your-backend>/api`. Add an SPA rewrite of all routes to `/index.html`.

## Troubleshooting MongoDB Atlas
- **`querySrv ECONNREFUSED`** – your DNS refuses SRV lookups. The app first tries public DNS (`DNS_SERVERS` in `backend/.env`), then automatically falls back to resolving over HTTPS (DNS-over-HTTPS). If it still fails (e.g. a firewall blocks port 53), try a phone hotspot, or in Atlas click **Connect → Drivers** and choose the older *"I'm using driver version 2.2.12 or earlier / non-SRV"* style (standard `mongodb://host1:27017,host2:27017,host3:27017/parksmart?ssl=true&replicaSet=...&authSource=admin`) string and paste it as `MONGO_URI`.
- **Timeout / server selection error** – add your IP in Atlas → Network Access.
- **Authentication failed** – check user/password; URL-encode special characters.

## UI notes
Parking-lot look (asphalt, painted bay lines, parking-sign blue). The facility page has a top-down **bay view** (`frontend/src/components/SlotMap.jsx`): free bays show a "P", taken bays show a car that drives in, your selected bay shows a yellow car, out-of-service bays are hatched. Staff/admin get a **Live bay view** on the Dashboard. Pure CSS animation, no extra packages; `prefers-reduced-motion` is respected.
