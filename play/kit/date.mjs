// A day is the date on the phone. This stands alone, for the page of all games needs the date and nothing else.
const two = n => String(n).padStart(2, "0");
export const today = (now = new Date()) => [now.getFullYear(), two(now.getMonth() + 1), two(now.getDate())].join("-");
export const before = day => new Date(Date.parse(day + "T00:00:00Z") - 864e5).toISOString().slice(0, 10);
// How a recording writes it: a number, and only in a race of today.
export const plain = day => Number(day.replaceAll("-", ""));
