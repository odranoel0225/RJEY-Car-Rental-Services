import type {
  ConfirmedScheduleSlot,
  DestinationZone,
  PriceEstimate,
  PublicBusinessSettings,
  RentalType,
  Vehicle,
  VehicleSchedule,
} from '../types/rental';

export const DEFAULT_TIMEZONE = 'Asia/Manila';
export const SELF_DRIVE_DELIVERY_FEE = 300;
export const RJEY_GOOGLE_MAPS_URL =
  'https://www.google.com/maps/search/?api=1&query=RJEY+CAR+RENTAL+4005+Katipunan+St+Calmar+Homes+Lucena+City+Quezon';

export const DESTINATION_ZONE_LABELS: Record<DestinationZone, string> = {
  STANDARD: 'Standard Rate (Quezon / South Luzon / Metro Manila)',
  NORTH_LUZON: 'North Luzon Rate',
};

const NORTH_LUZON_KEYWORDS = [
  'north luzon',
  'baguio',
  'benguet',
  'sagada',
  'la union',
  'elyu',
  'san juan',
  'pangasinan',
  'bolinao',
  'hundred islands',
  'alaminos',
  'dagupan',
  'ilocos',
  'vigan',
  'laoag',
  'pagudpud',
  'paoay',
  'tuguegarao',
  'cagayan',
  'isabela',
  'nueva vizcaya',
  'nueva ecija',
  'banaue',
  'ifugao',
  'kalinga',
  'apayao',
  'mountain province',
  'baler',
  'aurora',
  'zambales',
  'subic',
  'bataan',
  'pampanga',
  'clark',
  'angeles',
  'tarlac',
  'olongapo',
  'urdaneta',
  'lingayen',
  'bontoc',
  'cauayan',
  'ilagan',
];

export function isNorthLuzonDestinationText(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return false;
  return NORTH_LUZON_KEYWORDS.some((kw) => normalized.includes(kw));
}

export function getVehicleRatesForZone(
  vehicle: Vehicle,
  destinationZone: DestinationZone = 'STANDARD'
): {
  dailyRate: number;
  hourlyRate: number;
  packageRate3Days: number;
  packageRate7Days: number;
  isNorthLuzonRate: boolean;
} {
  if (destinationZone === 'NORTH_LUZON') {
    const hasCustomDaily = Boolean(vehicle.northLuzonDailyRate && vehicle.northLuzonDailyRate > 0);
    const hasCustom3Days = Boolean(
      vehicle.northLuzonPackageRate3Days && vehicle.northLuzonPackageRate3Days > 0
    );
    const hasCustom7Days = Boolean(
      vehicle.northLuzonPackageRate7Days && vehicle.northLuzonPackageRate7Days > 0
    );
    return {
      dailyRate: hasCustomDaily ? vehicle.northLuzonDailyRate! : vehicle.dailyRate,
      hourlyRate: 0,
      packageRate3Days: hasCustom3Days
        ? vehicle.northLuzonPackageRate3Days!
        : hasCustomDaily
          ? 0
          : vehicle.packageRate3Days || 0,
      packageRate7Days: hasCustom7Days
        ? vehicle.northLuzonPackageRate7Days!
        : hasCustomDaily
          ? 0
          : vehicle.packageRate7Days || 0,
      isNorthLuzonRate: true,
    };
  }

  return {
    dailyRate: vehicle.dailyRate,
    hourlyRate: vehicle.hourlyRate || 0,
    packageRate3Days: vehicle.packageRate3Days || 0,
    packageRate7Days: vehicle.packageRate7Days || 0,
    isNorthLuzonRate: false,
  };
}

