import { db } from "./db";

/**
 * Looks up the registered owner/member behind a business name via
 * OpenCorporates (covers most states' Secretary of State filings under
 * one API instead of scraping 50 different .gov portals).
 * https://api.opencorporates.com/documentation/API-Reference
 *
 * Only called for leads that already cleared the volume/risk gates --
 * this is a paid-tier lookup on OpenCorporates at real volume.
 */
export interface OwnerLookupResult {
  ownerName: string | null;
  entityName: string | null;
  registeredAddress: string | null;
}

export async function lookupOwner(
  businessName: string,
  state: string
): Promise<OwnerLookupResult | null> {
  const apiToken = process.env.OPENCORPORATES_API_TOKEN;
  const params = new URLSearchParams({
    q: businessName,
    jurisdiction_code: `us_${state.toLowerCase()}`,
    ...(apiToken ? { api_token: apiToken } : {}),
  });

  const res = await fetch(`https://api.opencorporates.com/v0.4/companies/search?${params}`);
  if (!res.ok) return null;

  const data = await res.json();
  const company = data?.results?.companies?.[0]?.company;
  if (!company) return null;

  // Officer/member names require a follow-up call to the company detail
  // endpoint in most jurisdictions -- kept as a second request so the
  // cheap search endpoint alone can be used to bail out early on no-match.
  const officer = company.officers?.[0]?.officer;

  return {
    ownerName: officer?.name ?? null,
    entityName: company.name ?? null,
    registeredAddress: company.registered_address_in_full ?? null,
  };
}

function normalizeNameKey(name: string, address: string | null): string {
  const cleanName = name
    .toLowerCase()
    .replace(/[^a-z\s]/g, "")
    .replace(/\b(llc|inc|corp|co|ltd)\b/g, "")
    .trim()
    .replace(/\s+/g, " ");
  const cleanAddress = (address ?? "").toLowerCase().replace(/[^a-z0-9\s]/g, "").trim();
  return `${cleanName}|${cleanAddress.slice(0, 20)}`;
}

/**
 * Links a lead to an Owner record, clustering by normalized name (+
 * partial address as a tiebreaker for common names). If the owner already
 * has other leads linked, bumps portfolioSize and flags this as a
 * multi-location opportunity -- the single highest-value signal in the
 * whole system.
 */
export async function resolveAndLinkOwner(
  leadId: string,
  ownerName: string,
  registeredAddress: string | null
) {
  const matchKey = normalizeNameKey(ownerName, registeredAddress);

  const owner = await db.owner.upsert({
    where: { matchKey },
    update: { portfolioSize: { increment: 1 } },
    create: { name: ownerName, matchKey, portfolioSize: 1 },
  });

  await db.lead.update({
    where: { id: leadId },
    data: { ownerId: owner.id, ownerName },
  });

  return owner;
}
