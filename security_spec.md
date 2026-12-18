# Security Specification — RJEY CAR RENTAL SERVICES

## 1. Data Invariants
1. **Identity & Privilege Separation**: Users may only register with `role: "CUSTOMER"`. Administrative privileges are granted strictly via the `admins/{uid}` collection or verified owner email (`rjeycarrentalservices@gmail.com` with `email_verified == true`), never via self-assigned profile fields.
2. **PII Isolation**: Customer personal data (`email`, `phone`, `address`) in `users/{uid}`, `bookings/{bookingId}`, and `payments/{paymentId}` is readable only by the owning customer (`uid == request.auth.uid`) or a verified Admin. Public visitors can only read active vehicles, non-PII `vehicleSchedules`, and `businessSettings/public`.
3. **Payment Instructions Boundary**: Manual GCash and bank transfer account details (`businessSettings/paymentMethods`) are readable only by authenticated, email-verified users and admins, and writable only by admins.
4. **Booking Integrity & Availability**: Customers can only create bookings for themselves with initial `status: "PENDING"`, `paymentStatus: "UNPAID"`, and `amountPaid: 0`. Only admins can transition bookings to `CONFIRMED`, `ACTIVE`, `COMPLETED`, `REJECTED`, or `EXPIRED`.
5. **Payment Verification Authority**: Customers can only create payment submissions with `status: "SUBMITTED"` referencing their own existing booking. Only admins can mark a payment `VERIFIED` or `REJECTED` or mutate `amountPaid` / `balanceDue` on a booking.
6. **Immutable Audit Trail**: `adminActivityLogs` can only be created and read by verified admins; logs cannot be edited or deleted.
7. **Temporal & Structural Integrity**: All `createdAt` and `updatedAt` fields must match `request.time`; all IDs must match `^[a-zA-Z0-9_-]+$`; every string and array enforces strict size ceilings.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Self-Admin Escalation**: Customer attempts `users/{uid}` create with `{ role: "ADMIN" }` -> `PERMISSION_DENIED`.
2. **Role Mutation on Profile Update**: Customer updates own `users/{uid}` with `{ role: "ADMIN" }` -> `PERMISSION_DENIED`.
3. **Unverified Email Spoofing**: Unverified token (`email_verified: false`) matching admin email attempts admin write -> `PERMISSION_DENIED`.
4. **Cross-Customer PII Read**: Customer A calls `get(/users/customerB)` or `get(/bookings/bookingOfB)` -> `PERMISSION_DENIED`.
5. **Blanket Booking List Scraping**: Customer A runs `list(/bookings)` without `where('customerId', '==', uid)` -> `PERMISSION_DENIED`.
6. **Self-Confirmation Bypass**: Customer creates a booking with `{ status: "CONFIRMED", paymentStatus: "VERIFIED", amountPaid: 5000 }` -> `PERMISSION_DENIED`.
7. **Self-Payment Verification**: Customer updates `payments/{paymentId}` to `{ status: "VERIFIED" }` -> `PERMISSION_DENIED`.
8. **Shadow Field Injection**: Customer updates booking with `{ cancellationReason: "trip change", adminNotes: "approved free" }` -> `PERMISSION_DENIED`.
9. **Orphaned Booking Creation**: Customer creates booking with nonexistent `vehicleId: "fake_car_999"` -> `PERMISSION_DENIED`.
10. **Path ID Poisoning**: Attacker creates document with 500-char ID or invalid characters `../admin` -> `PERMISSION_DENIED`.
11. **Timestamp Forgery**: Client attempts `createdAt: "2020-01-01T00:00:00Z"` instead of `serverTimestamp()` -> `PERMISSION_DENIED`.
12. **Public Payment Credential Scrape**: Unauthenticated visitor reads `businessSettings/paymentMethods` -> `PERMISSION_DENIED`.
