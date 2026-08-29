# Client Acquisition & Growth System

Finds independently-owned, high-card-volume businesses nationwide, estimates
what they're worth, identifies the real owner (including multi-location
owners), drafts tailored outreach, and tracks the book after clients close.
Built for Pinnacle Merchant Services referrals.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env` and fill in:
   - `ANTHROPIC_API_KEY` — powers chain/priority judgment calls and email drafting
   - `DATABASE_URL` — Postgres (Vercel Postgres, Neon, or Supabase all work)
   - `GOOGLE_PLACES_API_KEY` — business search (Places API "New", billing required)
   - `HUNTER_API_KEY` — optional, fallback when a business's own site has no findable email
   - `DATA_AXLE_API_KEY` — optional, modeled revenue estimates (only called for leads that pass the free filter)
   - `OPENCORPORATES_API_TOKEN` — optional, business-filing/owner lookups (only called for H/M priority leads)
   - `AGENT_TRIGGER_SECRET` — any random string, protects the trigger endpoint
3. `npx prisma db push` to create tables
4. `npm run dev`

## Running a search

```bash
curl -X POST http://localhost:3000/api/agent/run \
  -H "Content-Type: application/json" \
  -H "x-trigger-secret: <your secret>" \
  -d '{"industry": "plumbing", "region": "Denver, CO"}'
