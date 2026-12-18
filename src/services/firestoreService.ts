import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import {
  DEFAULT_PAYMENT_INSTRUCTIONS,
  DEFAULT_PUBLIC_SETTINGS,
  SAMPLE_VEHICLES,
} from '../data/defaults';
import { auth, db, handleFirestoreError, OperationType, storage } from '../firebase/config';
import type {
  AdminActivityLog,
  AdminRecord,
  Booking,
  BookingRequirementDoc,
  BookingRequirementKey,
  BookingStatus,
  DestinationZone,
  Payment,
  PaymentInstructionSettings,
  PaymentMethod,
  PublicBusinessSettings,
  RentalType,
  UserProfile,
  Vehicle,
  VehicleSchedule,
} from '../types/rental';
import {
  calculateRentalEstimate,
  DEFAULT_TIMEZONE,
  findScheduleConflicts,
  SELF_DRIVE_DELIVERY_FEE,
  timestampToMillis,
} from '../utils/pricing';
import {
  compressImageToDataUrl,
  isSafeUrl,
  isValidEmail,
  isValidEntityId,
  isValidPhone,
  sanitizeString,
  validateImageFile,
} from '../utils/validation';

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now()}_${rand}`;
}

function getYearInTimezone(epochMs: number, timezone: string): string {
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone || DEFAULT_TIMEZONE,
      year: 'numeric',
    }).format(new Date(epochMs));
  } catch {
    return String(new Date(epochMs).getFullYear());
  }
}

function buildAdminLogPayload(
  action: string,
  targetType: string,
  targetId: string,
  summary: string
) {
  const user = auth?.currentUser;
  const id = makeId('log');
  return {
    id,
    data: {
      id,
      actorUid: user?.uid || 'system',
      actorEmail: sanitizeString(user?.email || 'admin', 180),
      action: sanitizeString(action, 80),
      targetType: sanitizeString(targetType, 40),
      targetId: sanitizeString(targetId, 128),
      summary: sanitizeString(summary, 500),
      createdAt: serverTimestamp(),
    },
  };
}

// ==========================================
// PUBLIC DATA READS
// ==========================================

export async function fetchActiveVehicles(): Promise<Vehicle[]> {
  if (!db) return [];
  const path = 'vehicles';
  try {
    const q = query(collection(db, path), where('status', '==', 'ACTIVE'), limit(60));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Vehicle);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchVehicleById(vehicleId: string): Promise<Vehicle | null> {
  if (!db || !isValidEntityId(vehicleId)) return null;
  const path = `vehicles/${vehicleId}`;
  try {
    const snap = await getDoc(doc(db, 'vehicles', vehicleId));
    return snap.exists() ? (snap.data() as Vehicle) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchVehicleSchedules(): Promise<Record<string, VehicleSchedule>> {
  if (!db) return {};
  const path = 'vehicleSchedules';
  try {
    const q = query(collection(db, path), limit(100));
    const snap = await getDocs(q);
    const result: Record<string, VehicleSchedule> = {};
    snap.forEach((d) => {
      result[d.id] = d.data() as VehicleSchedule;
    });
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPublicSettings(): Promise<PublicBusinessSettings> {
  if (!db) return DEFAULT_PUBLIC_SETTINGS;
  const path = 'businessSettings/public';
  try {
    const snap = await getDoc(doc(db, 'businessSettings', 'public'));
    if (!snap.exists()) return DEFAULT_PUBLIC_SETTINGS;
    const merged = { ...DEFAULT_PUBLIC_SETTINGS, ...(snap.data() as Partial<PublicBusinessSettings>) };
    if (
      merged.tagline === 'Reliable self-drive and chauffeur-driven fleet across Metro Manila and Luzon.'
    ) {
      merged.tagline = DEFAULT_PUBLIC_SETTINGS.tagline;
    }
    return merged;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchPaymentInstructions(): Promise<PaymentInstructionSettings | null> {
  if (!db || !auth?.currentUser?.emailVerified) return null;
  const path = 'businessSettings/paymentMethods';
  try {
    const snap = await getDoc(doc(db, 'businessSettings', 'paymentMethods'));
    if (!snap.exists()) return DEFAULT_PAYMENT_INSTRUCTIONS;
    return {
      ...DEFAULT_PAYMENT_INSTRUCTIONS,
      ...(snap.data() as Partial<PaymentInstructionSettings>),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

// ==========================================
// USER & AUTH PROFILE SERVICES
// ==========================================

export async function checkIsAdminUser(uid: string, email: string | null): Promise<boolean> {
  if (!db || !uid) return false;
  if (email === 'rjeycarrentalservices@gmail.com' && auth?.currentUser?.emailVerified) {
    return true;
  }
  const path = `admins/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'admins', uid));
    return snap.exists();
  } catch {
    return false;
  }
}

