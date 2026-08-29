import { NextRequest, NextResponse } from "next/server";
import { runBulkImport } from "@/lib/bulkImport";

export const dynamic = "force-dynamic";

// POST { names: string[], industry: string, region: string }
export async function POST(req: NextRequest) {
  const { names, industry, region } = await req.json();
  if (!Array.isArray(names) || !industry || !region) {
    return NextResponse.json({ error: "names (array), industry, and region required" }, { status: 400 });
  }

  try {
    const results = await runBulkImport(names, industry, region);
    return NextResponse.json({ results });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
