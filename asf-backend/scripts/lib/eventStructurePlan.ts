/**
 * Step 10: turns asf-client/src/data/events.js (the official list) into the structural fields of each
 * sub-segment (Appendix D and E). Pure functions, no database, so scripts/step10-check.ts can test them.
 */
export interface PlannedEvent {
  slug: string;
  segmentSlug: string;
  segmentName: string;
  name: string;          // the exact name in events.js (or the Fr. Timm track regName)
  aliases: string[];     // other names an admin may have typed (normalised before comparing)
  fields: Record<string, unknown>;
}

type Cat = { key: string; label: string; range: string; classes: string[] };

// Appendix E rules.
const PODIUMS: Record<string, number> = {
  "jagadish-chandra-bose": 3, "jamal-nazrul-islam": 3, "nikola-tesla": 3,
  "wall-magazine": 2, scrapbook: 2,
};
// Appendix D, proposed submission kind (admin can change it in Step 11c). Volumetria awaits Q13.
const SUBMISSION: Record<string, "file" | "link" | "none"> = {
  "digital-poster-design": "file", "sci-memes": "file", "theorem-vault": "file", volumetria: "file",
  "sci-lens": "link", "webpage-design": "link",
};
const EXPO = new Set(["jagadish-chandra-bose", "jamal-nazrul-islam", "nikola-tesla"]);
// Old names (Appendix D "removed and renamed").
const RENAMED: Record<string, string[]> = {
  "columna-pontis": ["Structifex"],
  volumetria: ["Solid Forge"],
};
export const REMOVED_NAMES = ["Columna Altis", "Aerovolare", "Hydro-Thrust"];

const slugify = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export function planFromEvents(SEGMENTS: any[], ALL_CATEGORIES: Cat[]): PlannedEvent[] {
  const catByKey = new Map(ALL_CATEGORIES.map((c) => [c.key, c]));
  const cats = (keys: string[] = []): Cat[] =>
    keys.map((k) => catByKey.get(k)).filter(Boolean).map((c) => ({ key: c!.key, label: c!.label, range: c!.range, classes: [...c!.classes] }));
  const classesOf = (list: Cat[]) => [...new Set(list.flatMap((c) => c.classes))];
  const out: PlannedEvent[] = [];

  for (const s of SEGMENTS) {
    for (const e of s.events) {
      const team = e.team || {};
      const solo = !!team.solo;
      const base: Record<string, unknown> = {
        kind: "event",
        registrationMode: e.reg || "web",
        mode: e.mode === "online" ? "online" : "onsite",
        registrationType: solo ? "solo" : "team",
        teamMin: solo ? 1 : team.exact ?? team.min ?? 1,
        teamMax: solo ? 1 : team.exact ?? team.max ?? 1,
        teamScope: "institution",
        registrationFee: e.fee ?? 0,
        feeMode: e.feePer === "head" ? "per_head" : "per_registration",
        sameGender: !!e.sameGender,
        prizeType: e.prize === "money" ? "money" : "crest",
        prizePlaces: e.places || 3,
        podiums: PODIUMS[e.id] ?? 1,
        submissionKind: SUBMISSION[e.id] ?? "none",
        rounds: e.id === "hunt-the-hidden"
          ? [
              { key: "preliminary", label: "Preliminary round", mode: "onsite", requiresSubmission: false, eligibility: "" },
              { key: "final", label: "Final round", mode: "onsite", requiresSubmission: false, eligibility: "Selected by the organisers after the Preliminary round" },
            ]
          : EXPO.has(e.id)
            ? [{ key: "divisional", label: "Online Divisional Round", mode: "online", requiresSubmission: true, eligibility: "" }]
            : [],
      };

      if (Array.isArray(e.tracks) && e.tracks.length) {
        // Fr. Timm: one sub-segment per track, grouped by groupName. The page itself is not registrable.
        for (const t of e.tracks) {
          const c = cats(t.cats);
          out.push({
            slug: `${e.id}-${slugify(t.name)}`,
            segmentSlug: s.id,
            segmentName: s.name,
            name: t.regName || `Fr. Timm: ${t.name}`,
            aliases: [`Fr. Timm ${t.name}`, `Fr Timm: ${t.name}`, `${e.name}: ${t.name}`, `${e.name} - ${t.name}`],
            fields: { ...base, groupName: e.name, categories: c, applicabilityTags: classesOf(c), podiums: 1 },
          });
        }
        continue;
      }

      const c = cats(e.categories);
      out.push({
        slug: e.id,
        segmentSlug: s.id,
        segmentName: s.name,
        name: e.name,
        aliases: [
          ...(e.sub ? [`${e.name}: ${e.sub}`, `${e.name} (${e.sub})`, `${e.name} - ${e.sub}`] : []),
          ...(RENAMED[e.id] ?? []),
        ],
        fields: { ...base, categories: c, applicabilityTags: classesOf(c) },
      });
    }
  }

  return out;
}
