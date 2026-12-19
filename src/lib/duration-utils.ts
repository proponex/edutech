/**
 * Shared Dynamic Subscription Duration Utility
 * Single source of truth for validation, normalization, UTC calendar expiry calculation,
 * and display labels across payment verification, webhooks, monetization, and invoices.
 *
 * Supported formats:
 * - Standard aliases: '1_month', '6_months', '12_months', '1_year', '28_days'
 * - Custom positive integers: '<N>_days', '<N>_months', '<N>_years'
 *
 * Never invents a silent default for missing or invalid durations.
 */

export type NormalizedDuration = string;

const NAMED_DURATIONS = new Set(['1_month', '6_months', '12_months', '1_year', '28_days']);
const CUSTOM_DURATION_REGEX = /^([1-9][0-9]*)_(days|months|years)$/;

export function isValidSubscriptionDuration(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  if (NAMED_DURATIONS.has(trimmed)) return true;
  return CUSTOM_DURATION_REGEX.test(trimmed);
}

/**
 * Strictly validates a subscription duration string and normalizes singular/plural aliases
 * ('1_year' -> '1_year' preserved, or normalized when needed). Throws on missing/invalid input.
 */
export function validateSubscriptionDuration(value: unknown): NormalizedDuration {
  if (typeof value !== 'string' || !value.trim()) {
    throw new Error('Subscription duration is required and cannot be empty.');
  }
  const trimmed = value.trim();
  if (!isValidSubscriptionDuration(trimmed)) {
    throw new Error(
      `Unsupported or invalid subscription duration: "${trimmed}". Expected '1_month', '6_months', '12_months', '1_year', '28_days', or '<N>_(days|months|years)'.`
    );
  }
  return trimmed;
}

/**
 * Normalize duration aliases for canonical DB storage / comparison.
 * '1_year' -> '12_months' (consistent with content_entitlements checks and teacher plans).
 */
export function canonicalizeDuration(value: unknown): NormalizedDuration {
  const validated = validateSubscriptionDuration(value);
  if (validated === '1_year') return '12_months';
  return validated;
}

/**
 * Pure UTC calendar-based expiry calculation.
 * Handles variable month lengths, month-end clamping (Jan 31 + 1 month -> Feb 28/29),
 * leap years, and custom days/months/years without timezone drift or silent defaults.
 */
export function calculateCalendarExpiryUtc(baseDate: Date, duration: string): Date {
  if (!(baseDate instanceof Date) || Number.isNaN(baseDate.getTime())) {
    throw new Error('Invalid base date for subscription expiry calculation.');
  }

  const valid = validateSubscriptionDuration(duration);

  if (valid === '28_days') {
    return new Date(baseDate.getTime() + 28 * 86400000);
  }

  const customMatch = CUSTOM_DURATION_REGEX.exec(valid);
  if (customMatch) {
    const amount = parseInt(customMatch[1], 10);
    const unit = customMatch[2];

    if (unit === 'days') {
      return new Date(baseDate.getTime() + amount * 86400000);
    }

    const monthsToAdd = unit === 'years' ? amount * 12 : amount;
    return addUtcMonthsClamped(baseDate, monthsToAdd);
  }

  // Named fallback (covered by regex above except '1_month' which is singular)
  if (valid === '1_month') {
    return addUtcMonthsClamped(baseDate, 1);
  }
  if (valid === '6_months') {
    return addUtcMonthsClamped(baseDate, 6);
  }
  if (valid === '12_months' || valid === '1_year') {
    return addUtcMonthsClamped(baseDate, 12);
  }

  throw new Error(`Unsupported subscription duration: "${valid}".`);
}

function addUtcMonthsClamped(baseDate: Date, monthsToAdd: number): Date {
  const year = baseDate.getUTCFullYear();
  const month = baseDate.getUTCMonth();
  const day = baseDate.getUTCDate();
  const hours = baseDate.getUTCHours();
  const minutes = baseDate.getUTCMinutes();
  const seconds = baseDate.getUTCSeconds();
  const ms = baseDate.getUTCMilliseconds();

  const targetMonth = month + monthsToAdd;
  const daysInTargetMonth = new Date(Date.UTC(year, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(day, daysInTargetMonth);

  return new Date(Date.UTC(year, targetMonth, clampedDay, hours, minutes, seconds, ms));
}

/**
 * Formats a duration code into a clear human-readable plan label without inventing 'Monthly Plan'.
 */
export function formatDurationLabel(duration: string | null | undefined): string {
  if (!duration || typeof duration !== 'string' || !duration.trim()) {
    return 'Plan';
  }
  const trimmed = duration.trim();
  if (trimmed === '1_month') return '1 Month Plan';
  if (trimmed === '6_months') return '6 Months Plan';
  if (trimmed === '12_months' || trimmed === '1_year') return '1 Year Plan';
  if (trimmed === '28_days') return '28 Days Plan';

  const match = CUSTOM_DURATION_REGEX.exec(trimmed);
  if (match) {
    const n = parseInt(match[1], 10);
    const unit = match[2];
    const singular = unit.replace(/s$/, '');
    const labelUnit = n === 1 ? singular : unit;
    return `${n} ${labelUnit.charAt(0).toUpperCase() + labelUnit.slice(1)} Plan`;
  }

  return `${trimmed.replace(/_/g, ' ')} Plan`;
}
