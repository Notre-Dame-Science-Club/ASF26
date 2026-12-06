/*
  Fest facts and timing. Change dates here (or later from the admin panel settings, which override these).
  All times are Bangladesh time (+06:00).
*/
export const FEST_YEAR = 2026            // edition year, as in "Annual Science Festival 2026"
export const FEST_SINCE = 2001           // year of the very first Annual Science Festival
export const LEGACY_YEARS = FEST_YEAR - FEST_SINCE

export const FEST_START = '2027-03-18T00:00:00+06:00'  // first day of the festival
export const FEST_END = '2027-03-20T23:59:59+06:00'    // end of the last day

/* Registration window. Leave a value empty until it is announced: the timer then says so.
   Example: opens: '2027-02-01T10:00:00+06:00' */
export const REGISTRATION = { opens: '', closes: '' }
