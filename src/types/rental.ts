export type UserRole = 'CUSTOMER' | 'ADMIN';

export type VehicleCategory = 'Sedan' | 'SUV' | 'MPV' | 'Van' | 'Pickup' | 'Luxury';
export type TransmissionType = 'Automatic' | 'Manual';
export type FuelType = 'Gasoline' | 'Diesel' | 'Hybrid' | 'Electric';
export type VehicleStatus = 'ACTIVE' | 'MAINTENANCE' | 'ARCHIVED';

export type RentalType = 'Self-Drive' | 'With Driver';
export type DestinationZone = 'STANDARD' | 'NORTH_LUZON';

export type BookingStatus =
  | 'PENDING'
  | 'CONFIRMED'
  | 'ACTIVE'
  | 'COMPLETED'
  | 'REJECTED'
  | 'CANCELLED'
  | 'CANCELLATION_REQUESTED'
  | 'EXPIRED';

export type PaymentStatus = 'UNPAID' | 'SUBMITTED' | 'VERIFIED' | 'REJECTED';
export type PaymentMethod = 'GCASH' | 'BANK_TRANSFER' | 'CASH';
export type PaymentRecordStatus = 'SUBMITTED' | 'VERIFIED' | 'REJECTED';

export interface UserProfile {
  uid: string;
  email: string;
  fullName: string;
  phone?: string;
  address?: string;
  role: UserRole;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface AdminRecord {
  uid: string;
  email: string;
  assignedBy: string;
  createdAt: unknown;
}

export interface Vehicle {
  id: string;
  name: string;
  brand: string;
  model: string;
  year: number;
  category: VehicleCategory;
  plateNumber: string;
  transmission: TransmissionType;
  fuelType: FuelType;
  seats: number;
  luggageCapacity: number;
  dailyRate: number;
  hourlyRate?: number;
  packageRate3Days?: number;
  packageRate7Days?: number;
  northLuzonDailyRate?: number;
  northLuzonPackageRate3Days?: number;
  northLuzonPackageRate7Days?: number;
  depositAmount: number;
  lateReturnHourlyFee?: number;
  extraDriverFeePerDay?: number;
  description?: string;
  inclusions?: string[];
  exclusions?: string[];
  images?: string[];
  status: VehicleStatus;
  isSampleData?: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface ConfirmedScheduleSlot {
  bookingId: string;
  bookingRef: string;
  startMs: number;
  endMs: number;
  status: 'CONFIRMED' | 'ACTIVE';
}

export interface VehicleSchedule {
  vehicleId: string;
  activeSlots: Record<string, ConfirmedScheduleSlot>;
  updatedAt: unknown;
}

export interface Booking {
  id: string;
  bookingRef: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  customerAddress: string;
  vehicleId: string;
  vehicleName: string;
  vehiclePlate?: string;
  vehicleImage?: string;
  pickupAtMs: number;
  returnAtMs: number;
  pickupAtIso: string;
  returnAtIso: string;
  timezone: string;
  pickupLocation: string;
  destination: string;
  destinationZone?: DestinationZone;
  rentalType: RentalType;
  specialRequests?: string;
  durationDays: number;
  durationHours: number;
  baseRate: number;
  driverFee: number;
  extraCharges: number;
  discountAmount: number;
  totalAmount: number;
  requiredDeposit: number;
  amountPaid: number;
  balanceDue: number;
  status: BookingStatus;
  paymentStatus: PaymentStatus;
  expiresAtMs?: number;
  adminNotes?: string;
  cancellationReason?: string;
  requirementsSubmitted?: boolean;
  hasSeparateDriver?: boolean;
  designatedDriverName?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export type BookingRequirementKey =
  | 'driverLicenseFront'
  | 'ltoPortalQr'
  | 'governmentId'
  | 'proofOfAddress'
  | 'bookerValidId1'
  | 'bookerValidId2';

export interface BookingRequirementDoc {
  id: BookingRequirementKey;
  bookingId: string;
  customerId: string;
  label: string;
  imageUrl: string;
  storagePath?: string;
  createdAt: unknown;
}

export interface Payment {
  id: string;
  bookingId: string;
  bookingRef: string;
  customerId: string;
  customerName?: string;
  vehicleName?: string;
  amount: number;
  method: PaymentMethod;
  referenceNumber: string;
  paymentDate: string;
  proofUrl?: string;
  proofStoragePath?: string;
  status: PaymentRecordStatus;
  notes?: string;
  verifiedBy?: string;
  rejectionReason?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface PublicBusinessSettings {
  businessName: string;
  tagline?: string;
  phone?: string;
  email?: string;
  facebookUrl?: string;
  address?: string;
  businessHours?: string;
  timezone: string;
  currency: string;
  cancellationPolicy?: string;
  rentalTerms?: string;
  pendingExpirationHours?: number;
  cancellationCutoffHours?: number;
  defaultDepositPercent?: number;
  hourlyRateEnabled?: boolean;
  extraDriverFeePerDay?: number;
  faqs?: FaqItem[];
  updatedAt: unknown;
}

export interface PaymentInstructionSettings {
  gcashEnabled: boolean;
  gcashAccountName?: string;
  gcashNumber?: string;
  gcashNotes?: string;
  bankEnabled: boolean;
  bankName?: string;
  bankAccountName?: string;
  bankAccountNumber?: string;
  bankNotes?: string;
  cashEnabled: boolean;
  cashNotes?: string;
  updatedAt: unknown;
}

export interface AdminActivityLog {
  id: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  summary: string;
  createdAt: unknown;
}

export interface PriceEstimate {
  durationHours: number;
  durationDays: number;
  destinationZone?: DestinationZone;
  rateLabel: string;
  baseRate: number;
  driverFee: number;
  extraCharges: number;
  discountAmount: number;
  totalAmount: number;
  requiredDeposit: number;
  remainingBalance: number;
}
