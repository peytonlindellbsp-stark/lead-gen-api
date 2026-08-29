import { db } from "./db";

// Fast heuristic pre-filter before the agent even looks at a candidate.
// This is NOT exhaustive on its own -- it's a first pass; the agent does a
// second judgment-call pass for ambiguous names.
const KNOWN_CHAIN_KEYWORDS = [
  "mcdonald", "starbucks", "subway", "chipotle", "shell", "chevron",
  "exxon", "7-eleven", "circle k", "planet fitness", "anytime fitness",
  "walmart", "target", "kroger", "cvs", "walgreens", "dunkin",
  "taco bell", "burger king", "wendy's", "domino's", "pizza hut",
  "applebee's", "olive garden", "denny's", "ihop", "chili's",
];

export async function isLikelyChain(name: string): Promise<boolean> {
  const lower = name.toLowerCase();

  if (KNOWN_CHAIN_KEYWORDS.some((k) => lower.includes(k))) return true;

  // check user-maintained exclusion list (seed this from your own tracker's
  // "definitely a chain, skip" learnings over time)
  const custom = await db.chainExclusion.findFirst({
    where: { name: { equals: name, mode: "insensitive" } },
  });
  return !!custom;
}