export async function fetchOrCreateUserProfile(
  uid: string,
  email: string,
  displayName: string | null
): Promise<UserProfile> {
  const path = `users/${uid}`;
  try {
    const userRef = doc(db, 'users', uid);
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      return snap.data() as UserProfile;
    }
    const newProfile: UserProfile = {
      uid,
      email: sanitizeString(email, 180),
      fullName: sanitizeString(displayName || email.split('@')[0] || 'Customer', 120),
      phone: '',
      address: '',
      role: 'CUSTOMER',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    await setDoc(userRef, newProfile);
    return newProfile;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function updateOwnUserProfile(
  uid: string,
  updates: { fullName: string; phone: string; address: string }
): Promise<void> {
  const path = `users/${uid}`;
  try {
    await updateDoc(doc(db, 'users', uid), {
      fullName: sanitizeString(updates.fullName, 120),
      phone: sanitizeString(updates.phone, 40),
      address: sanitizeString(updates.address, 300),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

// ==========================================
// CUSTOMER BOOKING & PAYMENT FLOWS
// ==========================================

export async function fetchCustomerBookings(customerId: string): Promise<Booking[]> {
  if (!db || !isValidEntityId(customerId)) return [];
  const path = 'bookings';
  try {
    const q = query(
      collection(db, path),
      where('customerId', '==', customerId),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Booking);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchCustomerPayments(customerId: string): Promise<Payment[]> {
  if (!db || !isValidEntityId(customerId)) return [];
  const path = 'payments';
  try {
    const q = query(
      collection(db, path),
      where('customerId', '==', customerId),
      orderBy('createdAt', 'desc'),
      limit(100)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Payment);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface CreateBookingInput {
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;
  vehicleId: string;
  pickupAtMs: number;
  returnAtMs: number;
  pickupLocation: string;
  destination: string;
  destinationZone?: DestinationZone;
  rentalType: RentalType;
  handoverMethod?: 'PICK_UP' | 'DELIVER';
  specialRequests?: string;
  hasSeparateDriver?: boolean;
  designatedDriverName?: string;
  requirementFiles: Partial<Record<BookingRequirementKey, File>>;
  settings: PublicBusinessSettings;
}

const REQUIREMENT_LABELS: Record<BookingRequirementKey, string> = {
  driverLicenseFront: "Driver's License (Front)",
  ltoPortalQr: 'LTO Portal QR Code',
  governmentId: 'Any 1 Government ID',
  proofOfAddress: 'Proof of Address (e.g., Shopee Waybill)',
  bookerValidId1: 'Booker Valid ID #1',
  bookerValidId2: 'Booker Valid ID #2',
};

export async function createBookingWithCounter(input: CreateBookingInput): Promise<Booking> {
  if (!db) throw new Error('Database is not initialized.');
  if (!isValidEntityId(input.customerId) || !isValidEntityId(input.vehicleId)) {
    throw new Error('Invalid customer or vehicle identifier.');
  }
  if (!isValidEmail(input.customerEmail)) {
    throw new Error('Please enter a valid email address.');
  }
  if (!isValidPhone(input.customerPhone)) {
    throw new Error('Please enter a valid mobile number.');
  }
  if (input.returnAtMs <= input.pickupAtMs) {
    throw new Error('Return date/time must be after pickup date/time.');
  }

  const filesMap = input.requirementFiles || {};
  if (!filesMap.driverLicenseFront) {
    throw new Error(`Missing required document: ${REQUIREMENT_LABELS.driverLicenseFront}.`);
  }
  if (!filesMap.ltoPortalQr && !filesMap.governmentId) {
    throw new Error('Missing required document: LTO Portal QR Code or Any 1 Government ID.');
  }
  if (!filesMap.proofOfAddress) {
    throw new Error(`Missing required document: ${REQUIREMENT_LABELS.proofOfAddress}.`);
  }
  if (input.hasSeparateDriver) {
    if (!input.designatedDriverName?.trim() || input.designatedDriverName.trim().length < 2) {
      throw new Error("Please enter the assigned driver's full name.");
    }
    if (!filesMap.bookerValidId1 || !filesMap.bookerValidId2) {
      throw new Error(
        'Booker Valid ID #1 and Booker Valid ID #2 are both required when booking with a separate driver.'
      );
    }
  }

  const reqKeysToUpload = (
    [
      'driverLicenseFront',
      'ltoPortalQr',
      'governmentId',
      'proofOfAddress',
      ...(input.hasSeparateDriver ? ['bookerValidId1', 'bookerValidId2'] : []),
    ] as BookingRequirementKey[]
  ).filter((k) => Boolean(filesMap[k]));

  for (const k of reqKeysToUpload) {
    const file = filesMap[k]!;
    const check = validateImageFile(file, 5);
    if (!check.valid) {
      throw new Error(`${REQUIREMENT_LABELS[k]}: ${check.reason}`);
    }
  }

  const bookingId = makeId('bk');

  const uploadedRequirements = await Promise.all(
    reqKeysToUpload.map(async (reqKey) => {
      const uploaded = await uploadImageAsset(
        `booking-requirements/${input.customerId}/${bookingId}/${reqKey}`,
        filesMap[reqKey]!,
        5,
        200000
      );
      return {
        reqKey,
        url: uploaded.url,
        storagePath: uploaded.storagePath,
      };
    })
  );

  const timezone = input.settings.timezone || DEFAULT_TIMEZONE;
  const yearKey = getYearInTimezone(Date.now(), timezone);
  const path = `bookings/${bookingId}`;

  try {
    const createdBooking = await runTransaction(db, async (tx) => {
      const vehicleRef = doc(db, 'vehicles', input.vehicleId);
      const vehicleSnap = await tx.get(vehicleRef);
      if (!vehicleSnap.exists()) {
        throw new Error('Selected vehicle was not found in the active catalog.');
      }
      const vehicle = vehicleSnap.data() as Vehicle;
      if (vehicle.status !== 'ACTIVE') {
        throw new Error('This vehicle is currently not available for booking.');
      }

      const scheduleRef = doc(db, 'vehicleSchedules', input.vehicleId);
      const scheduleSnap = await tx.get(scheduleRef);
      const schedule = scheduleSnap.exists() ? (scheduleSnap.data() as VehicleSchedule) : undefined;
      const conflicts = findScheduleConflicts(schedule, input.pickupAtMs, input.returnAtMs);
      if (conflicts.length > 0) {
        throw new Error(
          'This vehicle already has a confirmed reservation overlapping your selected dates. Please adjust your schedule or choose another vehicle.'
        );
      }

      const counterRef = doc(db, 'bookingCounters', yearKey);
      const counterSnap = await tx.get(counterRef);
      const nextSeq = counterSnap.exists()
        ? ((counterSnap.data() as { lastNumber: number }).lastNumber || 0) + 1
        : 1;

      const bookingRef = `RJEY-${yearKey}-${String(nextSeq).padStart(4, '0')}`;
      const destinationZone: DestinationZone =
        input.destinationZone === 'NORTH_LUZON' ? 'NORTH_LUZON' : 'STANDARD';
      const deliveryFee =
        input.rentalType === 'Self-Drive' && input.handoverMethod === 'DELIVER'
          ? SELF_DRIVE_DELIVERY_FEE
          : 0;
      const estimate = calculateRentalEstimate(
        vehicle,
        input.pickupAtMs,
        input.returnAtMs,
        input.rentalType,
        input.settings,
        deliveryFee,
        0,
        destinationZone
      );
      if (!estimate) {
        throw new Error('Unable to calculate rental duration and pricing.');
      }

      const pendingExpHours = input.settings.pendingExpirationHours ?? 24;
      const expiresAtMs =
        pendingExpHours > 0 ? Date.now() + pendingExpHours * 60 * 60 * 1000 : undefined;

      const payload: Record<string, unknown> = {
        id: bookingId,
        bookingRef,
        customerId: input.customerId,
        customerName: sanitizeString(input.customerName, 120),
        customerEmail: sanitizeString(input.customerEmail, 180),
        customerPhone: sanitizeString(input.customerPhone, 40),
        customerAddress: sanitizeString(input.customerAddress, 300),
        vehicleId: vehicle.id,
        vehicleName: sanitizeString(vehicle.name, 120),
        vehiclePlate: sanitizeString(vehicle.plateNumber, 24),
        ...(vehicle.images?.[0] &&
        !vehicle.images[0].startsWith('data:') &&
        vehicle.images[0].length <= 500
          ? { vehicleImage: sanitizeString(vehicle.images[0], 500) }
          : {}),
        pickupAtMs: input.pickupAtMs,
        returnAtMs: input.returnAtMs,
        pickupAtIso: new Date(input.pickupAtMs).toISOString(),
        returnAtIso: new Date(input.returnAtMs).toISOString(),
        timezone,
        pickupLocation: sanitizeString(input.pickupLocation, 240),
        destination: sanitizeString(input.destination, 240),
        destinationZone,
        rentalType: input.rentalType,
        durationDays: estimate.durationDays,
        durationHours: estimate.durationHours,
        baseRate: estimate.baseRate,
        driverFee: estimate.driverFee,
        extraCharges: estimate.extraCharges,
        discountAmount: estimate.discountAmount,
        totalAmount: estimate.totalAmount,
        requiredDeposit: estimate.requiredDeposit,
        amountPaid: 0,
        balanceDue: estimate.totalAmount,
        status: 'PENDING',
        paymentStatus: 'UNPAID',
        requirementsSubmitted: true,
        hasSeparateDriver: Boolean(input.hasSeparateDriver),
        ...(input.hasSeparateDriver && input.designatedDriverName?.trim()
          ? { designatedDriverName: sanitizeString(input.designatedDriverName, 120) }
          : {}),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };

      if (input.specialRequests?.trim()) {
        payload.specialRequests = sanitizeString(input.specialRequests, 1000);
      }
      if (expiresAtMs) {
        payload.expiresAtMs = expiresAtMs;
      }

      if (counterSnap.exists()) {
        tx.update(counterRef, { lastNumber: nextSeq, updatedAt: serverTimestamp() });
      } else {
        tx.set(counterRef, { lastNumber: 1, updatedAt: serverTimestamp() });
      }

      tx.set(doc(db, 'bookings', bookingId), payload);
      for (const reqItem of uploadedRequirements) {
        tx.set(doc(db, 'bookings', bookingId, 'requirements', reqItem.reqKey), {
          id: reqItem.reqKey,
          bookingId,
          customerId: input.customerId,
          label: REQUIREMENT_LABELS[reqItem.reqKey],
          imageUrl: sanitizeString(reqItem.url, 380000),
          storagePath: sanitizeString(reqItem.storagePath, 400),
          createdAt: serverTimestamp(),
        });
      }
      return payload as unknown as Booking;
    });

    return createdBooking;
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function cancelBookingCustomer(
  booking: Booking,
  reason: string,
  cancellationCutoffHours: number
): Promise<BookingStatus> {
  if (!db) throw new Error('Database not initialized.');
  if (!isValidEntityId(booking.id)) throw new Error('Invalid booking ID.');
  const cleanReason = sanitizeString(reason || 'Cancelled by customer', 500);
  const path = `bookings/${booking.id}`;

  if (booking.status === 'CONFIRMED') {
    const hoursUntilPickup = (booking.pickupAtMs - Date.now()) / (60 * 60 * 1000);
    if (cancellationCutoffHours > 0 && hoursUntilPickup < cancellationCutoffHours) {
      throw new Error(
        `Confirmed reservations require at least ${cancellationCutoffHours} hours notice before pickup to request cancellation. Please contact RJEY CAR RENTAL directly.`
      );
    }
  }

  const targetStatus: BookingStatus =
    booking.status === 'PENDING' ? 'CANCELLED' : 'CANCELLATION_REQUESTED';

  try {
    await updateDoc(doc(db, 'bookings', booking.id), {
      status: targetStatus,
      cancellationReason: cleanReason,
      updatedAt: serverTimestamp(),
    });
    return targetStatus;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function uploadImageAsset(
  folderPath: string,
  file: File,
  maxSizeMb: number,
  inlineMaxLength = 260000
): Promise<{ url: string; storagePath: string }> {
  const check = validateImageFile(file, maxSizeMb);
  if (!check.valid) {
    throw new Error(check.reason);
  }

  if (storage) {
    const safeExt = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
    const fileName = `${Date.now()}_${Math.random().toString(36).slice(2, 8)}.${safeExt}`;
    const fullPath = `${folderPath}/${fileName}`;
    const storageRef = ref(storage, fullPath);

    try {
      const uploadTask = (async () => {
        const snapshot = await uploadBytes(storageRef, file, { contentType: file.type });
        const url = await getDownloadURL(snapshot.ref);
        return { url, storagePath: fullPath };
      })();

      const timeoutGuard = new Promise<never>((_, reject) => {
        setTimeout(() => reject(new Error('Storage upload timed out')), 3500);
      });

      return await Promise.race([uploadTask, timeoutGuard]);
    } catch {
      // Fallback to compressed inline receipt image when Cloud Storage bucket or rules are not provisioned
    }
  }

  const inlineDataUrl = await compressImageToDataUrl(file, inlineMaxLength);
  return { url: inlineDataUrl, storagePath: 'firestore-inline' };
}

export async function fetchBookingRequirements(
  bookingId: string
): Promise<BookingRequirementDoc[]> {
  if (!db || !isValidEntityId(bookingId)) return [];
  const path = `bookings/${bookingId}/requirements`;
  try {
    const snap = await getDocs(query(collection(db, path), limit(10)));
    return snap.docs.map((d) => d.data() as BookingRequirementDoc);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function submitPaymentProof(input: {
  booking: Booking;
  customerId: string;
  customerName: string;
  amount: number;
  method: Exclude<PaymentMethod, 'CASH'>;
  referenceNumber: string;
  paymentDate: string;
  proofFile: File;
  notes?: string;
}): Promise<Payment> {
  if (!db) throw new Error('Database not initialized.');
  if (input.amount <= 0) throw new Error('Payment amount must be greater than zero.');
  if (!input.referenceNumber.trim()) throw new Error('Please enter the payment reference number.');

  const { url, storagePath } = await uploadImageAsset(
    `payment-proofs/${input.customerId}/${input.booking.id}`,
    input.proofFile,
    5
  );

  const paymentId = makeId('pay');
  const path = `payments/${paymentId}`;
  const paymentPayload: Record<string, unknown> = {
    id: paymentId,
    bookingId: input.booking.id,
    bookingRef: input.booking.bookingRef,
    customerId: input.customerId,
    customerName: sanitizeString(input.customerName, 120),
    vehicleName: sanitizeString(input.booking.vehicleName, 120),
    amount: Math.round(input.amount * 100) / 100,
    method: input.method,
    referenceNumber: sanitizeString(input.referenceNumber, 100),
    paymentDate: sanitizeString(input.paymentDate, 40),
    proofUrl: sanitizeString(url, 380000),
    proofStoragePath: sanitizeString(storagePath, 400),
    status: 'SUBMITTED',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (input.notes?.trim()) {
    paymentPayload.notes = sanitizeString(input.notes, 500);
  }

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'payments', paymentId), paymentPayload);
    batch.update(doc(db, 'bookings', input.booking.id), {
      paymentStatus: 'SUBMITTED',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
    return paymentPayload as unknown as Payment;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

// ==========================================
// ADMIN DASHBOARD SERVICES
// ==========================================

export interface AdminSnapshot {
  vehicles: Vehicle[];
  bookings: Booking[];
  payments: Payment[];
  users: UserProfile[];
  schedules: Record<string, VehicleSchedule>;
  logs: AdminActivityLog[];
  admins: AdminRecord[];
  publicSettings: PublicBusinessSettings;
  paymentSettings: PaymentInstructionSettings;
}

export async function fetchAllAdminData(): Promise<AdminSnapshot> {
  if (!db) throw new Error('Database not initialized.');
  try {
    const [
      vehSnap,
      bkSnap,
      paySnap,
      userSnap,
      schedSnap,
      logSnap,
      adminSnap,
      pubSnap,
      payMethodSnap,
    ] = await Promise.all([
      getDocs(query(collection(db, 'vehicles'), limit(150))),
      getDocs(query(collection(db, 'bookings'), orderBy('createdAt', 'desc'), limit(300))),
      getDocs(query(collection(db, 'payments'), orderBy('createdAt', 'desc'), limit(300))),
      getDocs(query(collection(db, 'users'), limit(300))),
      getDocs(query(collection(db, 'vehicleSchedules'), limit(150))),
      getDocs(query(collection(db, 'adminActivityLogs'), orderBy('createdAt', 'desc'), limit(200))),
      getDocs(query(collection(db, 'admins'), limit(50))),
      getDoc(doc(db, 'businessSettings', 'public')),
      getDoc(doc(db, 'businessSettings', 'paymentMethods')),
    ]);

    const schedules: Record<string, VehicleSchedule> = {};
    schedSnap.forEach((d) => {
      schedules[d.id] = d.data() as VehicleSchedule;
    });

    return {
      vehicles: vehSnap.docs.map((d) => d.data() as Vehicle),
      bookings: bkSnap.docs.map((d) => d.data() as Booking),
      payments: paySnap.docs.map((d) => d.data() as Payment),
      users: userSnap.docs.map((d) => d.data() as UserProfile),
      schedules,
      logs: logSnap.docs.map((d) => d.data() as AdminActivityLog),
      admins: adminSnap.docs.map((d) => d.data() as AdminRecord),
      publicSettings: pubSnap.exists()
        ? { ...DEFAULT_PUBLIC_SETTINGS, ...(pubSnap.data() as Partial<PublicBusinessSettings>) }
        : DEFAULT_PUBLIC_SETTINGS,
      paymentSettings: payMethodSnap.exists()
        ? {
            ...DEFAULT_PAYMENT_INSTRUCTIONS,
            ...(payMethodSnap.data() as Partial<PaymentInstructionSettings>),
          }
        : DEFAULT_PAYMENT_INSTRUCTIONS,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin_dashboard');
  }
}

export async function approveBookingTransaction(
  bookingId: string,
  adminNotes?: string
): Promise<void> {
  if (!db) throw new Error('Database not initialized.');
  const path = `bookings/${bookingId}`;
  try {
    await runTransaction(db, async (tx) => {
      const bookingRef = doc(db, 'bookings', bookingId);
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists()) throw new Error('Booking not found.');
      const booking = bookingSnap.data() as Booking;

      if (booking.status !== 'PENDING') {
        throw new Error(`Cannot approve booking with status ${booking.status}.`);
      }
      if (booking.expiresAtMs && Date.now() > booking.expiresAtMs) {
        throw new Error('This pending booking request has passed its expiration window.');
      }

      const vehicleRef = doc(db, 'vehicles', booking.vehicleId);
      const vehicleSnap = await tx.get(vehicleRef);
      if (!vehicleSnap.exists()) throw new Error('Vehicle no longer exists.');
      const vehicle = vehicleSnap.data() as Vehicle;
      if (vehicle.status !== 'ACTIVE') {
        throw new Error(`Vehicle is currently marked as ${vehicle.status} and cannot be confirmed.`);
      }

      const scheduleRef = doc(db, 'vehicleSchedules', booking.vehicleId);
      const scheduleSnap = await tx.get(scheduleRef);
      const existingSchedule = scheduleSnap.exists()
        ? (scheduleSnap.data() as VehicleSchedule)
        : undefined;

      const conflicts = findScheduleConflicts(
        existingSchedule,
        booking.pickupAtMs,
        booking.returnAtMs,
        booking.id
      );
      if (conflicts.length > 0) {
        const conflictRefs = conflicts.map((c) => c.bookingRef).join(', ');
        throw new Error(
          `Double-booking prevented: overlaps with confirmed reservation(s) ${conflictRefs}.`
        );
      }

      const nextSlots = { ...(existingSchedule?.activeSlots || {}) };
      nextSlots[booking.id] = {
        bookingId: booking.id,
        bookingRef: booking.bookingRef,
        startMs: booking.pickupAtMs,
        endMs: booking.returnAtMs,
        status: 'CONFIRMED',
      };

      tx.update(bookingRef, {
        status: 'CONFIRMED',
        adminNotes: sanitizeString(adminNotes ?? booking.adminNotes ?? '', 1000),
        updatedAt: serverTimestamp(),
      });

      tx.set(scheduleRef, {
        vehicleId: booking.vehicleId,
        activeSlots: nextSlots,
        updatedAt: serverTimestamp(),
      });

      const log = buildAdminLogPayload(
        'APPROVE_BOOKING',
        'booking',
        booking.id,
        `Approved reservation ${booking.bookingRef} (${booking.vehicleName})`
      );
      tx.set(doc(db, 'adminActivityLogs', log.id), log.data);
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateBookingStatusAdmin(
  bookingId: string,
  newStatus: BookingStatus,
  options?: { reason?: string; adminNotes?: string; extraCharges?: number; discountAmount?: number }
): Promise<void> {
  if (!db) throw new Error('Database not initialized.');
  const path = `bookings/${bookingId}`;
  try {
    await runTransaction(db, async (tx) => {
      const bookingRef = doc(db, 'bookings', bookingId);
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists()) throw new Error('Booking not found.');
      const booking = bookingSnap.data() as Booking;

      const scheduleRef = doc(db, 'vehicleSchedules', booking.vehicleId);
      const scheduleSnap = await tx.get(scheduleRef);
      const existingSchedule = scheduleSnap.exists()
        ? (scheduleSnap.data() as VehicleSchedule)
        : undefined;

      const nextSlots = { ...(existingSchedule?.activeSlots || {}) };
      const shouldOccupySlot = newStatus === 'CONFIRMED' || newStatus === 'ACTIVE';

      if (shouldOccupySlot) {
        const conflicts = findScheduleConflicts(
          existingSchedule,
          booking.pickupAtMs,
          booking.returnAtMs,
          booking.id
        );
        if (conflicts.length > 0) {
          throw new Error(
            `Schedule conflict with ${conflicts.map((c) => c.bookingRef).join(', ')}.`
          );
        }
        nextSlots[booking.id] = {
          bookingId: booking.id,
          bookingRef: booking.bookingRef,
          startMs: booking.pickupAtMs,
          endMs: booking.returnAtMs,
          status: newStatus === 'ACTIVE' ? 'ACTIVE' : 'CONFIRMED',
        };
      } else {
        delete nextSlots[booking.id];
      }

      const extraCharges = options?.extraCharges ?? booking.extraCharges;
      const discountAmount = options?.discountAmount ?? booking.discountAmount;
      const totalAmount = Math.max(
        0,
        Math.round(booking.baseRate + booking.driverFee + extraCharges - discountAmount)
      );
      const balanceDue = Math.max(0, totalAmount - booking.amountPaid);

      const updateFields: Record<string, unknown> = {
        status: newStatus,
        extraCharges,
        discountAmount,
        totalAmount,
        balanceDue,
        updatedAt: serverTimestamp(),
      };
      if (options?.adminNotes !== undefined) {
        updateFields.adminNotes = sanitizeString(options.adminNotes, 1000);
      }
      if (options?.reason !== undefined) {
        updateFields.cancellationReason = sanitizeString(options.reason, 500);
      }

      tx.update(bookingRef, updateFields);
      if (scheduleSnap.exists() || shouldOccupySlot) {
        tx.set(scheduleRef, {
          vehicleId: booking.vehicleId,
          activeSlots: nextSlots,
          updatedAt: serverTimestamp(),
        });
      }

      const log = buildAdminLogPayload(
        `BOOKING_${newStatus}`,
        'booking',
        booking.id,
        `Updated ${booking.bookingRef} status to ${newStatus}`
      );
      tx.set(doc(db, 'adminActivityLogs', log.id), log.data);
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function verifyOrRejectPaymentTransaction(
  paymentId: string,
  decision: 'VERIFIED' | 'REJECTED',
  reasonOrNote?: string
): Promise<void> {
  if (!db) throw new Error('Database not initialized.');
  const path = `payments/${paymentId}`;
  const verifierEmail = sanitizeString(auth?.currentUser?.email || 'admin', 180);

  try {
    await runTransaction(db, async (tx) => {
      const paymentRef = doc(db, 'payments', paymentId);
      const paymentSnap = await tx.get(paymentRef);
      if (!paymentSnap.exists()) throw new Error('Payment record not found.');
      const payment = paymentSnap.data() as Payment;

      if (payment.status !== 'SUBMITTED') {
        throw new Error(`Payment is already marked as ${payment.status}.`);
      }

      const bookingRef = doc(db, 'bookings', payment.bookingId);
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists()) throw new Error('Linked booking not found.');
      const booking = bookingSnap.data() as Booking;

      if (decision === 'VERIFIED') {
        const newAmountPaid = Math.round(((booking.amountPaid || 0) + payment.amount) * 100) / 100;
        const newBalanceDue = Math.max(0, Math.round((booking.totalAmount - newAmountPaid) * 100) / 100);

        tx.update(paymentRef, {
          status: 'VERIFIED',
          verifiedBy: verifierEmail,
          notes: sanitizeString(reasonOrNote ?? payment.notes ?? '', 500),
          updatedAt: serverTimestamp(),
        });

        tx.update(bookingRef, {
          amountPaid: newAmountPaid,
          balanceDue: newBalanceDue,
          paymentStatus: 'VERIFIED',
          updatedAt: serverTimestamp(),
        });
      } else {
        tx.update(paymentRef, {
          status: 'REJECTED',
          verifiedBy: verifierEmail,
          rejectionReason: sanitizeString(reasonOrNote || 'Proof could not be verified', 400),
          updatedAt: serverTimestamp(),
        });

        tx.update(bookingRef, {
          paymentStatus: booking.amountPaid > 0 ? 'VERIFIED' : 'REJECTED',
          updatedAt: serverTimestamp(),
        });
      }

      const log = buildAdminLogPayload(
        `PAYMENT_${decision}`,
        'payment',
        payment.id,
        `${decision} ${payment.method} payment of ${payment.amount} for ${payment.bookingRef}`
      );
      tx.set(doc(db, 'adminActivityLogs', log.id), log.data);
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function recordManualPaymentTransaction(input: {
  bookingId: string;
  amount: number;
  method: PaymentMethod;
  referenceNumber: string;
  paymentDate: string;
  notes?: string;
}): Promise<void> {
  if (!db) throw new Error('Database not initialized.');
  if (input.amount <= 0) throw new Error('Amount must be greater than zero.');
  const paymentId = makeId('pay');
  const verifierEmail = sanitizeString(auth?.currentUser?.email || 'admin', 180);

  try {
    await runTransaction(db, async (tx) => {
      const bookingRef = doc(db, 'bookings', input.bookingId);
      const bookingSnap = await tx.get(bookingRef);
      if (!bookingSnap.exists()) throw new Error('Booking not found.');
      const booking = bookingSnap.data() as Booking;

      const newAmountPaid = Math.round(((booking.amountPaid || 0) + input.amount) * 100) / 100;
      const newBalanceDue = Math.max(0, Math.round((booking.totalAmount - newAmountPaid) * 100) / 100);

      const paymentPayload: Record<string, unknown> = {
        id: paymentId,
        bookingId: booking.id,
        bookingRef: booking.bookingRef,
        customerId: booking.customerId,
        customerName: booking.customerName,
        vehicleName: booking.vehicleName,
        amount: Math.round(input.amount * 100) / 100,
        method: input.method,
        referenceNumber: sanitizeString(input.referenceNumber, 100),
        paymentDate: sanitizeString(input.paymentDate, 40),
        status: 'VERIFIED',
        verifiedBy: verifierEmail,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (input.notes?.trim()) {
        paymentPayload.notes = sanitizeString(input.notes, 500);
      }

      tx.set(doc(db, 'payments', paymentId), paymentPayload);
      tx.update(bookingRef, {
        amountPaid: newAmountPaid,
        balanceDue: newBalanceDue,
        paymentStatus: 'VERIFIED',
        updatedAt: serverTimestamp(),
      });

      const log = buildAdminLogPayload(
        'RECORD_MANUAL_PAYMENT',
        'payment',
        paymentId,
        `Recorded verified ${input.method} payment (${input.amount}) for ${booking.bookingRef}`
      );
      tx.set(doc(db, 'adminActivityLogs', log.id), log.data);
    });
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `payments/${paymentId}`);
  }
}

export async function saveVehicleAdmin(
  vehicleInput: Omit<Vehicle, 'createdAt' | 'updatedAt'>,
  isNew: boolean
): Promise<void> {
  if (!db) throw new Error('Database not initialized.');
  const id = isNew ? makeId('veh') : vehicleInput.id;
  if (!isValidEntityId(id)) throw new Error('Invalid vehicle ID.');
  const path = `vehicles/${id}`;

  const safeImages = (vehicleInput.images || []).filter((u) => isSafeUrl(u)).slice(0, 6);
  const safeInclusions = (vehicleInput.inclusions || [])
    .map((s) => sanitizeString(s, 140))
    .filter(Boolean)
    .slice(0, 15);
  const safeExclusions = (vehicleInput.exclusions || [])
    .map((s) => sanitizeString(s, 140))
    .filter(Boolean)
    .slice(0, 15);

  const payload: Record<string, unknown> = {
    id,
    name: sanitizeString(vehicleInput.name, 120),
    brand: sanitizeString(vehicleInput.brand, 60),
    model: sanitizeString(vehicleInput.model, 80),
    year: Number(vehicleInput.year) || new Date().getFullYear(),
    category: vehicleInput.category,
    plateNumber: sanitizeString(vehicleInput.plateNumber, 24),
    transmission: vehicleInput.transmission,
    fuelType: vehicleInput.fuelType,
    seats: Math.max(1, Math.min(30, Number(vehicleInput.seats) || 5)),
    luggageCapacity: Math.max(0, Math.min(30, Number(vehicleInput.luggageCapacity) || 2)),
    dailyRate: Math.max(0, Number(vehicleInput.dailyRate) || 0),
    hourlyRate: Math.max(0, Number(vehicleInput.hourlyRate) || 0),
    packageRate3Days: Math.max(0, Number(vehicleInput.packageRate3Days) || 0),
    packageRate7Days: Math.max(0, Number(vehicleInput.packageRate7Days) || 0),
    northLuzonDailyRate: Math.max(0, Number(vehicleInput.northLuzonDailyRate) || 0),
    northLuzonPackageRate3Days: Math.max(0, Number(vehicleInput.northLuzonPackageRate3Days) || 0),
    northLuzonPackageRate7Days: Math.max(0, Number(vehicleInput.northLuzonPackageRate7Days) || 0),
    depositAmount: Math.max(0, Number(vehicleInput.depositAmount) || 0),
    lateReturnHourlyFee: Math.max(0, Number(vehicleInput.lateReturnHourlyFee) || 0),
    extraDriverFeePerDay: Math.max(0, Number(vehicleInput.extraDriverFeePerDay) || 0),
    description: sanitizeString(vehicleInput.description || '', 2000),
    inclusions: safeInclusions,
    exclusions: safeExclusions,
    images: safeImages,
    status: vehicleInput.status,
    isSampleData: Boolean(vehicleInput.isSampleData),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    if (isNew) {
      payload.createdAt = serverTimestamp();
      batch.set(doc(db, 'vehicles', id), payload);
    } else {
      const existingSnap = await getDoc(doc(db, 'vehicles', id));
      if (!existingSnap.exists()) throw new Error('Vehicle not found.');
      payload.createdAt = existingSnap.data().createdAt;
      batch.set(doc(db, 'vehicles', id), payload);
    }

    const log = buildAdminLogPayload(
      isNew ? 'CREATE_VEHICLE' : 'UPDATE_VEHICLE',
      'vehicle',
      id,
      `${isNew ? 'Added' : 'Updated'} vehicle ${payload.name} (${payload.plateNumber})`
    );
    batch.set(doc(db, 'adminActivityLogs', log.id), log.data);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteVehicleSafeAdmin(vehicle: Vehicle, allBookings: Booking[]): Promise<void> {
  if (!db) throw new Error('Database not initialized.');
  const linked = allBookings.some(
    (b) =>
      b.vehicleId === vehicle.id &&
      ['PENDING', 'CONFIRMED', 'ACTIVE', 'CANCELLATION_REQUESTED'].includes(b.status)
  );
  if (linked) {
    throw new Error(
      'Cannot permanently delete a vehicle with active, pending, or confirmed reservations. Archive the vehicle instead.'
    );
  }

  const path = `vehicles/${vehicle.id}`;
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'vehicles', vehicle.id));
    batch.delete(doc(db, 'vehicleSchedules', vehicle.id));
    const log = buildAdminLogPayload(
      'DELETE_VEHICLE',
      'vehicle',
      vehicle.id,
      `Deleted vehicle ${vehicle.name} (${vehicle.plateNumber})`
    );
    batch.set(doc(db, 'adminActivityLogs', log.id), log.data);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function savePublicSettingsAdmin(settings: PublicBusinessSettings): Promise<void> {
  if (!db) throw new Error('Database not initialized.');
  const path = 'businessSettings/public';
  const payload: Record<string, unknown> = {
    businessName: sanitizeString(settings.businessName, 120),
    tagline: sanitizeString(settings.tagline || '', 240),
    phone: sanitizeString(settings.phone || '', 80),
    email: sanitizeString(settings.email || '', 160),
    facebookUrl: sanitizeString(settings.facebookUrl || '', 300),
    address: sanitizeString(settings.address || '', 300),
    businessHours: sanitizeString(settings.businessHours || '', 160),
    timezone: sanitizeString(settings.timezone || DEFAULT_TIMEZONE, 64),
    currency: sanitizeString(settings.currency || 'PHP', 10),
    cancellationPolicy: sanitizeString(settings.cancellationPolicy || '', 3000),
    rentalTerms: sanitizeString(settings.rentalTerms || '', 4000),
    pendingExpirationHours: Math.max(0, Math.min(720, Number(settings.pendingExpirationHours) || 0)),
    cancellationCutoffHours: Math.max(0, Math.min(720, Number(settings.cancellationCutoffHours) || 0)),
    defaultDepositPercent: Math.max(0, Math.min(100, Number(settings.defaultDepositPercent) || 0)),
    hourlyRateEnabled: Boolean(settings.hourlyRateEnabled),
    extraDriverFeePerDay: Math.max(0, Number(settings.extraDriverFeePerDay) || 0),
    faqs: (settings.faqs || [])
      .slice(0, 30)
      .map((f) => ({
        question: sanitizeString(f.question, 240),
        answer: sanitizeString(f.answer, 1200),
      }))
      .filter((f) => f.question && f.answer),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businessSettings', 'public'), payload);
    const log = buildAdminLogPayload(
      'UPDATE_PUBLIC_SETTINGS',
      'businessSettings',
      'public',
      'Updated business profile, policies, and pricing configuration'
    );
    batch.set(doc(db, 'adminActivityLogs', log.id), log.data);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function savePaymentMethodsAdmin(
  settings: PaymentInstructionSettings
): Promise<void> {
  if (!db) throw new Error('Database not initialized.');
  const path = 'businessSettings/paymentMethods';
  const payload = {
    gcashEnabled: Boolean(settings.gcashEnabled),
    gcashAccountName: sanitizeString(settings.gcashAccountName || '', 120),
    gcashNumber: sanitizeString(settings.gcashNumber || '', 60),
    gcashNotes: sanitizeString(settings.gcashNotes || '', 600),
    bankEnabled: Boolean(settings.bankEnabled),
    bankName: sanitizeString(settings.bankName || '', 120),
    bankAccountName: sanitizeString(settings.bankAccountName || '', 120),
    bankAccountNumber: sanitizeString(settings.bankAccountNumber || '', 80),
    bankNotes: sanitizeString(settings.bankNotes || '', 600),
    cashEnabled: Boolean(settings.cashEnabled),
    cashNotes: sanitizeString(settings.cashNotes || '', 600),
    updatedAt: serverTimestamp(),
  };

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'businessSettings', 'paymentMethods'), payload);
    const log = buildAdminLogPayload(
      'UPDATE_PAYMENT_SETTINGS',
      'businessSettings',
      'paymentMethods',
      'Updated manual GCash, bank transfer, and cash instructions'
    );
    batch.set(doc(db, 'adminActivityLogs', log.id), log.data);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function seedSampleVehiclesAndSettingsAdmin(): Promise<number> {
  if (!db) throw new Error('Database not initialized.');
  try {
    const batch = writeBatch(db);
    let count = 0;
    for (const v of SAMPLE_VEHICLES) {
      batch.set(doc(db, 'vehicles', v.id), {
        ...v,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      count++;
    }
    const pubSnap = await getDoc(doc(db, 'businessSettings', 'public'));
    if (!pubSnap.exists()) {
      batch.set(doc(db, 'businessSettings', 'public'), {
        ...DEFAULT_PUBLIC_SETTINGS,
        updatedAt: serverTimestamp(),
      });
    }
    const paySnap = await getDoc(doc(db, 'businessSettings', 'paymentMethods'));
    if (!paySnap.exists()) {
      batch.set(doc(db, 'businessSettings', 'paymentMethods'), {
        ...DEFAULT_PAYMENT_INSTRUCTIONS,
        updatedAt: serverTimestamp(),
      });
    }
    const log = buildAdminLogPayload(
      'SEED_SAMPLE_FLEET',
      'vehicles',
      'sample_batch',
      `Published ${count} sample vehicles and placeholder business settings`
    );
    batch.set(doc(db, 'adminActivityLogs', log.id), log.data);
    await batch.commit();
    return count;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'vehicles');
  }
}

export async function expireStalePendingBookingsAdmin(bookings: Booking[]): Promise<number> {
  if (!db) return 0;
  const now = Date.now();
  const stale = bookings.filter(
    (b) => b.status === 'PENDING' && b.expiresAtMs && b.expiresAtMs < now
  );
  if (stale.length === 0) return 0;

  try {
    const batch = writeBatch(db);
    for (const bk of stale.slice(0, 25)) {
      batch.update(doc(db, 'bookings', bk.id), {
        status: 'EXPIRED',
        updatedAt: serverTimestamp(),
      });
    }
    const log = buildAdminLogPayload(
      'EXPIRE_PENDING_BOOKINGS',
      'booking',
      'batch',
      `Expired ${Math.min(25, stale.length)} overdue pending reservation(s)`
    );
    batch.set(doc(db, 'adminActivityLogs', log.id), log.data);
    await batch.commit();
    return Math.min(25, stale.length);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'bookings');
  }
}

export async function grantAdminAccess(targetUid: string, targetEmail: string): Promise<void> {
  if (!db) throw new Error('Database not initialized.');
  if (!isValidEntityId(targetUid)) throw new Error('Invalid User UID.');
  if (!isValidEmail(targetEmail)) throw new Error('Invalid email address.');
  const actorEmail = sanitizeString(auth?.currentUser?.email || 'admin', 180);

  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'admins', targetUid), {
      uid: targetUid,
      email: sanitizeString(targetEmail, 180),
      assignedBy: actorEmail,
      createdAt: serverTimestamp(),
    });
    const userSnap = await getDoc(doc(db, 'users', targetUid));
    if (userSnap.exists()) {
      batch.update(doc(db, 'users', targetUid), {
        role: 'ADMIN',
        updatedAt: serverTimestamp(),
      });
    }
    const log = buildAdminLogPayload(
      'GRANT_ADMIN',
      'admin',
      targetUid,
      `Granted ADMIN access to ${targetEmail}`
    );
    batch.set(doc(db, 'adminActivityLogs', log.id), log.data);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${targetUid}`);
  }
}

export async function revokeAdminAccess(targetUid: string, targetEmail: string): Promise<void> {
  if (!db) throw new Error('Database not initialized.');
  if (auth?.currentUser?.uid === targetUid) {
    throw new Error('You cannot revoke your own active administrator access.');
  }
  try {
    const batch = writeBatch(db);
    batch.delete(doc(db, 'admins', targetUid));
    const userSnap = await getDoc(doc(db, 'users', targetUid));
    if (userSnap.exists()) {
      batch.update(doc(db, 'users', targetUid), {
        role: 'CUSTOMER',
        updatedAt: serverTimestamp(),
      });
    }
    const log = buildAdminLogPayload(
      'REVOKE_ADMIN',
      'admin',
      targetUid,
      `Revoked ADMIN access from ${targetEmail}`
    );
    batch.set(doc(db, 'adminActivityLogs', log.id), log.data);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `admins/${targetUid}`);
  }
}

export { timestampToMillis };
