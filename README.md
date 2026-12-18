# RJEY CAR RENTAL SERVICES — Operations, Security & Deployment Guide

A full-stack responsive car rental booking platform and protected admin console built with **React**, **TypeScript**, **Tailwind CSS**, **Firebase Authentication**, **Cloud Firestore**, and **Firebase Storage**.

---

## 1. Architecture Overview

### Customer Website
- **Home**: Executive hero showcase, quick date-range availability search strip, featured fleet cards, service safeguards, and dispatch CTA.
- **Fleet & Search**: Live filtering by category, transmission, passenger capacity, search keyword, and confirmed date-range availability (`vehicleSchedules`).
- **Vehicle Detail**: Photo gallery, specifications, daily/hourly/package rates, inclusions & exclusions, and upcoming confirmed schedule notice.
- **Reservation Form**: Pre-fills signed-in customer profile, calculates exact duration and itemized cost (base/package rate, driver fee, deposit, remaining balance) in the configured business timezone (`Asia/Manila` default), checks schedule conflicts, and generates sequential references (`RJEY-YYYY-NNNN`) in `PENDING` status.
- **Customer Dashboard**: View reservation status, payment status, cancel `PENDING` requests directly, request cancellation for `CONFIRMED` bookings within cutoff rules, view official manual GCash / Bank Transfer instructions, and upload payment proof screenshots (`SUBMITTED` until manually verified).
- **Policies, FAQ & Contact**: Driven dynamically by `businessSettings/public`.

### Protected Admin Dashboard
- **Overview KPIs**: Total vehicles, available now, active rentals, pending reservations, confirmed bookings, unpaid balances, and monthly collected revenue, plus 1-click Sample Fleet publishing and stale pending expiration sweep.
- **Booking Management**: Search, status/date filters, approve (with atomic Firestore `runTransaction` double-booking lock), reject, mark active, mark completed, cancel, adjust extra charges/discounts, and add admin notes.
- **Fleet & Pricing Management**: Add, edit, archive, safe-delete vehicles, upload photos to Firebase Storage, and configure daily/hourly/3-day/7-day rates, deposits, late-return fees, and chauffeur fees.
- **Manual Payment Verification**: Inspect uploaded screenshots, manually mark `VERIFIED` or `REJECTED` (atomically recalculating booking `amountPaid` and `balanceDue`), and record direct Cash / Bank Transfer payments.
- **Customers, Calendar & Reports**: Customer directory with per-user booking history, monthly confirmed rental calendar, financial & utilization analytics, and CSV export.
- **Website Settings & Audit Logs**: Edit business info, contact details, cancellation policy, rental terms, FAQs, GCash/Bank instructions, manage admin team access, and inspect immutable `adminActivityLogs`.

---

## 2. Firestore Database Structure

| Collection / Document | Purpose | Access Boundary |
| :--- | :--- | :--- |
| `users/{userId}` | Customer & staff profiles (`uid`, `email`, `fullName`, `phone`, `address`, `role`) | Owner or Admin only (`role` locked on self-create/update) |
| `admins/{adminId}` | Trusted admin registry (`uid`, `email`, `assignedBy`) | Admin read/write only |
| `vehicles/{vehicleId}` | Fleet catalog, specs, rate tiers, status (`ACTIVE`/`MAINTENANCE`/`ARCHIVED`) | Public read if `ACTIVE`; Admin full access |
| `vehicleSchedules/{vehicleId}` | Non-PII map of confirmed/active time slots (`activeSlots`) | Public read (zero PII); Admin atomic write only |
| `bookings/{bookingId}` | Reservations (`RJEY-YYYY-NNNN`), totals, statuses | Owner or Admin read; Admin status transitions |
| `bookingCounters/{yearKey}` | Atomic sequential counter per year (`2026`, `2027`, ...) | Verified users increment by `+1` only |
| `payments/{paymentId}` | Payment proof submissions and manual cash/bank entries | Owner or Admin read; Admin verify/reject only |
| `businessSettings/public` | Public business name, contact info, timezone, policies, FAQs | Public read; Admin write |
| `businessSettings/paymentMethods` | Manual GCash, Bank Transfer, and Cash instructions | Signed-in verified users read; Admin write |
| `adminActivityLogs/{logId}` | Immutable audit trail of admin actions | Admin create/read; update/delete denied |

