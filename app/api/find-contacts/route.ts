import { NextRequest, NextResponse } from 'next/server';

export interface FoundContact {
  name: string;
  title: string;
  linkedinUrl: string | null;
  company: string;
  source: 'apollo';
}

export interface FindContactsResult {
  contacts: FoundContact[];
  linkedInSearchUrl: string;
  linkedInSecondDegreeUrl: string;
  apolloConfigured: boolean;
}

function buildLinkedInUrls(company: string, titles: string[]): { general: string; secondDegree: string } {
  // General: keyword search for the right titles at the company
  const kw = encodeURIComponent(`${titles[0]} ${company}`);
  const general = `https://www.linkedin.com/search/results/people/?keywords=${kw}`;

  // Second-degree: same search but filtered to 2nd-degree connections
  // facetNetwork=["S"] = 2nd degree only
  const secondDegree = `https://www.linkedin.com/search/results/people/?keywords=${kw}&facetNetwork=%5B%22S%22%5D`;

  return { general, secondDegree };
}

async function searchApollo(company: string, titles: string[]): Promise<FoundContact[]> {
  const apiKey = process.env.APOLLO_API_KEY;
  if (!apiKey) return [];

  try {
    const res = await fetch('https://api.apollo.io/api/v1/mixed_people/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-cache' },
      body: JSON.stringify({
        api_key: apiKey,
        q_organization_name: company,
        person_titles: titles,
        // Bias toward senior decision-makers
        person_seniorities: ['director', 'vp', 'c_suite', 'partner', 'manager'],
        page: 1,
        per_page: 6,
      }),
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      console.warn('[find-contacts] Apollo returned', res.status);
      return [];
    }

    const data = await res.json() as {
      people?: {
        name: string;
        title?: string;
        linkedin_url?: string;
        organization?: { name?: string };
      }[];
    };

    return (data.people ?? []).map(p => ({
      name: p.name,
      title: p.title ?? 'Unknown title',
      linkedinUrl: p.linkedin_url ?? null,
      company: p.organization?.name ?? company,
      source: 'apollo' as const,
    }));
  } catch (err) {
    console.warn('[find-contacts] Apollo error:', (err as Error).message);
    return [];
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as { company: string; titles: string[]; role: string };

    if (!body.company || !Array.isArray(body.titles)) {
      return NextResponse.json({ error: 'company and titles are required.' }, { status: 400 });
    }

    const urls = buildLinkedInUrls(body.company, body.titles);
    const apolloConfigured = Boolean(process.env.APOLLO_API_KEY);
    const contacts = apolloConfigured ? await searchApollo(body.company, body.titles) : [];

    const result: FindContactsResult = {
      contacts,
      linkedInSearchUrl: urls.general,
      linkedInSecondDegreeUrl: urls.secondDegree,
      apolloConfigured,
    };

    return NextResponse.json(result);
  } catch (err) {
    console.error('[find-contacts]', err);
    return NextResponse.json({ error: 'Contact search failed.' }, { status: 500 });
  }
}
