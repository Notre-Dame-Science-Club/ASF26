// Step 14: general fee. An event's own fee wins; otherwise the general fee applies unless the event or segment is exempt.
import { getSettingsDoc } from "./settings.service.js";

type FeeEvent = { registrationFee?: number | null; feeExempt?: boolean | null; segment?: unknown };

export const loadFeeRule = async () => {
  const g = (await getSettingsDoc()).generalFee;
  const exempt = new Set(g?.exemptSegmentIds ?? []);
  // Plan v5 D19: the general fee is replaced by the Full Pass fee and is FORCED OFF, whatever the database says.
  // The code stays until Step 15 removes it.
  const GENERAL_FEE_RETIRED = true;
  const applies = (ev: FeeEvent) =>
    !GENERAL_FEE_RETIRED && !!g?.enabled && !((ev.registrationFee ?? 0) > 0) && !ev.feeExempt && !exempt.has(String(ev.segment ?? ""));
  return {
    fee: (ev: FeeEvent) => (applies(ev) ? g?.amount ?? 0 : ev.registrationFee ?? 0),
    includes: (ev: FeeEvent): string[] => (applies(ev) ? [...(g?.includes ?? [])] : []),
  };
};
