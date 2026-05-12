import { NextRequest, NextResponse } from 'next/server';
import { classifyConnections } from '@/lib/seniority';
import type { ParsedConnection, EnrichedCompany } from '@/lib/types';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as {
      connections: ParsedConnection[];
      enrichedCompanies: Record<string, EnrichedCompany>;
    };

    if (!Array.isArray(body.connections)) {
      return NextResponse.json({ error: 'connections array is required.' }, { status: 400 });
    }

    const classified = await classifyConnections(
      body.connections,
      body.enrichedCompanies ?? {}
    );

    return NextResponse.json(classified);
  } catch (err) {
    console.error('[classify]', err);
    return NextResponse.json({ error: 'Classification failed.' }, { status: 500 });
  }
}
