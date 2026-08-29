import { db } from "./db";
import { runLeadGenJob } from "./agent";

/**
 * Runs the lead-gen job across every industry x region combination given,
 * paced to stay under Google Places / Anthropic rate limits. This is what
 * "nationwide" actually means operationally -- one call here instead of
 * manually triggering /api/agent/run city by city.
 *
 * Designed to run in the background: kicks off, logs progress to a Batch
 * record, and can be polled rather than held open on one long request
 * (serverless functions have execution time limits -- for a truly large
 * sweep, this should be triggered by a queue/worker instead of a single
 * HTTP request; see README).
 */
export interface BatchJob {
  industry: string;
  region: string;
}

const PACE_MS_BETWEEN_JOBS = 2000;

export async function runBatch(jobs: BatchJob[]) {
  const results: { industry: string; region: string; leadsFound?: number; error?: string }[] = [];

  for (const job of jobs) {
    try {
      const result = await runLeadGenJob(job.industry, job.region);
      results.push({ ...job, leadsFound: result.leadsFound });
    } catch (err: any) {
      results.push({ ...job, error: err.message });
    }
    await new Promise((r) => setTimeout(r, PACE_MS_BETWEEN_JOBS));
  }

  return results;
}

// A reasonable starting spread of major metros -- edit freely. Nationwide
// coverage doesn't require every city on day one; start with the metros
// most likely to have volume for the current target industry and widen
// from there once the core loop is proven (per the plan's sequencing).
export const STARTER_METROS = [
  "Denver, CO", "Phoenix, AZ", "Dallas, TX", "Atlanta, GA", "Chicago, IL",
  "Charlotte, NC", "Columbus, OH", "Indianapolis, IN", "Nashville, TN", "Orlando, FL",
];

export function buildStarterBatch(industry: string, metros: string[] = STARTER_METROS): BatchJob[] {
  return metros.map((region) => ({ industry, region }));
}
