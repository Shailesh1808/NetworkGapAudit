import type { ClassifiedConnection, TargetCompany, RelevanceScore, SeniorityLevel } from './types';

const DECISION_MAKER: SeniorityLevel[] = ['director', 'vp', 'c-suite', 'founder'];
const SENIOR_PLUS: SeniorityLevel[] = ['senior', 'lead', 'manager', 'director', 'vp', 'c-suite', 'founder'];

function daysSince(d: Date | null): number {
  if (!d) return 1800;
  return (Date.now() - d.getTime()) / (24 * 3600 * 1000);
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function companyMatch(a: string, b: string): boolean {
  const na = norm(a);
  const nb = norm(b);
  return na === nb || na.includes(nb) || nb.includes(na);
}

// Simple overlap-based industry adjacency
const ADJACENT_CLUSTERS: string[][] = [
  ['enterprise saas', 'software', 'b2b software', 'cloud', 'developer tools', 'devops', 'infrastructure'],
  ['fintech', 'financial services', 'banking', 'payments', 'insurtech', 'wealthtech'],
  ['healthcare', 'biotech', 'pharma', 'health tech', 'digital health', 'medical devices', 'healthtech'],
  ['consumer tech', 'social media', 'e-commerce', 'marketplace', 'consumer', 'gaming'],
  ['ai', 'ml', 'data analytics', 'data', 'machine learning', 'research'],
  ['consulting', 'management consulting', 'advisory', 'professional services', 'strategy'],
  ['media', 'entertainment', 'content', 'streaming', 'publishing', 'advertising', 'adtech'],
  ['hardware', 'semiconductors', 'iot', 'embedded', 'robotics', 'automotive'],
  ['energy', 'cleantech', 'climate', 'renewable', 'utilities'],
  ['education', 'edtech', 'e-learning'],
  ['real estate', 'proptech', 'construction'],
  ['transportation', 'logistics', 'supply chain', 'mobility'],
];

function industryRelationship(a: string | null, b: string | null): 'same' | 'adjacent' | 'none' {
  if (!a || !b) return 'none';
  const na = a.toLowerCase();
  const nb = b.toLowerCase();
  if (na === nb) return 'same';
  for (const cluster of ADJACENT_CLUSTERS) {
    const inA = cluster.some(t => na.includes(t));
    const inB = cluster.some(t => nb.includes(t));
    if (inA && inB) return 'adjacent';
  }
  return 'none';
}

function seniorityScore(level: SeniorityLevel): number {
  const map: Record<SeniorityLevel, number> = {
    'c-suite': 30, 'founder': 28, 'vp': 26, 'director': 24,
    'manager': 20, 'lead': 18, 'senior': 16,
    'mid': 10, 'entry': 5, 'student': 2, 'unknown': 4,
  };
  return map[level] ?? 4;
}

function recencyScore(connectedOn: Date | null): number {
  const days = daysSince(connectedOn);
  if (days < 90)  return 10;
  if (days < 365) return 7;
  if (days < 730) return 4;
  if (days < 1095) return 2;
  return 1;
}

export function scoreConnection(
  conn: ClassifiedConnection,
  target: TargetCompany,
  targetIndustry: string | null | undefined
): RelevanceScore {
  let companyMatchScore = 0;
  let matchType: RelevanceScore['matchType'] = 'none';

  if (companyMatch(conn.company, target.name)) {
    companyMatchScore = 40;
    matchType = 'direct';
  }

  const connIndustry = conn.enrichedCompany?.industry ?? null;
  let industryMatchScore = 0;

  if (companyMatchScore === 0) {
    const rel = industryRelationship(connIndustry, targetIndustry ?? null);
    if (rel === 'same') {
      industryMatchScore = 20;
      matchType = 'industry';
    } else if (rel === 'adjacent') {
      industryMatchScore = 10;
      matchType = 'adjacent';
    }
  }

  const senScore = seniorityScore(conn.seniorityLevel);
  const recScore = recencyScore(conn.connectedOn);

  const totalScore = companyMatchScore + industryMatchScore + senScore + recScore;

  const reasons: string[] = [];
  if (companyMatchScore > 0) reasons.push(`Works at ${target.name}`);
  if (industryMatchScore === 20) reasons.push(`Same industry (${connIndustry})`);
  if (industryMatchScore === 10) reasons.push(`Adjacent industry (${connIndustry})`);
  if (DECISION_MAKER.includes(conn.seniorityLevel)) reasons.push('Decision-maker level contact');
  else if (SENIOR_PLUS.includes(conn.seniorityLevel)) reasons.push('Senior-level contact');
  const days = daysSince(conn.connectedOn);
  if (days < 365) reasons.push('Connected recently (< 1 yr)');

  const confidence =
    conn.seniorityConfidence * (conn.enrichedCompany?.confidence ?? 0.5);

  return {
    connection: conn,
    targetCompany: target,
    score: Math.min(100, Math.round(totalScore)),
    scoreBreakdown: {
      companyMatch: companyMatchScore,
      seniorityMatch: senScore,
      industryMatch: industryMatchScore,
      recencyBonus: recScore,
    },
    reasons,
    confidence,
    matchType,
  };
}