export function formatCurrency(amount: number, currency = 'PHP'): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  try {
    return new Intl.NumberFormat('en-PH', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(safe);
  } catch {
    return `${currency} ${safe.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  }
}

export function formatDateTimeInTz(
  epochMs: number,
  timezone = DEFAULT_TIMEZONE,
  includeTime = true
): string {
  if (!epochMs || !Number.isFinite(epochMs)) return '—';
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timezone || DEFAULT_TIMEZONE,
      year: 'numeric',
      month: 'short',
      day: '2-digit',
      ...(includeTime
        ? {
            hour: '2-digit',
            minute: '2-digit',
            hour12: true,
          }
        : {}),
    }).format(new Date(epochMs));
  } catch {
    return new Date(epochMs).toLocaleString();
  }
}

/**
 * Parses a local datetime input ("YYYY-MM-DDTHH:mm") as an exact instant in Asia/Manila (+08:00)
 * or falls back to Intl offset calculation for arbitrary IANA timezones.
 */
export function parseDateTimeInTimezone(localDateTimeStr: string, timezone = DEFAULT_TIMEZONE): number {
  if (!localDateTimeStr) return NaN;
  const match = localDateTimeStr.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})$/);
  if (!match) {
    const parsed = Date.parse(localDateTimeStr);
    return Number.isNaN(parsed) ? NaN : parsed;
  }

  const [, y, m, d, hh, mm] = match;
  if (timezone === 'Asia/Manila') {
    return Date.parse(`${y}-${m}-${d}T${hh}:${mm}:00+08:00`);
  }

  // Generic IANA timezone conversion using Intl.DateTimeFormat
  const utcGuess = Date.UTC(Number(y), Number(m) - 1, Number(d), Number(hh), Number(mm), 0);
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: timezone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false,
    }).formatToParts(new Date(utcGuess));
    const map: Record<string, string> = {};
    for (const part of parts) {
      map[part.type] = part.value;
    }
    const tzAsUtc = Date.UTC(
      Number(map.year),
      Number(map.month) - 1,
      Number(map.day),
      Number(map.hour === '24' ? '0' : map.hour),
      Number(map.minute),
      Number(map.second)
    );
    const offset = tzAsUtc - utcGuess;
    return utcGuess - offset;
  } catch {
    return Date.parse(`${y}-${m}-${d}T${hh}:${mm}:00+08:00`);
  }
}

export function getDefaultDateTimeInputs(timezone = DEFAULT_TIMEZONE): {
  pickupStr: string;
  returnStr: string;
} {
  const now = new Date();
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  const twoDaysLater = new Date(now.getTime() + 48 * 60 * 60 * 1000);

  const formatYmd = (date: Date) => {
    try {
      const parts = new Intl.DateTimeFormat('en-CA', {
        timeZone: timezone,
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
      }).formatToParts(date);
      const map: Record<string, string> = {};
      parts.forEach((p) => {
        map[p.type] = p.value;
      });
      return `${map.year}-${map.month}-${map.day}`;
    } catch {
      return date.toISOString().slice(0, 10);
    }
  };

  return {
    pickupStr: `${formatYmd(tomorrow)}T09:00`,
    returnStr: `${formatYmd(twoDaysLater)}T09:00`,
  };
}

export function calculateRentalEstimate(
  vehicle: Vehicle,
  pickupAtMs: number,
  returnAtMs: number,
  rentalType: RentalType,
  settings: PublicBusinessSettings,
  extraCharges = 0,
  discountAmount = 0,
  destinationZone: DestinationZone = 'STANDARD'
): PriceEstimate | null {
  if (!Number.isFinite(pickupAtMs) || !Number.isFinite(returnAtMs) || returnAtMs <= pickupAtMs) {
    return null;
  }

  const diffMs = returnAtMs - pickupAtMs;
  const durationHours = Math.max(1, Math.ceil(diffMs / (60 * 60 * 1000)));
  const durationDays = Math.max(1, Math.ceil(durationHours / 24));

  const zoneRates = getVehicleRatesForZone(vehicle, destinationZone);
  const zoneSuffix = destinationZone === 'NORTH_LUZON' ? ' (North Luzon)' : '';

  let baseRate = 0;
  let rateLabel = '';

  const hourlyEnabled = Boolean(
    destinationZone === 'STANDARD' && settings.hourlyRateEnabled && zoneRates.hourlyRate > 0
  );
  if (hourlyEnabled && durationHours < 24 && zoneRates.hourlyRate > 0) {
    const hourlyTotal = durationHours * zoneRates.hourlyRate;
    if (hourlyTotal < zoneRates.dailyRate) {
      baseRate = hourlyTotal;
      rateLabel = `${durationHours} hr${durationHours > 1 ? 's' : ''} @ ${formatCurrency(zoneRates.hourlyRate, settings.currency)}/hr`;
    } else {
      baseRate = zoneRates.dailyRate;
      rateLabel = `1 day @ ${formatCurrency(zoneRates.dailyRate, settings.currency)}/day`;
    }
  } else if (durationDays >= 7 && zoneRates.packageRate7Days > 0) {
    const weeks = Math.floor(durationDays / 7);
    const remDays = durationDays % 7;
    baseRate = weeks * zoneRates.packageRate7Days + remDays * zoneRates.dailyRate;
    rateLabel =
      remDays > 0
        ? `${weeks} x 7-day pkg + ${remDays} day${remDays > 1 ? 's' : ''}${zoneSuffix}`
        : `${weeks} x 7-day package${zoneSuffix}`;
  } else if (durationDays >= 3 && zoneRates.packageRate3Days > 0) {
    const blocks = Math.floor(durationDays / 3);
    const remDays = durationDays % 3;
    baseRate = blocks * zoneRates.packageRate3Days + remDays * zoneRates.dailyRate;
    rateLabel =
      remDays > 0
        ? `${blocks} x 3-day pkg + ${remDays} day${remDays > 1 ? 's' : ''}${zoneSuffix}`
        : `${blocks} x 3-day package${zoneSuffix}`;
  } else {
    baseRate = durationDays * zoneRates.dailyRate;
    rateLabel = `${durationDays} day${durationDays > 1 ? 's' : ''} @ ${formatCurrency(zoneRates.dailyRate, settings.currency)}/day${zoneSuffix}`;
  }

  const perDayDriverFee =
    vehicle.extraDriverFeePerDay && vehicle.extraDriverFeePerDay > 0
      ? vehicle.extraDriverFeePerDay
      : settings.extraDriverFeePerDay ?? 0;

  const driverFee = rentalType === 'With Driver' ? durationDays * perDayDriverFee : 0;

  const safeExtra = Math.max(0, extraCharges);
  const safeDiscount = Math.max(0, discountAmount);
  const totalAmount = Math.max(0, Math.round(baseRate + driverFee + safeExtra - safeDiscount));

  const depositFromVehicle = vehicle.depositAmount ?? 0;
  const depositPercent = settings.defaultDepositPercent ?? 0;
  const computedPercentDeposit =
    depositPercent > 0 ? Math.round((totalAmount * depositPercent) / 100) : 0;
  const requiredDeposit = Math.min(
    totalAmount,
    depositFromVehicle > 0 ? depositFromVehicle : computedPercentDeposit
  );

  return {
    durationHours,
    durationDays,
    destinationZone,
    rateLabel,
    baseRate,
    driverFee,
    extraCharges: safeExtra,
    discountAmount: safeDiscount,
    totalAmount,
    requiredDeposit,
    remainingBalance: totalAmount,
  };
}

export function doIntervalsOverlap(
  aStart: number,
  aEnd: number,
  bStart: number,
  bEnd: number
): boolean {
  return aStart < bEnd && bStart < aEnd;
}

export function findScheduleConflicts(
  schedule: VehicleSchedule | undefined,
  pickupAtMs: number,
  returnAtMs: number,
  excludeBookingId?: string
): ConfirmedScheduleSlot[] {
  if (!schedule?.activeSlots) return [];
  return Object.values(schedule.activeSlots).filter((slot) => {
    if (excludeBookingId && slot.bookingId === excludeBookingId) return false;
    return doIntervalsOverlap(pickupAtMs, returnAtMs, slot.startMs, slot.endMs);
  });
}

export function timestampToMillis(value: unknown): number {
  if (!value) return 0;
  if (typeof value === 'number') return value;
  if (typeof value === 'string') {
    const t = Date.parse(value);
    return Number.isNaN(t) ? 0 : t;
  }
  if (typeof value === 'object' && value !== null && 'toMillis' in value) {
    const fn = (value as { toMillis?: () => number }).toMillis;
    if (typeof fn === 'function') return fn();
  }
  if (typeof value === 'object' && value !== null && 'seconds' in value) {
    const secs = (value as { seconds?: number }).seconds;
    if (typeof secs === 'number') return secs * 1000;
  }
  return 0;
}
