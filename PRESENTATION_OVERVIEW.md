# DoomFarm — Product Overview, Tech Stack & Codebase Architecture

**Product Version:** `1.0.0` (Android Build `2`)  
**Schema Version:** `v2` (`__platform_db_v2__`)  
**Platforms:** Android (Signed Release APK `in.doomfarm.app`) & Web (React Native Web / Responsive PWA)

---

## 1. Product Description

**DoomFarm** is an offline-first, multi-language agricultural operations, machinery rental marketplace, and government scheme tracking platform built for Indian farmers, equipment owners, rental operators, and administrators.

Instead of splitting farm ledgers, equipment rentals, scheme eligibility, and customer communications across disconnected notebooks and apps, DoomFarm unifies the entire workflow into a single workspace accessible across mobile phones, laptops, and desktop browsers with automatic cross-device synchronization.

### Key Problems Solved
- **Scattered Farm & Financial Records:** Replaces paper registers with searchable farmer profiles, land/crop/irrigation/harvest logs, and combined income/expense ledgers.
- **Unorganized Machinery Rentals:** Connects farmers looking for tractors, harvesters, seed drills, rotavators, and sprayers with local equipment owners, preventing double-bookings and generating payment ledgers and PDF receipts.
- **Missed Government Scheme Deadlines:** Tracks verified `.gov.in` / `.nic.in` subsidies and welfare schemes with application statuses, bookmarks, and 7-day upcoming deadline alerts.
- **Unreliable Rural Connectivity:** Persists every change locally on-device (IndexedDB / `AsyncStorage` / Native FileSystem) and synchronizes across logged-in devices automatically when connected.

---

## 2. Core Capabilities & User Roles

### Role-Based Access Control
DoomFarm enforces strict role boundaries across both UI and data operations:

| Role | Primary Capabilities | Restrictions |
| :--- | :--- | :--- |
| **Farmer** | Manage own farmers, farm/crop logs, & transactions; browse Rental marketplace; request/cancel bookings; bookmark & track schemes | Cannot add/modify equipment inventory or edit admin schemes |
| **Equipment owner** | Manage own equipment inventory & marketplace listings; approve/activate/complete bookings; record rental deposits, delivery charges & payments | Cannot edit government scheme catalogue or admin settings |
| **Rental operator** | Same fleet, marketplace, and booking settlement tools tailored to fleet operators | Same administrative boundaries as Equipment owner |
| **Administrator** | Platform-wide view of all records & notifications; manage user roles (`adminUpdateUserRole`); publish/update/delete verified schemes; inspect Audit log | Excluded from device-saved credential persistence on sign-out |

### Product Modules
1. **Authentication & Onboarding (`PhoneAccessPage.tsx`, `OpeningIntro`)**
   - 4.0-second animated brand launch screen (GSAP on Web, Animated API on Native) transitioning smoothly to login.
   - Login-gated shell: sidebar, header workspace chrome, and mobile tabs remain hidden until authenticated.
   - 10-digit mobile number (`+91`) + SHA-256 salted password authentication with opt-in local credential saving (`Save password on this device` / `Clear saved`), kept disabled for Admin accounts.
   - Viewport-adaptive zero-scroll centered layout across compact phones (`360×640`, `381×597`), laptops (`1280×720`), and desktops (`1440×960`).

2. **Dashboard & Analytics (`DashboardPage.tsx`, `FarmHero.tsx`, `FinancialChart.tsx`)**
   - Summary KPIs (`Total farmers`, `Total equipment`, `Active bookings`, `Total revenue`) calculated dynamically from farm and rental ledgers.
   - Interactive responsive SVG curve chart plotting 3-month / 6-month `Income` vs `Expense` trends.
   - Quick-action shortcuts and recent booking status monitor (automatically flagging past-due `Approved`/`Active` bookings as `Overdue`).

3. **Farm & Farmer Records (`FarmerRecordsPage.tsx`, `FarmAndCropsPage.tsx`)**
   - Full CRUD with optimistic version checks (`_version`) and permanent delete confirmations.
   - Search plus expandable multi-criteria filters (location/village/district, crop, season: `Kharif` / `Rabi` / `Zaid`, irrigation method, activity).
   - File & photo attachments up to 5 MB via `expo-document-picker` / Web Data URLs / `expo-file-system`.

