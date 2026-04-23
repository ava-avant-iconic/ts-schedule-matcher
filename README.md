# ts-schedule-matcher

TypeScript date-matching engine — match dates against human-readable recurrence rules like "every 2nd Tuesday", "last business day of month", or "weekdays except holidays". Zero dependencies, fully typed.

## Install

```bash
npm install ts-schedule-matcher
```

## Quick Start

```typescript
import { ScheduleMatcher, nthWeekdayOfMonth, weekdaysOnly } from 'ts-schedule-matcher';

// Match the 2nd Tuesday of every month
const matcher = nthWeekdayOfMonth(2, 2); // weekday=2 (Tuesday), ordinal=2
matcher.matches(new Date('2025-01-14')); // true (2nd Tuesday of Jan)

// Get a human-readable description
matcher.describe(); // "Every month on the 2nd Tuesday"

// Find all matching dates in a range
const weekdays = weekdaysOnly([1, 2, 3, 4, 5]);
weekdays.findMatches(new Date('2025-01-06'), new Date('2025-01-12'));
// Returns Mon–Fri dates

// Match with holidays and business-day rules
const bizDays = new ScheduleMatcher({
  frequency: 'monthly',
  daysOfMonth: [28, 29, 30, 31],
  businessDaysOnly: true,
  isHoliday: (date) => isUsHoliday(date),
});
```

## API

### `ScheduleMatcher`

| Method | Description |
|--------|-------------|
| `match(date)` | Returns `{ matches: boolean, reason: string }` |
| `matches(date)` | Returns `boolean` |
| `findMatches(from, to)` | Returns all matching `Date[]` in range |
| `nextAfter(date, maxDays?)` | Returns next matching `Date` or `null` |
| `describe()` | Human-readable schedule description |

### ScheduleRule Options

| Option | Type | Description |
|--------|------|-------------|
| `frequency` | `'daily' \| 'weekly' \| 'monthly' \| 'yearly'` | How often the schedule repeats |
| `interval` | `number` | Gap between occurrences (default: 1) |
| `months` | `number[]` | Months to match (1–12) |
| `daysOfMonth` | `number[]` | Days of month to match (1–31) |
| `weekdays` | `{ days: Weekday[] }` | Weekday filter (1=Mon … 7=Sun) |
| `nthWeekday` | `{ weekday, ordinal }` | Nth weekday of month (ordinal: -1 = last) |
| `businessDaysOnly` | `boolean` | Exclude weekends |
| `isHoliday` | `(date) => boolean` | Custom holiday checker |
| `exceptDates` | `string[]` | Excluded dates (YYYY-MM-DD) |
| `startDate` | `string` | No matches before this date |
| `endDate` | `string` | No matches after this date |

### Convenience Factories

- `nthWeekdayOfMonth(weekday, ordinal)` — Match Nth weekday each month
- `lastBusinessDayOfMonth(holidays?)` — Match last business day
- `weekdaysOnly(days)` — Match specific weekdays
- `everyDayExceptHolidays(isHoliday)` — Every day except holidays

## License

MIT © AVA
