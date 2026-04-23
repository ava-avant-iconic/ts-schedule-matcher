import {
  ScheduleMatcher,
  nthWeekdayOfMonth,
  lastBusinessDayOfMonth,
  weekdaysOnly,
  everyDayExceptHolidays,
} from './index';

describe('ScheduleMatcher', () => {
  describe('basic frequency matching', () => {
    it('matches every day with daily frequency', () => {
      const matcher = new ScheduleMatcher({ frequency: 'daily' });
      expect(matcher.matches(new Date('2025-01-01'))).toBe(true);
      expect(matcher.matches(new Date('2025-06-15'))).toBe(true);
    });

    it('matches every day by default', () => {
      const matcher = new ScheduleMatcher({ frequency: 'daily' });
      const result = matcher.match(new Date('2025-03-15'));
      expect(result.matches).toBe(true);
      expect(result.reason).toContain('matches');
    });
  });

  describe('weekday filtering', () => {
    it('matches only specified weekdays', () => {
      const matcher = new ScheduleMatcher({
        frequency: 'daily',
        weekdays: { days: [1, 2, 3, 4, 5] }, // Mon–Fri
      });

      // 2025-01-06 is a Monday
      expect(matcher.matches(new Date('2025-01-06'))).toBe(true);
      // 2025-01-04 is a Saturday
      expect(matcher.matches(new Date('2025-01-04'))).toBe(false);
      // 2025-01-05 is a Sunday
      expect(matcher.matches(new Date('2025-01-05'))).toBe(false);
    });

    it('provides a reason for non-matching weekdays', () => {
      const matcher = new ScheduleMatcher({
        frequency: 'daily',
        weekdays: { days: [1, 2, 3, 4, 5] },
      });
      const result = matcher.match(new Date('2025-01-04')); // Saturday
      expect(result.matches).toBe(false);
      expect(result.reason).toContain('Saturday');
    });
  });

  describe('nth weekday of month', () => {
    it('matches the 2nd Tuesday of each month', () => {
      const matcher = nthWeekdayOfMonth(2, 2); // 2nd Tuesday
      // Jan 2025: 2nd Tuesday is Jan 14
      expect(matcher.matches(new Date('2025-01-14'))).toBe(true);
      // Jan 7 is the 1st Tuesday
      expect(matcher.matches(new Date('2025-01-07'))).toBe(false);
      // Jan 21 is the 3rd Tuesday
      expect(matcher.matches(new Date('2025-01-21'))).toBe(false);
    });

    it('matches the 1st Monday of each month', () => {
      const matcher = nthWeekdayOfMonth(1, 1); // 1st Monday
      // Jan 2025: 1st Monday is Jan 6
      expect(matcher.matches(new Date('2025-01-06'))).toBe(true);
      // Jan 13 is the 2nd Monday
      expect(matcher.matches(new Date('2025-01-13'))).toBe(false);
    });

    it('matches the last Friday of each month', () => {
      const matcher = nthWeekdayOfMonth(5, -1); // Last Friday
      // Jan 2025: last Friday is Jan 31
      expect(matcher.matches(new Date('2025-01-31'))).toBe(true);
      // Jan 24 is the 4th Friday (not last)
      expect(matcher.matches(new Date('2025-01-24'))).toBe(false);
    });
  });

  describe('business days', () => {
    it('excludes weekends when businessDaysOnly is true', () => {
      const matcher = new ScheduleMatcher({
        frequency: 'daily',
        businessDaysOnly: true,
      });
      // Monday
      expect(matcher.matches(new Date('2025-01-06'))).toBe(true);
      // Saturday
      expect(matcher.matches(new Date('2025-01-04'))).toBe(false);
    });
  });

  describe('holidays', () => {
    it('excludes custom holidays', () => {
      const christmas = (date: Date) => {
        const m = date.getMonth() + 1;
        const d = date.getDate();
        return m === 12 && d === 25;
      };

      const matcher = new ScheduleMatcher({
        frequency: 'daily',
        isHoliday: christmas,
      });

      expect(matcher.matches(new Date('2025-12-25'))).toBe(false);
      expect(matcher.matches(new Date('2025-12-26'))).toBe(true);
    });

    it('provides holiday reason', () => {
      const matcher = new ScheduleMatcher({
        frequency: 'daily',
        isHoliday: () => true,
      });
      const result = matcher.match(new Date('2025-01-01'));
      expect(result.matches).toBe(false);
      expect(result.reason).toContain('holiday');
    });
  });

  describe('exceptDates', () => {
    it('excludes specific dates', () => {
      const matcher = new ScheduleMatcher({
        frequency: 'daily',
        exceptDates: ['2025-01-01', '2025-07-04'],
      });

      expect(matcher.matches(new Date('2025-01-01'))).toBe(false);
      expect(matcher.matches(new Date('2025-07-04'))).toBe(false);
      expect(matcher.matches(new Date('2025-01-02'))).toBe(true);
    });
  });

  describe('date boundaries', () => {
    it('respects startDate', () => {
      const matcher = new ScheduleMatcher({
        frequency: 'daily',
        startDate: '2025-06-01',
      });

      expect(matcher.matches(new Date('2025-05-31'))).toBe(false);
      expect(matcher.matches(new Date('2025-06-01'))).toBe(true);
    });

    it('respects endDate', () => {
      const matcher = new ScheduleMatcher({
        frequency: 'daily',
        endDate: '2025-06-30',
      });

      expect(matcher.matches(new Date('2025-06-30'))).toBe(true);
      expect(matcher.matches(new Date('2025-07-01'))).toBe(false);
    });
  });

  describe('month filtering', () => {
    it('only matches specified months', () => {
      const matcher = new ScheduleMatcher({
        frequency: 'daily',
        months: [1, 7], // January and July only
      });

      expect(matcher.matches(new Date('2025-01-15'))).toBe(true);
      expect(matcher.matches(new Date('2025-07-15'))).toBe(true);
      expect(matcher.matches(new Date('2025-06-15'))).toBe(false);
    });
  });

  describe('daysOfMonth filtering', () => {
    it('only matches specified days of month', () => {
      const matcher = new ScheduleMatcher({
        frequency: 'monthly',
        daysOfMonth: [1, 15],
      });

      expect(matcher.matches(new Date('2025-01-01'))).toBe(true);
      expect(matcher.matches(new Date('2025-01-15'))).toBe(true);
      expect(matcher.matches(new Date('2025-01-10'))).toBe(false);
    });
  });

  describe('findMatches', () => {
    it('finds all matching dates in a range', () => {
      const matcher = weekdaysOnly([1, 2, 3, 4, 5]); // Mon–Fri
      const matches = matcher.findMatches(
        new Date('2025-01-06'), // Monday
        new Date('2025-01-12'), // Sunday
      );

      // Mon 6, Tue 7, Wed 8, Thu 9, Fri 10 = 5 days
      expect(matches).toHaveLength(5);
    });

    it('returns empty array when no dates match', () => {
      const matcher = new ScheduleMatcher({
        frequency: 'daily',
        months: [12],
      });
      const matches = matcher.findMatches(
        new Date('2025-01-01'),
        new Date('2025-01-31'),
      );
      expect(matches).toHaveLength(0);
    });
  });

  describe('nextAfter', () => {
    it('finds the next matching date', () => {
      const matcher = new ScheduleMatcher({
        frequency: 'monthly',
        daysOfMonth: [15],
      });
      const next = matcher.nextAfter(new Date('2025-01-01'));
      expect(next).not.toBeNull();
      expect(next!.getDate()).toBe(15);
    });

    it('returns null if no match within maxDays', () => {
      const matcher = new ScheduleMatcher({
        frequency: 'monthly',
        months: [12],
        daysOfMonth: [31],
      });
      // Start from Jan 1, only 31 days to look
      const next = matcher.nextAfter(new Date('2025-01-01'), 31);
      // December 31 is more than 31 days away from Jan 1
      expect(next).toBeNull();
    });
  });

  describe('describe', () => {
    it('describes a daily schedule', () => {
      const matcher = new ScheduleMatcher({ frequency: 'daily' });
      expect(matcher.describe()).toBe('Every day');
    });

    it('describes a monthly nth weekday schedule', () => {
      const matcher = nthWeekdayOfMonth(2, 2);
      const desc = matcher.describe();
      expect(desc).toContain('2nd Tuesday');
    });

    it('describes business days only', () => {
      const matcher = new ScheduleMatcher({
        frequency: 'daily',
        businessDaysOnly: true,
      });
      const desc = matcher.describe();
      expect(desc).toContain('business days only');
    });
  });
});

