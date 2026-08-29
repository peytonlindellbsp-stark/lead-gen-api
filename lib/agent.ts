import { db } from "./db";
import { buildQueries, searchPlaces } from "./places";
import { searchYelp, mergeSources } from "./yelp";
import { processCandidate } from "./candidateProcessor";

export async function runLeadGenJob(industry: string, region: string) {
  const run = await db.run.create({ data: { industry, region } });
  let found = 0;
  const logLines: string[] = [];

  try {
    const queries = buildQueries(industry, region);

    for (const query of queries) {
      let pageToken: string | undefined = undefined;

      do {
        const { results: googleResults, nextPageToken } = await searchPlaces(query, { pageToken });
        pageToken = nextPageToken;

        const yelpResults = pageToken === undefined ? await searchYelp(query, region) : [];
        const results = mergeSources(googleResults, yelpResults);

        for (const place of results) {
          const source = place.placeId.startsWith("yelp_") ? "yelp" : "google_places";
          const result = await processCandidate(place, industry, run.id, source);

          if (result.status === "added") {
            found += 1;
            logLines.push(`added ${result.reason} ${place.name}`);
          } else if (result.status === "skipped") {
            logLines.push(`skip (${result.reason}): ${place.name}`);
          }

          // simple pacing to stay well under API rate limits
          await new Promise((r) => setTimeout(r, 250));
        }
      } while (pageToken);
    }

    await db.run.update({
      where: { id: run.id },
      data: { status: "done", leadsFound: found, finishedAt: new Date(), log: logLines.join("\n") },
    });
  } catch (err: any) {
    await db.run.update({
      where: { id: run.id },
      data: { status: "error", finishedAt: new Date(), log: `${err.message}\n${logLines.join("\n")}` },
    });
    throw err;
  }

  return { runId: run.id, leadsFound: found };
}
