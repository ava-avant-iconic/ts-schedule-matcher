/**
 * ts-schedule-matcher
 *
 * A TypeScript date-matching engine that matches dates against
 * human-readable recurrence rules like "every 2nd Tuesday",
 * "last business day of month", or "weekdays except holidays".
 */

// ─── Types ──────────────────────────────────────────────────────────────────

/** Days of the week (1 = Monday, 7 = Sunday, ISO 8601) */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/** Ordinal position within a month (e.g., 1st, 2nd, 3rd, last) */
export type MonthOrdinal = 1 | 2 | 3 | 4 | 5 | -1;

/** Frequency of recurrence */
export type RecurrenceFrequency =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'yearly';

/** A rule that matches specific weekdays */
export interface WeekdayRule {
  /** Which weekdays to include (1=Mon … 7=Sun) */
  days: Weekday[];
}

/** A rule for matching the Nth weekday of a month */
export interface NthWeekdayRule {
  /** Which weekday (1=Mon … 7=Sun) */
  weekday: Weekday;
  /** Which occurrence in the month (1–5, or -1 for last) */
  ordinal: MonthOrdinal;
}

/** A recurrence schedule definition */
export interface ScheduleRule {
  /** How often the schedule repeats */
  frequency: RecurrenceFrequency;
  /** Interval between occurrences (default: 1) */
  interval?: number;
  /** Specific months of the year (1–12) to match */
  months?: number[];
  /** Specific days of the month (1–31) to match */
  daysOfMonth?: number[];
  /** Weekday filter */
  weekdays?: WeekdayRule;
  /** Nth-weekday-of-month filter (e.g., "2nd Tuesday") */
  nthWeekday?: NthWeekdayRule;
  /** Dates to exclude (ISO date strings: YYYY-MM-DD) */
  exceptDates?: string[];
  /** If true, weekends (Sat/Sun) are excluded */
  businessDaysOnly?: boolean;
  /** Custom holiday provider — returns true if the date is a holiday */
  isHoliday?: (date: Date) => boolean;
  /** Start date — no matches before this date */
  startDate?: string;
  /** End date — no matches after this date */
  endDate?: string;
}

/** Result of matching a date against a schedule */
export interface MatchResult {
  /** Whether the date matches the schedule */
  matches: boolean;
  /** Human-readable reason for the match/no-match */
  reason: string;
}

// ─── Constants ──────────────────────────────────────────────────────────────

const WEEKDAY_NAMES: Record<Weekday, string> = {
  1: 'Monday',
  2: 'Tuesday',
  3: 'Wednesday',
  4: 'Thursday',
  5: 'Friday',
  6: 'Saturday',
  7: 'Sunday',
};

