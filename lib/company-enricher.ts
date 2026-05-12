import Anthropic from '@anthropic-ai/sdk';
import type { EnrichedCompany, CompanySize, CompanyStage } from './types';

const client = new Anthropic({ apiKey: process.env.CLAUDE_API_KEY });

interface ClearbitSuggestion {
  name: string;
  domain: string;
  logo: string;
}

function normalizeCompanyName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[,.]?\s*(inc\.?|llc\.?|ltd\.?|corp\.?|co\.?|gmbh|ag|plc|pty|pvt|srl|bv|nv|sa|s\.a\.)?\s*$/i, '')
    .trim();
}

function nameSimilarity(a: string, b: string): number {
  const na = normalizeCompanyName(a);
  const nb = normalizeCompanyName(b);
  if (na === nb) return 1.0;
  if (na.includes(nb) || nb.includes(na)) return 0.85;

  const tokA = new Set(na.split(/\W+/).filter(t => t.length > 2));
  const tokB = new Set(nb.split(/\W+/).filter(t => t.length > 2));
  const inter = [...tokA].filter(t => tokB.has(t)).length;
  const union = new Set([...tokA, ...tokB]).size;
  return union > 0 ? inter / union : 0;
}

function inferIndustryFromContext(domain: string | null, companyName: string): string | null {
  const combined = `${domain ?? ''} ${companyName}`.toLowerCase();

  const rules: [RegExp, string][] = [
    [/\.edu\b|university|college|school of |institute of technology|polytechnic/i, 'Education'],
    [/\.gov\b|government|dept\.|department of |bureau of |office of |state agency/i, 'Government'],
    [/\.mil\b|army|navy|air force|marines|military|defense contractor/i, 'Defense'],
    [/\.org\b|foundation|nonprofit|non-profit|charity|ngo /i, 'Non-Profit'],
    [/hospital|clinic|health system|medical center|health care|healthcare/i, 'Healthcare'],
    [/pharma|biotech|biopharma|therapeutics|genomics|diagnostics|drug discovery/i, 'Biotech & Pharma'],
    [/bank |banking|financial services|wealth management|asset management|insurance|hedge fund|private equity|venture capital|vc |investment bank/i, 'Financial Services'],
    [/fintech|payments|paytech|lending|neobank|wealthtech|insurtech/i, 'Fintech'],
    [/legal|law firm|attorneys|law llp|solicitors/i, 'Legal Services'],
    [/consulting|advisors|advisory group|management consulting|mckinsey|bain|bcg|deloitte|accenture|pwc|kpmg|ey |ernst|booz/i, 'Consulting'],
    [/media|news|publishing|press|entertainment|streaming|gaming|esports/i, 'Media & Entertainment'],
    [/retail|e-?commerce|ecommerce|marketplace|d2c|direct to consumer|consumer brands/i, 'Retail & E-commerce'],
    [/real estate|realty|property|reit/i, 'Real Estate'],
    [/manufacturing|industrial|factory|production|automotive|aerospace|chemical/i, 'Manufacturing'],
    [/logistics|shipping|freight|supply chain|transportation|trucking/i, 'Transportation & Logistics'],
    [/adtech|martech|ad tech|marketing technology|digital advertising/i, 'AdTech'],
    [/cybersecurity|infosec|security software/i, 'Cybersecurity'],
    [/cloud|infrastructure|devops|platform|developer tools|devtools/i, 'Cloud & Infrastructure'],
    [/saas|b2b software|enterprise software|crm |erp |hrm |hris /i, 'Enterprise SaaS'],
    [/consumer tech|social media|social network|messaging|on-demand|gig economy/i, 'Consumer Tech'],
    [/data analytics|business intelligence|data platform|data infrastructure/i, 'Data & Analytics'],
    [/artificial intelligence|machine learning|ai company|ai platform|llm|generative ai/i, 'AI / ML'],
    [/hardware|semiconductors|chip|microprocessor|iot|embedded systems/i, 'Hardware & Semiconductors'],
    [/construction|architecture|engineering firm|civil engineering|urban planning/i, 'Construction & Engineering'],
    [/food|beverage|restaurant|hospitality|travel|tourism|hotel/i, 'Hospitality & Food'],
    [/energy|oil|gas|renewable|solar|wind|utilities|cleantech|climate/i, 'Energy & Cleantech'],
    [/telecom|telecommunications|wireless|isp |internet service/i, 'Telecommunications'],
    [/staffing|recruiting|hr tech|talent|workforce/i, 'HR & Recruiting'],
  ];

  for (const [re, label] of rules) {
    if (re.test(combined)) return label;
  }
  return null;
}