4. **Equipment Inventory & Rental Marketplace (`EquipmentInventoryPage.tsx`, `RentalMarketplacePage.tsx`, `BookingsPage.tsx`)**
   - Equipment fleet management across 6 categories (`Tractor`, `Harvester`, `Seed drill`, `Rotavator`, `Sprayer`, `Other`) with rates per `Hour`, `Day`, `Acre`, or `Fixed job`, maintenance cost tracking, and next-service dates.
   - GPS proximity sorting (`km()`) via `expo-location` when equipment includes coordinates.
   - Full booking lifecycle: `Requested` → `Approved` → `Active` → `Completed` / `Cancelled` / auto `Overdue`, overlap checks via `hasBookingConflict()`, payment history log, and printable PDF receipts.

5. **Transactions & Financial Reports (`TransactionsPage.tsx`, `ReportsPage.tsx`)**
   - Unified financial ledger combining manual `Income` / `Expense` transactions, rental payments received/paid, and equipment maintenance expenses.
   - Period summaries (`This month` / `This year` navigation) and one-click exports to **CSV** (with formula-injection escaping), **PDF** (`expo-print` / print view), and **JSON**.

6. **Government Schemes & Applications (`GovernmentSchemesPage.tsx`, `RecordDetailPage.tsx`)**
   - Official catalogue pre-seeded with schemes (e.g., `PM-KISAN`, `Namo Shetkari Mahasanman Nidhi`, `PMFBY`, `SMAM`, `Soil Health Card`).
   - Enforces official `.gov.in` / `.nic.in` source URLs and verified date validation on admin edits.
   - Farmer application tracking (`Saved`, `Preparing`, `Submitted`, `Approved`, `Rejected`), bookmarks, and automatic 7-day upcoming deadline alerts.

7. **All-Event Notifications Center (`NotificationsPage.tsx`)**
   - Generates real-time notifications for booking requests, status changes, rental payments, CRUD actions across all record types, user role updates, and broadcast scheme announcements (`_owner: null`).
   - Category filter chips (`All`, `Unread`, `Rentals`, `Records`, `Schemes`), unread indicators, linked-record drill-down, mark-all-read, clear-read (personal notifications only), and delete controls.

8. **Multi-Language Support (`i18n/locale.js`, `i18n/languages.js`)**
   - Runtime switching across **English**, **हिन्दी (Hindi)**, and **मराठी (Marathi)** including navigation, labels, filters, toast messages, and crop/equipment terminology.

9. **Admin Panel (`AdminPage.tsx`)**
   - Live counters for accounts, farmers, equipment, bookings, and schemes; quick scheme creation; user role management; and a capped 300-entry chronological audit log.

---

## 3. Technology Stack

