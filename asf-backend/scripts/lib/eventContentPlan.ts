/**
 * Step 11: adds the CONTENT of every event (Appendix E "content" list) and the segment rows to the structural
 * plan of Step 10. Pure functions, no database, so scripts/step11-check.ts can test them.
 * Source of truth: asf-client/src/data/events.js (slugs and names are kept exactly).
 */
import { planFromEvents, type PlannedEvent } from "./eventStructurePlan.js";

type Cat = { key: string; label: string; range: string; classes: string[] };

export interface PlannedSegment { slug: string; name: string; subtitle: string; tagline: string; order: number }
export interface ContentPlan { segments: PlannedSegment[]; events: (PlannedEvent & { content: Record<string, unknown> })[] }

const WEBPAGE_LINKS = ["Live URL", "Repository", "Video"];
const strs = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x) => typeof x === "string" && x.trim()).map((x) => x.trim()) : typeof v === "string" && v.trim() ? [v.trim()] : []);
const str = (v: unknown): string => (typeof v === "string" ? v.trim() : "");

export function planContent(SEGMENTS: any[], ALL_CATEGORIES: Cat[]): ContentPlan {
  const structural = planFromEvents(SEGMENTS, ALL_CATEGORIES);
  const bySlug = new Map(structural.map((p) => [p.slug, p]));
  const segments: PlannedSegment[] = SEGMENTS.map((s, i) => ({ slug: s.id, name: s.name, subtitle: str(s.sub), tagline: str(s.tagline), order: i + 1 }));
  const events: ContentPlan["events"] = [];

  for (const s of SEGMENTS) {
    let order = 0;
    for (const e of s.events) {
      order += 1;
      const content: Record<string, unknown> = {
        subtitle: str(e.sub), about: str(e.about), roundsText: str(e.rounds), stages: (e.stages ?? []).map((x: any) => ({ name: str(x.name), text: str(x.text) })),
        language: str(e.language), notice: str(e.notice), policy: str(e.policy), bring: str(e.bring), prohibited: str(e.prohibited), provided: str(e.provided), judging: str(e.judging),
        rules: strs(e.rules), syllabus: strs(e.syllabus), submissionProcess: strs(e.submission), submissionDeadline: str(e.deadline),
        submissionLinks: e.multiLink ? WEBPAGE_LINKS : [],
      };

      if (Array.isArray(e.tracks) && e.tracks.length) {
        // The group event (the Fr. Timm page): not registrable itself, its tracks are the registrable sub-segments.
        events.push({
          slug: e.id, segmentSlug: s.id, segmentName: s.name, name: e.name, aliases: [],
          fields: { kind: "group", registrationMode: "web", mode: "onsite", registrationType: "solo", teamMin: 1, teamMax: 1, teamScope: "institution", registrationFee: 0, feeMode: "per_registration", sameGender: false, prizeType: "crest", prizePlaces: e.places || 3, podiums: 5, submissionKind: "none", rounds: [], categories: [], applicabilityTags: [] },
          content: { ...content, order },
        });
        e.tracks.forEach((t: any, i: number) => {
          const p = bySlug.get(`${e.id}-${t.name.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "")}`);
          if (p) events.push({ ...p, content: { subtitle: "", note: str(t.note), order: i + 1 } });
        });
        continue;
      }

      const p = bySlug.get(e.id);
      if (p) events.push({ ...p, content: { ...content, order } });
    }
  }
  return { segments, events };
}

/** Content fields that count as "empty" in a stored document (the seed only fills these unless forced). */
export const isEmptyValue = (v: unknown): boolean =>
  v === undefined || v === null || v === "" || v === 0 || (Array.isArray(v) && v.length === 0);
