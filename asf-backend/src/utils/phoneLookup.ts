import TelegramAccount from "../models/telegramAccount.model.js";
import User from "../models/user.model.js";
import { normalizePhone } from "../modules/telegram/telegram.service.js";

export { normalizePhone };

/**
 * Resolve a stored phone number to the website account that owns it.
 * Same sources as Telegram OTP login: the confirmed calling/login
 * number or shared Telegram number in telegram_accounts, and the
 * profile phone on the user row (stored as typed, 01XXXXXXXXX).
 * Returns the user document, or null when the number is not in the DB
 * or belongs to a Telegram registration with no website profile yet.
 */
export async function findUserByStoredPhone(rawPhone: string) {
  const phone = normalizePhone(rawPhone);
  if (!phone) return null;
  const local = phone.startsWith("+880") ? `0${phone.slice(4)}` : phone;

  // Profile phones may be stored as typed: spaces, dashes, 8801..., +8801...
  const variants = [phone, local, phone.slice(1), local.replace(/^(\d{5})(\d{6})$/, "$1-$2")];
  const byProfile = await User.findOne({ phone: { $in: variants } })
    ?? await User.findOne({ phone: { $regex: new RegExp(`^\\+?880${local.slice(1)}$|^${local}$`) } });
  if (byProfile) return byProfile;

  const account = await TelegramAccount.findOne({
    $or: [{ phone }, { callPhone: phone }],
  }).lean();
  if (!account) return null;
  if (account.linkedUserId) {
    const linked = await User.findById(account.linkedUserId);
    if (linked) return linked;
  }
  if (account.regId) {
    const byCode = await User.findOne({ participantCode: account.regId });
    if (byCode) return byCode;
  }
  return User.findOne({ telegramId: account.telegramId });
}

/** Telegram chat id for a user, for best-effort bot notifications. */
export async function telegramIdForUser(user: {
  _id: unknown;
  telegramId?: string | null;
}): Promise<string | null> {
  if (user.telegramId) return user.telegramId;
  const account = await TelegramAccount.findOne({
    linkedUserId: String(user._id),
  })
    .select("telegramId")
    .lean();
  return account?.telegramId ?? null;
}
