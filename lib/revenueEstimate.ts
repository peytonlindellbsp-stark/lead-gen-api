/**
 * Modeled (not actual) annual revenue lookup via Data Axle's Places API.
 * This is an ESTIMATE the data broker calculates from employee count,
 * sq footage, industry codes, etc -- not a real financial figure. Treat it
 * as a ranking signal, not a fact you'd repeat to the business owner.
 *
 * Data Axle docs: https://developer.data-axle.com/
 * (Dun & Bradstreet's "D&B Direct+" API is a paid alternative with similar
 * modeled-revenue fields if you'd rather go that route.)
 *
 * Only call this for leads that already passed scoreProxy()'s free gate --
 * each call costs money regardless of category.
 */
export interface RevenueEstimate {
  estRevenueLow: number | null;
  estRevenueHigh: number | null;
  employeeCountEstimate: number | null;
}

export async function lookupRevenueEstimate(
  businessName: string,
  address: string
): Promise<RevenueEstimate | null> {
  const apiKey = process.env.DATA_AXLE_API_KEY;
  if (!apiKey) return null;

  const res = await fetch("https://api.data-axle.com/v1/places/search", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "X-AUTH-TOKEN": apiKey,
    },
    body: JSON.stringify({
      query: { name: businessName, full_address: address },
      packages: ["standard_v2"], // includes modeled sales volume / employee count
    }),
  });

  if (!res.ok) return null;

  const data = await res.json();
  const record = data?.documents?.[0];
  if (!record) return null;

  return {
    estRevenueLow: record.sales_volume_low ?? null,
    estRevenueHigh: record.sales_volume_high ?? null,
    employeeCountEstimate: record.employee_count ?? null,
  };
}
