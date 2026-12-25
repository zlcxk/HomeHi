/** A year can be frozen only after the household's calendar has moved beyond it. */
export function canFinalizeYearbook(year: number, currentYear: number): boolean {
  return Number.isInteger(year) && year >= 2000 && year < currentYear;
}