async function fetchClearbit(name: string): Promise<ClearbitSuggestion | null> {
  if (!name.trim()) return null;
  try {
    const url = `https://autocomplete.clearbit.com/v1/companies/suggest?query=${encodeURIComponent(name)}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'NetworkGapAuditor/1.0' },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return null;
    const data: ClearbitSuggestion[] = await res.json();
    if (!data?.length) return null;
    // Accept the first result if it's a good enough name match
    return nameSimilarity(data[0].name, name) >= 0.55 ? data[0] : null;
  } catch {
    return null;
  }
}

interface AIEnrichment {
  industry: string | null;
  companySize: CompanySize | null;
  stage: CompanyStage | null;
  isStealthStartup: boolean;
  confidence: number;
}

async function enrichBatchWithAI(names: string[]): Promise<Record<string, AIEnrichment>> {
  const prompt = `You are a company research analyst. For each company, provide structured enrichment.

Size options: solo (1 person), tiny (2–10), small (11–50), medium (51–500), large (501–5000), enterprise (5000+)
Stage options: pre-seed, seed, series-a, series-b, series-c+, public, non-profit, government, acquired, unknown
Industry: be specific (e.g., "Enterprise SaaS", "Fintech", "Biotech & Pharma", "Management Consulting", "Consumer Tech", "E-commerce", "Healthcare IT")

Companies:
${names.map((n, i) => `${i + 1}. ${n}`).join('\n')}

Return ONLY JSON (no markdown):
{
  "CompanyName": {
    "industry": "string or null",
    "companySize": "enum or null",
    "stage": "enum",
    "isStealthStartup": false,
    "confidence": 0.0
  }
}
If unknown, make best-effort inference from name and set confidence ≤ 0.4.`;

  const msg = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 3000,
    messages: [{ role: 'user', content: prompt }],
  });

  const text = msg.content[0].type === 'text' ? msg.content[0].text : '';
  try {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error('no JSON');
    const parsed = JSON.parse(m[0]) as Record<string, AIEnrichment>;
    // Normalise keys — Claude sometimes returns keys with slight variations
    const out: Record<string, AIEnrichment> = {};
    for (const inputName of names) {
      const matchKey = Object.keys(parsed).find(k => nameSimilarity(k, inputName) >= 0.7);
      if (matchKey) out[inputName] = parsed[matchKey];
    }
    return out;
  } catch {
    const fallback: Record<string, AIEnrichment> = {};
    for (const n of names) {
      fallback[n] = { industry: null, companySize: null, stage: 'unknown', isStealthStartup: false, confidence: 0.2 };
    }
    return fallback;
  }
}

export async function enrichCompanies(
  companyNames: string[]
): Promise<Record<string, EnrichedCompany>> {
  const unique = [...new Set(companyNames.map(n => n.trim()).filter(Boolean))];
  const result: Record<string, EnrichedCompany> = {};

  const noMatch: string[] = [];

  // 1. Clearbit — run in parallel (capped to avoid rate limits)
  const CLEARBIT_CONCURRENCY = 5;
  for (let i = 0; i < unique.length; i += CLEARBIT_CONCURRENCY) {
    const chunk = unique.slice(i, i + CLEARBIT_CONCURRENCY);
    await Promise.all(
      chunk.map(async name => {
        const cb = await fetchClearbit(name);
        if (cb) {
          const ruleIndustry = inferIndustryFromContext(cb.domain, name);
          result[name] = {
            name: cb.name,
            normalizedName: normalizeCompanyName(name),
            domain: cb.domain,
            logo: cb.logo,
            industry: ruleIndustry,
            companySize: null, // autocomplete doesn't return size
            stage: null,       // will be filled by AI for targets or left null
            isStealthStartup: false,
            source: 'clearbit',
            confidence: 0.85,
          };
        } else {
          noMatch.push(name);
        }
      })
    );
  }

  // 2. Rule-based fallback for well-known patterns
  const stillNoMatch: string[] = [];
  for (const name of noMatch) {
    const stealthFlag = /\b(stealth|undisclosed|confidential)\b/i.test(name);
    const ruleIndustry = inferIndustryFromContext(null, name);

    if (ruleIndustry) {
      result[name] = {
        name,
        normalizedName: normalizeCompanyName(name),
        domain: null,
        logo: null,
        industry: ruleIndustry,
        companySize: null,
        stage: stealthFlag ? 'pre-seed' : null,
        isStealthStartup: stealthFlag,
        source: 'rule_based',
        confidence: 0.60,
      };
    } else {
      stillNoMatch.push(name);
    }
  }

  // 3. AI enrichment for the rest
  const AI_BATCH = 20;
  for (let i = 0; i < stillNoMatch.length; i += AI_BATCH) {
    const batch = stillNoMatch.slice(i, i + AI_BATCH);
    try {
      const aiData = await enrichBatchWithAI(batch);
      for (const name of batch) {
        const d = aiData[name];
        result[name] = {
          name,
          normalizedName: normalizeCompanyName(name),
          domain: null,
          logo: null,
          industry: d?.industry ?? null,
          companySize: d?.companySize ?? null,
          stage: d?.stage ?? 'unknown',
          isStealthStartup: d?.isStealthStartup ?? false,
          source: 'ai_inferred',
          confidence: d?.confidence ?? 0.25,
        };
      }
    } catch {
      for (const name of batch) {
        result[name] = {
          name,
          normalizedName: normalizeCompanyName(name),
          domain: null,
          logo: null,
          industry: null,
          companySize: null,
          stage: 'unknown',
          isStealthStartup: false,
          source: 'unknown',
          confidence: 0.1,
        };
      }
    }
  }

  return result;
}
