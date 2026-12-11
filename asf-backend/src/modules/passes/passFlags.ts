// Step 14A (plan v5 D18): events whose CONFIRMED registration gives a free Full Pass (default flag ON).
// Project Expo's Online Divisional Round is a round INSIDE the three Expo events (rounds[].key "divisional"),
// not a separate event, so the three Expo slugs cover it.
export const FULL_PASS_EVENT_SLUGS = [
  "jagadish-chandra-bose",
  "jamal-nazrul-islam",
  "nikola-tesla",
  "wall-magazine",
  "scrapbook",
] as const;
