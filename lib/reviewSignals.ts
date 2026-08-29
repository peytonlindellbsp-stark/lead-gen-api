/**
 * Scans a business's Google reviews for language suggesting a live
 * payment-processing pain point right now -- "card machine was down,"
 * "cash only," "reader wasn't working." A business merely being big is a
 * good lead; a business that's big AND visibly annoyed with their current
 * processor is a faster close. This is a timing signal, separate from the
 * volume/fee-pain sizing signals.
 */
const PAYMENT_COMPLAINT_PATTERNS = [
  /card (machine|reader|terminal) (was|is) (down|broken|not working)/i,
  /cash only/i,
  /couldn'?t (take|process) (my )?card/i,
  /card declined/i,
  /system (was|is) down/i,
  /processing fee/i,
  /surcharge/i,
  /credit card fee/i,
];

export function scanReviewsForPaymentSignals(reviewTexts: string[]): boolean {
  return reviewTexts.some((text) => PAYMENT_COMPLAINT_PATTERNS.some((pattern) => pattern.test(text)));
}

/**
 * Places API (New) can return up to 5 recent review excerpts per place
 * when requested via the field mask. This pulls just that field for a
 * specific place -- called only for leads that already cleared the
 * qualifying gate, since it's an extra API call per lead.
 */
export async function fetchRecentReviewTexts(placeId: string): Promise<string[]> {
  const apiKey = process.env.GOOGLE_PLACES_API_KEY;
  if (!apiKey || placeId.startsWith("yelp_")) return []; // Yelp-sourced leads don't have a Google placeId to look up

  const res = await fetch(`https://places.googleapis.com/v1/places/${placeId}`, {
    headers: {
      "X-Goog-Api-Key": apiKey,
      "X-Goog-FieldMask": "reviews.text",
    },
  });
  if (!res.ok) return [];

  const data = await res.json();
  return (data.reviews ?? []).map((r: any) => r.text?.text ?? "").filter(Boolean);
}