```

Industries with hand-tuned search queries (edit `lib/places.ts` to add more):
`plumbing`, `restaurant`, `gas_station`, `gym`. Anything else falls back to a
generic "independently owned {industry}" query — scope is intentionally open,
per the plan; category isn't a hard-coded list, it's just how you tell it
what to search for.

## Using it (no terminal needed)

The app now has a full tab-based UI:

- **Dashboard** — live stats, recent runs, whale alerts
- **Search** — trigger single-region or nationwide-sweep searches from a form, no curl. Also has **Bulk Import**: paste a list of business names (e.g. from a chamber of commerce or trade association directory) and each gets resolved and run through the same scoring pipeline.
- **Leads** — browse the ranked list, assign a rep, mark deals closed
- **Salesman** — review drafts, approve/reject, or type an instruction ("make this more casual") to get a revised version
- **Clients** — your book of active accounts, a form to manually add existing Pinnacle clients, a **Log referral** action per account (the "who else do you know" moment, turned into a real scored lead instead of a note that gets forgotten), and a **Team** section to add reps and see their override % and closed count
- **Performance** — which persuasion framework actually gets replies and closes, broken down by the `framework` tag every draft carries
- **Assistant** — chat with an assistant that's aware of your live pipeline data

The old curl-based endpoints (`/api/agent/run`, `/api/agent/batch`) still exist and still require `AGENT_TRIGGER_SECRET` + the Vercel protection bypass header — useful for automation/cron later, but day-to-day use should go through the Search tab instead.

## What a single run actually does

1. Searches **Google Places and Yelp** for the industry/region, merged and deduped (`lib/yelp.ts`)
2. Filters out chains (keyword list + Claude judgment call)
3. Cheap free-signal pre-filter (reviews, price level) before spending money
4. Modeled revenue lookup (Data Axle), converted to estimated monthly card
   volume using category card-share (`lib/cardVolume.ts`)
5. **Hard qualifying gate: drops anything under $10,000/month estimated
   card volume.** No ceiling above it.
6. Computes a fee-pain ("switching pain") score and picks a pricing angle
   (dual vs. fixed) to lead with in outreach
7. Assigns a risk tier and our estimated keep % (`lib/riskTier.ts` — tune
   this against Pinnacle's real numbers, these are placeholders)
8. **Scans the business's own recent reviews for live payment-friction
   language** ("card machine was down," "cash only") — a timing signal
   separate from size; a Medium-priority lead with this signal gets bumped
   to High (`lib/reviewSignals.ts`)
9. For H/M priority leads: owner lookup via OpenCorporates, clustered
   against every other lead to catch multi-location owners (`lib/ownerResolution.ts`)
   — a portfolio size > 1 logs a "WHALE ALERT" in the run log
10. Finds an email (site scrape → Hunter fallback), checked against the
    permanent suppression list first
11. Drafts a cold-open email using `lib/emailDraft.ts` — saved as
    `pending_review`, never sent automatically

## Running nationwide

`POST /api/agent/batch` with `{"industry": "plumbing"}` (and the same
`x-trigger-secret` header) sweeps a starter list of 10 major metros
end-to-end, paced between calls. Pass `"metros": [...]` to use your own
list. `lib/batchRunner.ts` has the starter metro list — edit freely, and
swap the loop for a real queue (Vercel Queues / Inngest) once the metro
count gets large enough to hit serverless execution time limits.

## Reviewing and approving outreach

**Nothing sends on its own.** Every draft lands in the `EmailDraft` table
with `status: "pending_review"`.

- `GET /api/drafts` — lists everything awaiting review
- `POST /api/drafts/:id/approve` with `{"decision": "approved"}` or `{"decision": "rejected"}`

Approving marks it ready — actual sending is deliberately left as a separate
manual step (copy into your email tool of choice) so "approved in the
system" can never silently become "sent to the prospect." Once you've seen
enough real replies to trust the drafting quality, that manual send step can
be automated — not a day-one decision.

When a prospect replies: `POST /api/leads/reply` with
`{"leadId": "...", "theirReply": "their email text"}` drafts a tone-matched
follow-up, same review flow.

## Closing a deal and tracking the book

`POST /api/leads/close` with `{"leadId": "...", "pricingModel": "dual"}`
moves a lead to `status: "client"` and creates an `Account` record — this is
the start of the post-close tracking, not the end of the lead's story.

- `GET /api/accounts/upsell-scan` — flags active accounts missing things
  Pinnacle offers (hardware upgrade, gift cards, ATM, faster funding),
  filtered by category relevance
- `GET /api/accounts/retention-sweep` — scores churn risk across the active
  book (volume drop vs. estimate, staleness since last check-in) and flags
  anything worth a proactive call

Both are meant to run on a schedule (Vercel Cron, or manually while the book
is still small) — set up in `vercel.json` once you're ready.

## Suppression / do-not-contact

`POST /api/suppression` with `{"email": "...", "reason": "opted_out"}` adds a
permanent entry. Checked automatically before every lead gets an email
drafted — an opt-out or bounce is never re-contacted, even if the same
business turns up again under a different search.

## Referral partners

`POST /api/referrals` to log an accountant/bookkeeper/POS vendor
relationship. `GET /api/referrals` shows each partner alongside every lead
they've sent through — referred leads get the same qualification and
ranking treatment as sourced ones instead of living untracked in an inbox.

## Export

`GET /api/leads/export` — full ranked CSV: volume, fee-pain score, risk
tier, our keep %, pricing angle, owner name, and linked-location count,
sorted by priority then volume.

## Scaling to "nationwide"

The `/api/agent/batch` endpoint above covers a first real sweep. For a much
larger run — hundreds of metros, or every metro × every industry — swap the
in-request loop in `lib/batchRunner.ts` for a real queue (Vercel Queues,
Inngest), paced against your Google Places quota and Anthropic rate limits.

## Design

The dashboard's visual style is a token system (`app/globals.css`) inspired
by Pinnacle's fintech/"stop overpaying" positioning and geometric-A
logomark — navy header, blue accent, green for positive numbers, red for
anything needing attention. I couldn't read Pinnacle's actual CSS (their
site is a client-rendered app), so these are reasonable placeholder hex
values, not an exact match. Swap the values at the top of `globals.css` for
their real brand colors if you get them.

## Two things to confirm with Pinnacle before real volume

1. Their actual restricted-category list and risk-tier breakdown — `lib/riskTier.ts`
   has placeholder estimates that should get replaced with real numbers.
2. Whether specific disclosure language or an agent ID is required when
   reaching out under their name — worth baking into `lib/emailDraft.ts`'s
   prompt once known, rather than adding it after outreach has already gone out.

## Before you send anything

This pulls public business contact info for B2B cold email — CAN-SPAM
applies (accurate sender info, a real postal address in the email, opt-outs
honored promptly — the suppression list above is built for exactly this).
Worth a quick read of the FTC's compliance guide before the first real send:
https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business

Also worth seeding `ChainExclusion` in the DB with any false positives you
spot — the keyword list in `lib/chainFilter.ts` is a starting point, not
exhaustive.
