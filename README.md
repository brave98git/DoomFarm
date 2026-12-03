# DoomFarm

DoomFarm is an Expo React Native app for farm records, equipment rentals and agriculture scheme tracking in India. The same code runs on Android, iOS and the web. English, Hindi and Marathi are available in the language selector and profile. User-entered records retain their original language.

## Run locally

Use Node 22 or later with npm. Install dependencies with `npm ci`. The project’s public Supabase URL and publishable key are configured in the ignored `.env.local`. On another machine, copy `.env.example` to `.env.local` and supply the publishable key.

| Command | Result |
| --- | --- |
| `npm run web` | Local browser preview |
| `npm start` | Expo development server with device connection options |
| `npm run android` | Android emulator or connected device |
| `npm run ios` | iOS simulator on macOS |
| `npm run build` | Static web export in `dist/` |
| `npm test` | Playwright workflow tests. Windows uses Edge. On other systems install Playwright Chromium first. |

The sample workspace opens on first launch. Its records live on that device and carry a **Sample data** label. Open **Profile → Sign in** to access the connected workspace. New accounts start with empty operational records and the official scheme catalogue.

Accounts and records sync through the backend sync service. For devices on the same Wi-Fi network, run the backend on the development computer and set `EXPO_PUBLIC_SYNC_URL` to that computer's LAN address, such as `http://192.168.1.20:8787`, before building the mobile app. The service listens on all network interfaces by default. The computer firewall must allow TCP port 8787.

## User flows

- **Farmer** registers with a phone OTP, maintains personal farmer and crop records, searches nearby equipment, requests a rental, bookmarks schemes and tracks applications.
- **Equipment owner** registers equipment, attaches photographs, logs service and fuel details, publishes a rate, manages bookings for owned equipment and records payments.
- **Rental operator** manages a portfolio of equipment, customer bookings and associated farm records under the operator’s account. The calendar shows reserved dates. Receipts include deposits separately from rental income.
- **Administrator** reviews operational records and the audit log, and maintains the verified scheme catalogue. A trusted database administrator assigns this role to an existing verified profile using its user UUID. Client registration offers the three operational roles.
- **Reporting** summarizes transactions, rental receipts, maintenance expenses, outstanding payments and equipment utilization. The web PDF action opens the browser print dialog. Choose Save as PDF. Native clients share the generated file.

On wide displays, the navigation sidebar stays visible. Narrow displays use a menu drawer, wrapping summary cards and stacked charts. Record forms and details open in accessible scrollable dialogs.

## Supabase structure and API

Apply the SQL migrations in numeric order once per new project. The supplied project already has the DoomFarm migrations. Hosted PostgreSQL credentials belong in a database administration tool. Mobile clients use the publishable key and an authenticated user session.

| Resource | Responsibility |
| --- | --- |
| `auth.users`, `df_profiles` | Phone identity, protected role, display name, language and notification consent |
| `df_records` | Typed farmer, crop, equipment, booking, transaction, scheme, application and notification records. Each row has an ID, owner, structured JSON payload, version and update time. |
| `df_operations` | Idempotency keys for replaying offline writes |
| `df_audit` | Server-written record change history |
| `df_deliveries` | Private delivery queue, retry leases and provider message identifiers |
| `doomfarm-files` | Private, owner-scoped photos and documents with short-lived signed URLs. Listed equipment photos can be viewed by authenticated renters. |

Crop and transaction records refer to farmer IDs, bookings refer to equipment IDs, and applications refer to scheme IDs. The database validates related records, booking dates, prices, overlapping reservations and ownership. Rental payment changes produce dated ledger entries. Booking approval locks the equipment row while checking overlapping reservations.

| Client operation | API |
| --- | --- |
| Request/verify a phone OTP | Supabase Auth `signInWithOtp` and `verifyOtp` |
| Create/update own profile | `POST /rest/v1/rpc/df_profile` |
| Read scoped records and audit history | `GET /rest/v1/df_records`, `/df_audit` with the user JWT |
| Read rental listings and reservations | `POST /rest/v1/rpc/df_listings` and `df_reserved`. These omit private customer and maintenance details. |
| Create/update records | `POST /rest/v1/rpc/df_save` with record UUID, kind, payload, expected version and operation UUID |
| Upload or view attachments | Supabase Storage upload and signed URL APIs |
| Generate alerts and process deliveries | Service-role-only `df_deadlines`, `df_claim_alerts` and `df_mark_sent` |

## Offline entry and backups

The app persists a workspace per account and retries pending operations on reconnect and periodically while open. Attachments are staged on the device before upload. The server checks versions and deduplicates operations. Private data is cleared on sign-out after pending changes synchronize. The Profile backup action exports a JSON snapshot. Uploaded live attachments appear as private storage references. Back up the Supabase storage bucket alongside the PostgreSQL database to preserve the files.

## Phone authentication and message delivery

Enable Phone authentication in the Supabase dashboard and configure a working SMS provider. The supplied project reported Phone disabled during integration. A Twilio provider name in public settings does not confirm delivery credentials.

In-app booking, scheme and application events are written by the database. The server-side worker also generates deadline reminders for bookmarked schemes. To deliver SMS and WhatsApp alerts, configure the following secrets on a trusted Node worker and schedule `node server/notify.mjs` every minute. These variables must stay outside Expo public configuration.

- `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`
- `TWILIO_ACCOUNT_SID` and `TWILIO_AUTH_TOKEN`
- `TWILIO_SMS_FROM` for the configured SMS sender
- `TWILIO_WHATSAPP_FROM` for the approved WhatsApp sender, including the WhatsApp prefix
- `TWILIO_WHATSAPP_CONTENT_SID` for an approved template accepting notification title and body as variables 1 and 2

Recipients opt in separately for each channel. A worker claims up to 20 jobs per run, uses a ten-minute lease and retries up to six attempts. Provider acceptance is recorded with its message ID. A provider acceptance followed by a lost acknowledgement can cause a repeat notification. Monitor unsent jobs and provider delivery reports. OTP delivery uses Supabase Auth independently of this worker.

Online and cash payments are bookkeeping entries. The app records amounts paid and generates receipts. Connecting a payment gateway for collecting funds is a separate integration.

## Government information

The catalogue contains PM-KISAN and Maharashtra’s Namo Shetkari Mahasanman Nidhi. Each entry includes the official reference and verification date. The app leaves unspecified dates and unverified independent application links empty. Application status records are the farmer’s own tracking entries.

- PM-KISAN eligibility, benefit and application route. [West Bengal Department of Agriculture](https://agriculture.wb.gov.in/pm-krishak-samman-nidhi-pm-kisan-)
- Namo Shetkari Mahasanman Nidhi establishment and eligibility. [Maharashtra government resolution](https://gr.maharashtra.gov.in/Site/Upload/Government%20Resolutions/Marathi/202306151745513101.pdf)

## Verification

`test/database.sql` creates temporary test identities inside a transaction, checks role isolation, public listing visibility, booking totals, idempotency and reservation conflicts, then rolls back. Run it with `psql -v ON_ERROR_STOP=1 -f test/database.sql` using an administrative connection to a migrated project. The browser suite covers record persistence, export, rental booking, receipts, scheme tracking, language switching and mobile navigation.

