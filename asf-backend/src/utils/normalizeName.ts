// Institution identity key: "Notre Dame College [108357]", "Notre Dame
// College (108357)" and "Notre Dame College" must resolve to ONE
// Institution record/id, so the trailing EIIN number is stripped.
export const normalizeName = (value: string): string =>
  value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[\[(]\s*\d{4,}\s*[\])]\s*$/, "")
    .replace(/[^a-z0-9 ]/g, "")
    .replace(/\s+\d{4,}$/, "")
    .replace(/ +/g, " ")
    .trim();