const MONTH_NAMES = [
  '', 'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

// ─── Helpers ────────────────────────────────────────────────────────────────

/** Get ISO weekday (1=Mon … 7=Sun) */
function getIsoWeekday(date: Date): Weekday {
  const day = date.getDay();
  // JS: 0=Sun, 1=Mon … 6=Sat → ISO: 1=Mon … 7=Sun
  return (day === 0 ? 7 : day) as Weekday;
}

/** Get 1-based day of month */
function getDayOfMonth(date: Date): number {
  return date.getDate();
}

/** Get 1-based month (1=Jan … 12=Dec) */
function getMonth(date: Date): number {
  return date.getMonth() + 1;
}

/** Format a date as YYYY-MM-DD */
function formatIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Check if a date is a weekend (Sat or Sun) */
function isWeekend(date: Date): boolean {
  const day = date.getDay();
  return day === 0 || day === 6;
}

/**
 * Get the occurrence number of a given weekday within its month.
 * E.g., the first Tuesday = 1, the third Friday = 3.
 */
function getWeekdayOccurrence(date: Date): number {
  const dayOfMonth = getDayOfMonth(date);
  return Math.ceil(dayOfMonth / 7);
}

/**
 * Get the total number of occurrences of a given weekday in the month.
 */
function totalWeekdayOccurrences(date: Date): number {
  const year = date.getFullYear();
  const month = date.getMonth();
  const lastDay = new Date(year, month + 1, 0).getDate();
  const targetWeekday = getIsoWeekday(date);
  let count = 0;
  for (let d = 1; d <= lastDay; d++) {
    const check = new Date(year, month, d);
    if (getIsoWeekday(check) === targetWeekday) {
      count++;
    }
  }
  return count;
}

/** Check if the given date is the last occurrence of its weekday in the month */
function isLastWeekdayOccurrence(date: Date): boolean {
  const occurrence = getWeekdayOccurrence(date);
  return occurrence === totalWeekdayOccurrences(date);
}

/** Parse an ISO date string into a Date at midnight UTC */
function parseDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

// ─── ScheduleMatcher class ──────────────────────────────────────────────────

/**
 * Main class for matching dates against recurrence schedules.
 *
 * @example
 * ```ts
 * const matcher = new ScheduleMatcher({
 *   frequency: 'monthly',
 *   nthWeekday: { weekday: 2, ordinal: 2 }, // 2nd Tuesday
 * });
 *
 * matcher.matches(new Date('2025-01-14')); // true (2nd Tuesday of Jan 2025)
 * ```
 */
export class ScheduleMatcher {
  private readonly rule: ScheduleRule;

  constructor(rule: ScheduleRule) {
    this.rule = rule;
  }

  /**
   * Check if a given date matches the schedule.
   * Returns a MatchResult with the outcome and a human-readable reason.
   */
  match(date: Date): MatchResult {
    const isoDate = formatIsoDate(date);

    // Check startDate boundary
    if (this.rule.startDate) {
      if (isoDate < this.rule.startDate) {
        return {
          matches: false,
          reason: `Date ${isoDate} is before start date ${this.rule.startDate}`,
        };
      }
    }

    // Check endDate boundary
    if (this.rule.endDate) {
      if (isoDate > this.rule.endDate) {
        return {
          matches: false,
          reason: `Date ${isoDate} is after end date ${this.rule.endDate}`,
        };
      }
    }

    // Check excluded dates
    if (this.rule.exceptDates?.includes(isoDate)) {
      return {
        matches: false,
        reason: `Date ${isoDate} is in the exclusion list`,
      };
    }

    // Check holiday
    if (this.rule.isHoliday?.(date)) {
      return {
        matches: false,
        reason: `Date ${isoDate} is a holiday`,
      };
    }

    // Check business days only
    if (this.rule.businessDaysOnly && isWeekend(date)) {
      return {
        matches: false,
        reason: `Date ${isoDate} falls on a weekend (business days only)`,
      };
    }

    // Check months filter
    if (this.rule.months && this.rule.months.length > 0) {
      if (!this.rule.months.includes(getMonth(date))) {
        return {
          matches: false,
          reason: `Date ${isoDate} is in ${MONTH_NAMES[getMonth(date)]}, not in allowed months [${this.rule.months.map(m => MONTH_NAMES[m]).join(', ')}]`,
        };
      }
    }

    // Check days of month filter
    if (this.rule.daysOfMonth && this.rule.daysOfMonth.length > 0) {
      if (!this.rule.daysOfMonth.includes(getDayOfMonth(date))) {
        return {
          matches: false,
          reason: `Day ${getDayOfMonth(date)} is not in allowed days of month [${this.rule.daysOfMonth.join(', ')}]`,
        };
      }
    }

    // Check weekday filter
    if (this.rule.weekdays) {
      const isoWeekday = getIsoWeekday(date);
      if (!this.rule.weekdays.days.includes(isoWeekday)) {
        return {
          matches: false,
          reason: `Date ${isoDate} is a ${WEEKDAY_NAMES[isoWeekday]}, not in allowed weekdays [${this.rule.weekdays.days.map(d => WEEKDAY_NAMES[d]).join(', ')}]`,
        };
      }
    }

    // Check nth weekday rule
    if (this.rule.nthWeekday) {
      const isoWeekday = getIsoWeekday(date);
      const { weekday, ordinal } = this.rule.nthWeekday;

      if (isoWeekday !== weekday) {
        return {
          matches: false,
          reason: `Date ${isoDate} is a ${WEEKDAY_NAMES[isoWeekday]}, not ${WEEKDAY_NAMES[weekday]}`,
        };
      }

      if (ordinal === -1) {
        // "Last" occurrence of the weekday
        if (!isLastWeekdayOccurrence(date)) {
          return {
            matches: false,
            reason: `${WEEKDAY_NAMES[weekday]} on ${isoDate} is not the last ${WEEKDAY_NAMES[weekday]} of the month`,
          };
        }
      } else {
        const occurrence = getWeekdayOccurrence(date);
        if (occurrence !== ordinal) {
          return {
            matches: false,
            reason: `${WEEKDAY_NAMES[weekday]} on ${isoDate} is the ${occurrence}${ordinalSuffix(occurrence)}, not the ${ordinal}${ordinalSuffix(ordinal)}`,
          };
        }
      }
    }

    return {
      matches: true,
      reason: `Date ${isoDate} matches the ${this.rule.frequency} schedule`,
    };
  }

  /**
   * Shorthand: returns true if the date matches the schedule.
   */
  matches(date: Date): boolean {
    return this.match(date).matches;
  }

  /**
   * Find all matching dates between `from` and `to` (inclusive).
   */
  findMatches(from: Date, to: Date): Date[] {
    const results: Date[] = [];
    const current = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    const endDate = new Date(to.getFullYear(), to.getMonth(), to.getDate());

    while (current <= endDate) {
      if (this.matches(current)) {
        results.push(new Date(current.getTime()));
      }
      current.setDate(current.getDate() + 1);
    }

    return results;
  }

  /**
   * Get the next matching date after the given date.
   * Returns null if no match is found within `maxDays` (default: 366).
   */
  nextAfter(date: Date, maxDays: number = 366): Date | null {
    const current = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    current.setDate(current.getDate() + 1);

    for (let i = 0; i < maxDays; i++) {
      if (this.matches(current)) {
        return new Date(current.getTime());
      }
      current.setDate(current.getDate() + 1);
    }

    return null;
  }

  /**
   * Describe the schedule in a human-readable format.
   */
  describe(): string {
    const parts: string[] = [];

    if (this.rule.frequency === 'daily') {
      parts.push('Every day');
    } else if (this.rule.frequency === 'weekly') {
      parts.push('Every week');
    } else if (this.rule.frequency === 'monthly') {
      parts.push('Every month');
    } else if (this.rule.frequency === 'yearly') {
      parts.push('Every year');
    }

    if (this.rule.interval && this.rule.interval > 1) {
      parts[0] = parts[0].replace('Every', `Every ${this.rule.interval}`);
    }

    if (this.rule.nthWeekday) {
      const { weekday, ordinal } = this.rule.nthWeekday;
      const ordinalStr = ordinal === -1 ? 'last' : `${ordinal}${ordinalSuffix(ordinal)}`;
      parts.push(`on the ${ordinalStr} ${WEEKDAY_NAMES[weekday]}`);
    }

    if (this.rule.weekdays) {
      const names = this.rule.weekdays.days.map(d => WEEKDAY_NAMES[d]).join(', ');
      parts.push(`on ${names}`);
    }

    if (this.rule.daysOfMonth) {
      parts.push(`on day(s) ${this.rule.daysOfMonth.join(', ')}`);
    }

    if (this.rule.months) {
      const names = this.rule.months.map(m => MONTH_NAMES[m]).join(', ');
      parts.push(`in ${names}`);
    }

    if (this.rule.businessDaysOnly) {
      parts.push('(business days only)');
    }

    return parts.join(' ') || 'Always';
  }
}

// ─── Utility ────────────────────────────────────────────────────────────────

function ordinalSuffix(n: number): string {
  if (n === -1) return '';
  const abs = Math.abs(n);
  if (abs >= 11 && abs <= 13) return 'th';
  const lastDigit = abs % 10;
  if (lastDigit === 1) return 'st';
  if (lastDigit === 2) return 'nd';
  if (lastDigit === 3) return 'rd';
  return 'th';
}

// ─── Convenience Factories ──────────────────────────────────────────────────

/**
 * Create a matcher for the Nth weekday of every month.
 * @example
 * ```ts
 * // Every 2nd Tuesday
 * nthWeekdayOfMonth(2, 2); // weekday=2 (Tuesday), ordinal=2
 * ```
 */
export function nthWeekdayOfMonth(weekday: Weekday, ordinal: MonthOrdinal): ScheduleMatcher {
  return new ScheduleMatcher({
    frequency: 'monthly',
    nthWeekday: { weekday, ordinal },
  });
}

/**
 * Create a matcher for the last business day of every month.
 */
export function lastBusinessDayOfMonth(holidays?: (date: Date) => boolean): ScheduleMatcher {
  return new ScheduleMatcher({
    frequency: 'monthly',
    daysOfMonth: [28, 29, 30, 31],
    businessDaysOnly: true,
    isHoliday: holidays,
  });
}

/**
 * Create a matcher for specific weekdays.
 * @example
 * ```ts
 * // Monday through Friday
 * weekdaysOnly([1, 2, 3, 4, 5]);
 * ```
 */
export function weekdaysOnly(days: Weekday[]): ScheduleMatcher {
  return new ScheduleMatcher({
    frequency: 'daily',
    weekdays: { days },
  });
}

/**
 * Create a matcher that matches every day except holidays.
 */
export function everyDayExceptHolidays(isHoliday: (date: Date) => boolean): ScheduleMatcher {
  return new ScheduleMatcher({
    frequency: 'daily',
    isHoliday,
  });
}