describe('convenience factories', () => {
  describe('weekdaysOnly', () => {
    it('creates a Mon–Fri matcher', () => {
      const matcher = weekdaysOnly([1, 2, 3, 4, 5]);
      // Monday
      expect(matcher.matches(new Date('2025-01-06'))).toBe(true);
      // Saturday
      expect(matcher.matches(new Date('2025-01-04'))).toBe(false);
    });
  });

  describe('lastBusinessDayOfMonth', () => {
    it('matches the last business day', () => {
      const matcher = lastBusinessDayOfMonth();
      // Jan 2025: last day is Jan 31 (Friday) — business day
      expect(matcher.matches(new Date('2025-01-31'))).toBe(true);
      // Feb 2025: last day is Feb 28 (Friday) — business day
      expect(matcher.matches(new Date('2025-02-28'))).toBe(true);
    });

    it('excludes weekends near end of month', () => {
      const matcher = lastBusinessDayOfMonth();
      // A Saturday at end of month should not match
      // May 2025: May 31 is Saturday, so last biz day is May 30 (Friday)
      expect(matcher.matches(new Date('2025-05-31'))).toBe(false); // Saturday
      expect(matcher.matches(new Date('2025-05-30'))).toBe(true); // Friday
    });
  });

  describe('everyDayExceptHolidays', () => {
    it('excludes holidays', () => {
      const matcher = everyDayExceptHolidays((d) => {
        return d.getMonth() === 0 && d.getDate() === 1; // Jan 1
      });
      expect(matcher.matches(new Date('2025-01-01'))).toBe(false);
      expect(matcher.matches(new Date('2025-01-02'))).toBe(true);
    });
  });
});
