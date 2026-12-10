# Camp Overthrow booking app

Next.js site + front desk admin. Google Sheets is the database. Hosted on Vercel.

- Public site `/`: schedule, rates, map, and a 3-step booking form (1-on-1 or group class).
- Front desk `/admin`: password login. Confirm/cancel bookings, mark paid, reschedule, add walk-ins, edit the class schedule and rates.
- Google Sheet: tabs `Bookings`, `Schedule`, `Rates` are created automatically on first use.

## 1. Google setup (10 minutes)
1. Go to console.cloud.google.com, create a project, and enable the **Google Sheets API**.
2. IAM & Admin > Service Accounts > Create. Open it > Keys > Add key > JSON. Download the file.
3. Create a new Google Sheet (any name). Click **Share** and add the service account email
   (`client_email` in the JSON) as **Editor**.
4. Copy the Sheet ID from its URL: `docs.google.com/spreadsheets/d/<THIS PART>/edit`.

## 2. Deploy to Vercel
1. Push this folder to a GitHub repo, then Vercel > Add New Project > import it.
2. Add these Environment Variables (see `.env.example`):
   - `GOOGLE_SHEET_ID`
   - `GOOGLE_SERVICE_ACCOUNT_EMAIL` (`client_email` from the JSON)
   - `GOOGLE_PRIVATE_KEY` (`private_key` from the JSON, paste it whole including the BEGIN/END lines; `\n` is fine)
   - `ADMIN_PASSWORD` (front desk login)
   - `SESSION_SECRET` (any long random string)
3. Deploy. Open `/admin`, log in, and the tabs appear in your Sheet automatically.

## Run locally
```
npm install
cp .env.example .env.local   # fill it in
npm run dev
```

## Customising
- Address, promos, hours, session lengths, closed days, gallery images: `lib/config.js`
- Class times and prices: edit in `/admin` (or directly in the Sheet).
- More photos: drop files in `public/images/` and add them to `GALLERY` in `lib/config.js`.

## Notes
- Bookings arrive as **Pending** until the front desk confirms them.
- 1-on-1 slots can't overlap (`PRIVATE.capacity` = 1 coach at a time; raise it if you have more coaches).
- Two people submitting the same slot at the same second could both get through. Rare at this scale; the admin page shows it.
- The public page refreshes class/rate data every 60 seconds.