| Layer | Technologies & Libraries | Observed Details |
| :--- | :--- | :--- |
| **App Framework** | Expo SDK `~54.0.33`, React `19.1.0`, React Native `0.81.5` | Unified TypeScript/JavaScript mobile + web codebase |
| **Web Target** | React Native Web `~0.21.0`, `@expo/metro-runtime` `~6.1.2` | Responsive desktop sidebar + mobile drawer/bottom-tab layout |
| **Language & Tooling** | TypeScript `~5.9.2`, ES Modules, npm workspaces | Workspace monorepo (`@doomfarm/mobile`, `@doomfarm/domain`, `@doomfarm/backend`) |
| **UI & Icons** | `lucide-react-native` `^0.562.0`, `react-native-svg` `15.12.1`, custom fonts (`Satoshi`, `SatoshiBold`), `react-native-safe-area-context` `~5.6.0` | Custom `ui.tsx` primitives (`Button`, `Tag`, `Toggle`, `IconBox`), `Sheet` centered modal dialogs, SVG ledger curves |
| **Animations** | `gsap` `^3.13.0` (`OpeningIntro.web.tsx`, `Scene.web.tsx`), React Native `Animated` (`OpeningIntro.tsx`, `Scene.tsx`, `Toggle`) | Platform-split entrance & transition choreography respecting `prefers-reduced-motion` |
| **Local Storage & Files** | `@react-native-async-storage/async-storage` `2.2.0`, IndexedDB (`doomfarm-workspaces`), `expo-file-system` `~19.0.21` | IndexedDB-first on Web with `AsyncStorage` fallback; native document storage on Android/iOS |
| **Device Capabilities** | `expo-crypto` `~15.0.8`, `expo-location` `~19.0.8`, `expo-document-picker` `~14.0.8`, `expo-print` `~15.0.8`, `expo-sharing` `~14.0.8`, `expo-font` `~14.0.11`, `react-native-url-polyfill` `^3.0.0` | SHA-256 auth hashing, GPS proximity, attachments, PDF/CSV generation & sharing |
| **Sync & Backend** | Node.js built-in `http`, `fs`, `path`, `BroadcastChannel` (`doomfarm-sync-v1`), optional `@supabase/supabase-js` `^2.89.0` | Zero-dependency HTTP sync server (`:8787`), atomic JSON persistence (`doomfarm-sync.json`), optional Twilio SMS/WhatsApp worker |
| **Android Build** | OpenJDK 21, Gradle `8.14.3`, Kotlin `2.1.20`, SDK `compileSdk 36`, `targetSdk 36`, `minSdk 24`, NDK `27.1.12297006` | `armeabi-v7a`, `arm64-v8a`, `x86_64` ABIs; signed v2 APK output |
| **E2E Testing** | Playwright `@playwright/test` `^1.65.2` | Automated multi-device, auth, CRUD, filter, popup, and mobile viewport regression suite |

---

## 4. Architecture & Data Flow

```mermaid
flowchart LR
  subgraph Client["@doomfarm/mobile (Android & Web)"]
    UI["Pages, Modals & Navigation"]
    State["useWorkspace Controller Hook"]
    Backend["services/backend.js"]
    Store["workspaceStorage.js (IndexedDB / AsyncStorage / FS)"]
    BC["BroadcastChannel (doomfarm-sync-v1)"]
  end

  subgraph Domain["@doomfarm/domain"]
    Types["types.ts"]
    Data["data.js (Seeds & Field Specs)"]
    Finance["finance.js (Conflicts & Ledgers)"]
  end

  subgraph Server["@doomfarm/backend"]
    Sync["sync-server.mjs (:8787)"]
    DB["apps/backend/data/doomfarm-sync.json"]
    Worker["workers/notify.mjs (Supabase + Twilio)"]
  end

  UI --> State
  State --> Backend
  Backend --> Domain
  Backend --> Store
  Backend <--> BC
  Backend <-- "GET /health, /sync/state\nPOST /sync/push (3.5s poll + focus)" --> Sync
  Sync --> DB
```

### Synchronization & Storage Design
- **Monotonic Merge (`mergePlatformStates` / `mergeState`):** Both client and server reconcile `users` (by `id`/`phone` and `updatedAt`), `records` (per category by `_version` and `_updatedAt`), `deletedIds` tombstones (preventing deleted records or cleared personal notifications from resurrecting), and `audit` trails (deduplicated and capped at 300 entries).
- **Multi-Tab + Multi-Device Sync:** Same-browser tabs update immediately over `BroadcastChannel("doomfarm-sync-v1")`; independent browsers and physical devices sync through `sync-server.mjs` (`GET /health`, `GET /sync/state`, `POST /sync/push`) on sign-in, registration, session restore, write operations, network/focus/app-resume events, and every 3.5 seconds while signed in.
- **Offline Tolerance:** Every sync request uses bounded fetch timeouts (`1.4s–2.2s`). When the server is unreachable, the app switches cleanly to `Offline (local)` mode without blocking reads or writes.

---

## 5. Complete Codebase Inventory

