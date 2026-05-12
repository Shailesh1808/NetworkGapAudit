import { NextRequest, NextResponse } from 'next/server';
import { enrichCompanies } from '@/lib/company-enricher';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as { companies: string[] };

    if (!Array.isArray(body.companies) || body.companies.length === 0) {
      return NextResponse.json({ error: 'companies array is required.' }, { status: 400 });
    }

    const enriched = await enrichCompanies(body.companies);
    return NextResponse.json(enriched);
  } catch (err) {
    console.error('[enrich-companies]', err);
    return NextResponse.json({ error: 'Company enrichment failed.' }, { status: 500 });
  }
}