---

## 3. Firebase Setup & Configuration

1. **Configuration File**:
   The application reads Firebase configuration from `firebase-applet-config.json` (`projectId`, `appId`, `apiKey`, `authDomain`, `firestoreDatabaseId`, `storageBucket`). Never embed private service account keys or admin passwords in frontend files.
2. **Firebase Authentication Providers**:
   - **Google Sign-In** is supported out of the box via `signInWithPopup`.
   - Optional **Email/Password**: To enable email registration/login, open **Firebase Console → Authentication → Sign-in method** and enable **Email/Password**.
3. **Firebase Storage Rules**:
   - Deploy `storage.rules` in Firebase Console → Storage → Rules (or via `firebase deploy --only storage`) to enforce image-only (`jpg`, `png`, `webp`) and size limits (`5 MB` payment proofs, `8 MB` vehicle photos).
4. **Firestore Security Rules**:
   - `firestore.rules` enforces the Eight Pillars (default deny, schema validation, email-verified checks, PII isolation, atomic role protection, and scoped list queries). Review and harden rules further before broad public launch.

---

## 4. Secure First-Admin Initialization

Public users **can never self-assign `ADMIN`**.
1. **Primary Owner Bootstrap**: The verified business owner email (`rjeycarrentalservices@gmail.com`, `email_verified == true`) is recognized as the initial administrator in `firestore.rules`. Sign in with Google using that verified email to unlock the Admin Console.
2. **Adding Additional Admins via UI**: Inside **Admin → Logs & Access**, enter a staff member's Firebase `UID` (from the Customers table) and email to grant or revoke admin access in `admins/{uid}`.
3. **External Admin SDK / Custom Claims Script**: For standard Firebase projects where you manage IAM directly, use `scripts/set-admin.mjs`:
   ```bash
   export GOOGLE_APPLICATION_CREDENTIALS="/path/to/serviceAccountKey.json"
   export FIRESTORE_DATABASE_ID="ai-studio-41246608-7bb0-49a7-a4df-75066abc17d0"
   node scripts/set-admin.mjs owner@rjeycarrental.com
   ```

---

## 5. Free-Tier Deployment (Firebase Hosting)

1. Install Firebase CLI: `npm install -g firebase-tools`
2. Authenticate and initialize Hosting:
   ```bash
   firebase login
   firebase init hosting
   ```
   - Set public directory to `dist`
   - Configure as a single-page app (`Yes` — rewrite all URLs to `/index.html`)
3. Build and deploy:
   ```bash
   npm run build
   firebase deploy --only hosting,firestore:rules,storage
   ```

---

## 6. QA & Security Test Checklist

- [ ] **Registration & Login**: Sign in with Google (or verified Email/Password); confirm `users/{uid}` is created with `role: "CUSTOMER"` and cannot be mutated to `"ADMIN"`.
- [ ] **Sample Fleet & Placeholders**: Verify sample vehicles carry the `Sample` indicator and placeholder contact/GCash/bank values prompt the owner to update settings.
- [ ] **Public Fleet & Date Search**: Filter by category, transmission, seats, and date range without signing in; verify unauthenticated visitors cannot read `users`, `bookings`, `payments`, or `businessSettings/paymentMethods`.
- [ ] **Booking Submission**: Submit a reservation; verify unique `RJEY-2026-NNNN` reference, automatic duration & price/deposit math in `Asia/Manila`, and initial status `PENDING`.
- [ ] **Double-Booking Prevention**: Approve Booking A (`PENDING` → `CONFIRMED`). Attempt to approve an overlapping Booking B for the same vehicle — confirm the transaction rejects with a schedule conflict error.
- [ ] **Payment Proof Upload & Manual Verification**: Upload a payment screenshot (`<= 5 MB` JPG/PNG/WebP) in Customer Dashboard; confirm status is `SUBMITTED` and `balanceDue` remains unchanged until Admin clicks **Verify** in Admin → Payments.
- [ ] **Cancellation Flow**: Cancel a `PENDING` booking immediately (`CANCELLED`) and submit a cancellation request on a `CONFIRMED` booking respecting the cutoff window.
- [ ] **Reports & CSV Export**: Verify monthly totals, outstanding balances, fleet utilization, and CSV download in Admin → Reports.