```text
DoomFarm/
├── package.json                  # Workspace scripts (web, start, android, ios, build, typecheck, test, notify)
├── playwright.config.js          # Playwright config (Microsoft Edge Chromium, baseURL localhost:8090)
├── schema-version.json           # Canonical appVersion (1.0.0), buildNumber (2), schemaVersion (2), changelog
├── packages/domain/src/
│   ├── types.ts                  # TypeScript models (FarmRecord, Workspace, Profile, SyncStatus, AuditEntry)
│   ├── data.js                   # Seed accounts/records, roles, statuses, categories, fields specs, phone/date helpers
│   └── finance.js                # Booking status checks, hasBookingConflict(), allReservations(), ledger(), series()
├── apps/backend/src/
│   ├── sync-server.mjs           # Zero-dependency Node HTTP sync + APK download + health server (:8787)
│   ├── with-sync.mjs             # Dev launcher starting sync-server alongside Expo commands
│   └── workers/notify.mjs        # Scheduled Supabase RPC + Twilio SMS/WhatsApp dispatch worker
└── apps/mobile/
    ├── App.tsx                   # SafeArea root, i18n provider, auth-gated shell, sidebar/tabs & scrollbar styling
    ├── app.json                  # Expo app manifest, package ID in.doomfarm.app, versionCode 2, adaptive icons & splash
    ├── metro.config.js           # Monorepo Metro resolver + Android export:embed entry-file fix
    ├── tsconfig.json             # TypeScript settings with JSON module resolution
    ├── assets/                   # Brand assets (logo.png, icon.png, adaptive-icon.png, favicon.png, farmland.jpg, Satoshi fonts)
    └── src/
        ├── components/
        │   ├── BrandLogo.tsx     # BrandIcon & DoomFarm wordmark components
        │   ├── FarmHero.tsx      # Responsive dashboard hero card with marketplace CTA
        │   ├── Fields.tsx        # Input, Choices pills, and centered compact Sheet modal component
        │   ├── FinancialChart.tsx# Adaptive-width SVG Bezier trend chart for income vs expense
        │   ├── PageHeading.tsx   # Unified page header with caption and action slot
        │   ├── RecordCollection.tsx # Shared search, page-specific filter drawer, CSV export, calendar/tile/list views
        │   ├── ui.tsx            # Design palette C, Typography T, Button, Tag, IconBox, animated Toggle
        │   └── motion/           # OpeningIntro (.web.tsx / .tsx) & Scene (.web.tsx / .tsx)
        ├── i18n/
        │   ├── locale.js         # Phrase dictionary and translate() helper for English, हिन्दी, मराठी
        │   └── languages.js      # Extended phrase table for UI labels, filters, auth & sync status
        ├── navigation/
        │   ├── Navigation.tsx    # Desktop/drawer Sidebar (with unread badge & close button) and 5-tab MobileTabs
        │   ├── WorkspaceDialogs.tsx # Toast positioning (top on login, bottom when signed in), Language sheet, Edit/Detail modals
        │   ├── WorkspaceRouter.tsx # Auth-aware route switch across all application pages
        │   └── useRouteHistory.ts # Route history helper
        ├── pages/
        │   ├── PhoneAccessPage.tsx # Compact, centered Sign in & Create account UI (10-digit phone + password)
        │   ├── DashboardPage.tsx # Role-aware overview, admin panel shortcut, KPIs, quick actions, chart & bookings
        │   ├── FarmerRecordsPage.tsx # Farmers directory page
        │   ├── FarmAndCropsPage.tsx # Plot, crop, season & activity log page
        │   ├── EquipmentInventoryPage.tsx # Equipment fleet inventory page
        │   ├── RentalMarketplacePage.tsx # Public rental listings with availability & location distance
        │   ├── BookingsPage.tsx  # Bookings list + monthly calendar view
        │   ├── BookingPaymentPage.tsx # Booking payment settlement subview
        │   ├── EquipmentDetailsPage.tsx # Equipment detail subview
        │   ├── GovernmentSchemesPage.tsx # Official schemes catalogue & bookmark tracker
        │   ├── TransactionsPage.tsx # Financial transactions ledger page
        │   ├── ReportsPage.tsx   # Monthly/yearly financial analytics & CSV/PDF/JSON exports
        │   ├── NotificationsPage.tsx # All-event notifications feed with category filter chips & read/clear actions
        │   ├── AdminPage.tsx     # Admin counts, scheme management, user role editor, and audit trail
        │   ├── ProfilePage.tsx   # Profile editor, language preference, Sync now button/status & version stamp
        │   ├── HelpPage.tsx      # Built-in FAQ cards & quick navigation links
        │   ├── RecordEditorPage.tsx # Dynamic Schema-driven compact create/edit form for all record types
        │   └── RecordDetailPage.tsx # Record details sheet with payments, status transitions, receipts & delete confirm
        ├── services/
        │   ├── backend.js        # Auth, seeded data, RBAC, all-event notifications, sync client & file attachments
        │   ├── export.js         # Cross-platform CSV, PDF & JSON report generator
        │   └── workspaceStorage.js # Web IndexedDB + AsyncStorage persistence wrapper
        └── state/
            ├── controller.ts     # WorkspaceController inferred TS type
            └── useWorkspace.js   # Central state, serialized job queue, BroadcastChannel & 3.5s background sync polling
```

