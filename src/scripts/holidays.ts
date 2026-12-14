/**
 * Holiday touches: an accessory on the Hero figure and something falling over
 * the page. Each shows only around its own holiday, by the visitor's own
 * clock, so nothing has to be put up or taken down by hand.
 *
 * To preview in the dev server, add ?holiday=christmas (or lunar-new-year,
 * halloween, mid-autumn) to the address, or ?holiday=none for the ordinary
 * site. The switch is left out of the built site.
 */
export type Holiday = "christmas" | "lunar-new-year" | "halloween" | "mid-autumn";

const HOLIDAYS: Holiday[] = ["christmas", "lunar-new-year", "halloween", "mid-autumn"];

// Lunar dates move every year, and browsers' own Chinese calendars are a day
// off in some years (2027 and 2030 among them), so they are listed here,
// checked against several published tables. Months count from 1. Years past
// the list simply get no lunar holiday until more are added.
const LUNAR_NEW_YEAR: Record<number, [number, number]> = {
  2027: [2, 6],
  2028: [1, 26],
  2029: [2, 13],
  2030: [2, 3],
  2031: [1, 23],
  2032: [2, 11],
  2033: [1, 31],
  2034: [2, 19],
  2035: [2, 8],
  2036: [1, 28],
};
const MID_AUTUMN: Record<number, [number, number]> = {
  2027: [9, 15],
  2028: [10, 3],
  2029: [9, 22],
  2030: [9, 12],
  2031: [10, 1],
  2032: [9, 19],
  2033: [9, 8],
  2034: [9, 27],
  2035: [9, 16],
  2036: [10, 4],
};

// Days shown around each lunar holiday: Lunar New Year from a week before
// the first day (six days before New Year's Eve) to the Lantern Festival on
// the 15th; Mid-Autumn the week up to the night of the moon and the day after.
const LUNAR_NEW_YEAR_DAYS = { before: 7, after: 14 };
const MID_AUTUMN_DAYS = { before: 6, after: 1 };

const DAY = 24 * 60 * 60 * 1000;

/** Whole days from a holiday's date to `date`, by the local calendar. */
function daysFrom(date: Date, [month, day]: [number, number]) {
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.round((today - Date.UTC(date.getFullYear(), month - 1, day)) / DAY);
}

function around(date: Date, table: Record<number, [number, number]>, days: { before: number; after: number }) {
  const holiday = table[date.getFullYear()];
  if (!holiday) return false;
  const offset = daysFrom(date, holiday);
  return offset >= -days.before && offset <= days.after;
}

export function currentHoliday(date = new Date()): Holiday | null {
  if (import.meta.env.DEV) {
    const preview = new URLSearchParams(location.search).get("holiday");
    if (preview === "none") return null;
    if (HOLIDAYS.includes(preview as Holiday)) return preview as Holiday;
  }
  const month = date.getMonth() + 1;
  if (month === 12) return "christmas";
  if (month === 10 && date.getDate() >= 24) return "halloween";
  if (around(date, LUNAR_NEW_YEAR, LUNAR_NEW_YEAR_DAYS)) return "lunar-new-year";
  if (around(date, MID_AUTUMN, MID_AUTUMN_DAYS)) return "mid-autumn";
  return null;
}
