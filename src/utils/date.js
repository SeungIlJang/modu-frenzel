// Local calendar dates (YYYY-MM-DD) for records; never UTC, so a late-night session counts on the user's own date.
export function localDate(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
export const shortDate = iso => iso.slice(5).replace('-', '.')