---

## 6. Versioning, APK Distribution & Quality Assurance

### Schema & Build Versioning (`schema-version.json`)
- **App Version:** `1.0.0` (`buildNumber: 2`, `android.versionCode: 2`)
- **Schema Version:** `2` (`storageKey: "__platform_db_v2__"`, `syncProtocolVersion: 1`)
- **Generated APK Artifacts:** `dist/DoomFarm-v1.0.0-b2.apk` (and alias `dist/DoomFarm.apk`), signed with APK Signature Scheme v2 (`minSdk 24`, `targetSdk 36`, adaptive white launcher icon built from the custom `D` leaf logo).
- **Local Download Endpoints (when `sync-server.mjs` is running):**
  - `GET /download/DoomFarm-v1.0.0-b2.apk`
  - `GET /download/DoomFarm.apk`

### Verification Commands & Coverage
| Check Command | Scope | Verified Result |
| :--- | :--- | :--- |
| `npm run typecheck` | TypeScript compilation across `@doomfarm/mobile` & `@doomfarm/domain` (`tsc --noEmit`) | Passed (exit code `0`) |
| `npm run build` | Web production bundle (`expo export --platform web`, 2098 modules) | Passed (exit code `0`) |
| `.\gradlew.bat assembleRelease` | Signed universal Android APK (`arm64-v8a`, `armeabi-v7a`, `x86_64`) | `BUILD SUCCESSFUL` |
| `npx playwright test` | 6 end-to-end tests in `test/workflows.spec.js` covering: auth gating & zero-scroll centered viewports (`1440×960`, `1280×720`, `381×597`, `360×640`), phone+password auth & admin separation, full CRUD + notifications filters, page-level filters, compact centered modal popups on `360×740`, and multi-device sync across two isolated browser contexts | 6 / 6 passed |

---

## 7. Suggested Slide Deck Outline (For Presentation)
1. **Slide 1 — Title:** DoomFarm logo, product tagline, targets (Android APK & Web), `v1.0.0` Build `2`.
2. **Slide 2 — Problem & Opportunity:** Fragmented rural farm records, machinery booking conflicts, missed subsidy deadlines, offline constraints.
3. **Slide 3 — Solution & User Personas:** 4 tailored roles (`Farmer`, `Equipment owner`, `Rental operator`, `Administrator`).
4. **Slide 4 — Core Product Showcase (Demo Screenshots):** Animated intro, centered auth screen, Dashboard KPIs & revenue curve, Rental marketplace.
5. **Slide 5 — Rental Booking Lifecycle & Ledgers:** End-to-end booking workflow, conflict checking, payments, PDF receipts, CSV/PDF reports.
6. **Slide 6 — Event Notifications & Verified Schemes:** All-event notification feed (`Rentals`, `Records`, `Schemes`), 7-day scheme deadline alerts, multilingual UX (`EN` / `हिन्दी` / `मराठी`).
7. **Slide 7 — Tech Stack Overview:** Expo 54, React 19, RN 0.81, TypeScript, GSAP, `react-native-svg`, Node sync server.
8. **Slide 8 — Offline-First Architecture & Sync:** Local persistence (`IndexedDB` / `AsyncStorage` / FS), CRDT-like version + tombstone merges, `BroadcastChannel` + HTTP polling.
9. **Slide 9 — Quality, Testing & Versioning:** Playwright 6-suite E2E (including 2-device sync), `schema-version.json` tracking, signed Android APK delivery.
10. **Slide 10 — Live Demo & Next Roadmap:** Cloud hosting deployment, Play Store release keystore signing, SMS/WhatsApp Twilio worker activation.
