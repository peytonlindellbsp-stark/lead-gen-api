import { db } from "./db";

/**
 * Permanent suppression list. Checked before every send -- entries never
 * expire or get auto-cleaned. This is the compliance backbone piece: once
 * someone opts out or an email hard-bounces, they're never contacted again.
 */
export async function isSuppressed(email: string): Promise<boolean> {
  const domain = email.split("@")[1]?.toLowerCase();

  const match = await db.suppression.findFirst({
    where: {
      OR: [
        { email: email.toLowerCase() },
        ...(domain ? [{ domain }] : []),
      ],
    },
  });

  return !!match;
}

export async function addSuppression(
  entry: { email?: string; domain?: string },
  reason: "opted_out" | "bounced" | "manual"
) {
  return db.suppression.create({
    data: {
      email: entry.email?.toLowerCase(),
      domain: entry.domain?.toLowerCase(),
      reason,
    },
  });
}
