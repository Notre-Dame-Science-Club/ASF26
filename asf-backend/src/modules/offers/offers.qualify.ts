/** Step 14E: who qualifies for the T-shirt offer (plan v5 U7). Read-only helpers, no writes. */
import User from "../../models/user.model.js";
import OfferDraw from "../../models/offerDraw.model.js";
import { getSettingsDoc } from "../settings/settings.service.js";
import { readOfferSettings } from "../passes/passes.service.js";

type Offer = ReturnType<typeof readOfferSettings>;
type PassBits = { pass?: { type?: string | null; rank?: number | null } | null };

/** first_n: a Full Pass holder whose payment order number (rank) is within N. lucky_draw: listed in `winners`. Limited never qualifies. */
export const qualifiesWith = (offer: Offer, user: PassBits, winners: Set<string>, email: string): boolean => {
  if (offer.mode === "off" || user.pass?.type !== "full") return false;
  if (offer.mode === "first_n") return typeof user.pass.rank === "number" && user.pass.rank <= offer.firstN;
  return winners.has(email.toLowerCase());
};

const winnerSet = async (emails?: string[]) =>
  new Set((await OfferDraw.find(emails ? { "winners.email": { $in: emails } } : {}, { winners: 1 }).lean()).flatMap((d) => d.winners.map((w) => w.email)));

/** The one line for the pass card and the confirmation PDF. Empty unless the offer is VISIBLE and this person qualifies. */
export const offerLineFor = async (email: string): Promise<string> => {
  const offer = readOfferSettings(await getSettingsDoc());
  if (!offer.visibleToPublic || offer.mode === "off") return "";
  const user = await User.findOne({ email: email.toLowerCase() }, { pass: 1 }).lean<PassBits>();
  if (!user) return "";
  const winners = offer.mode === "lucky_draw" ? await winnerSet([email.toLowerCase()]) : new Set<string>();
  if (!qualifiesWith(offer, user, winners, email)) return "";
  return offer.mode === "first_n"
    ? `You qualify for the festival T-shirt offer (one of the first ${offer.firstN} Full Pass payers).`
    : "You were chosen in the festival T-shirt draw.";
};

/** Admin Passes list: adds `tshirt` (true/false) to each row. Independent of public visibility, the admin always sees it. */
export const decorateHolders = async <T extends { email: string; type: string; rank?: number | null }>(items: T[]): Promise<Array<T & { tshirt: boolean }>> => {
  const offer = readOfferSettings(await getSettingsDoc());
  const winners = offer.mode === "lucky_draw" ? await winnerSet(items.map((i) => i.email)) : new Set<string>();
  return items.map((i) => ({ ...i, tshirt: qualifiesWith(offer, { pass: { type: i.type, rank: i.rank ?? null } }, winners, i.email) }));
};
