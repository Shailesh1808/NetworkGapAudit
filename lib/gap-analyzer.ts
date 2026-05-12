import { v4 as uuidv4 } from 'uuid';
import type {
  ClassifiedConnection,
  TargetCompany,
  NetworkAnalysis,
  NetworkGap,
  TargetCompanyAnalysis,
  SeniorityLevel,
} from './types';
import { scoreConnection } from './scoring';

const DECISION_MAKER: SeniorityLevel[] = ['director', 'vp', 'c-suite', 'founder'];
const SENIOR_PLUS: SeniorityLevel[] = ['senior', 'lead', 'manager', 'director', 'vp', 'c-suite', 'founder'];

function daysSince(d: Date | null): number {
  if (!d) return 1800;
  return (Date.now() - d.getTime()) / (24 * 3600 * 1000);
}

function norm(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function companiesMatch(a: string, b: string): boolean {
  const na = norm(a);
  const nb = norm(b);
  return na === nb || na.includes(nb) || nb.includes(na);
}

function industriesMatch(a: string | null, b: string | null): boolean {
  if (!a || !b) return false;
  return a.toLowerCase() === b.toLowerCase();
}

function pct(n: number, total: number): number {
  return total === 0 ? 0 : Math.round((n / total) * 100);
}

function inferTargetIndustry(
  directConnections: ClassifiedConnection[],
  targetName: string
): string | null {
  if (directConnections.length > 0) {
    const industries = directConnections
      .map(c => c.enrichedCompany?.industry)
      .filter(Boolean) as string[];
    if (industries.length > 0) return industries[0];
  }
  return null;
}

export function analyzeNetwork(
  connections: ClassifiedConnection[],
  targetCompanies: TargetCompany[]
): NetworkAnalysis {
  const skipped = connections.filter(c => c.isCareerBreak);
  const active = connections.filter(c => !c.isCareerBreak);
  const skipReasons: Record<string, number> = {};
  if (skipped.length) skipReasons['Career break / seeking'] = skipped.length;

  // ── Distributions ──────────────────────────────────────────────────────────
  const seniorityDist: Record<string, number> = {};
  const companyDist: Record<string, number> = {};
  const industryDist: Record<string, number> = {};
  const stageDist: Record<string, number> = {};
  const deptDist: Record<string, number> = {};
  let totalAgeDays = 0;
  let datedCount = 0;
  const lowConfIds: string[] = [];
  const flaggedIds: string[] = [];

  for (const c of active) {
    seniorityDist[c.seniorityLevel] = (seniorityDist[c.seniorityLevel] ?? 0) + 1;
    const co = c.company || 'Unknown';
    companyDist[co] = (companyDist[co] ?? 0) + 1;
    const ind = c.enrichedCompany?.industry ?? 'Unknown';
    industryDist[ind] = (industryDist[ind] ?? 0) + 1;
    const st = c.enrichedCompany?.stage ?? 'unknown';
    stageDist[st] = (stageDist[st] ?? 0) + 1;
    if (c.department) deptDist[c.department] = (deptDist[c.department] ?? 0) + 1;

    if (c.connectedOn) {
      totalAgeDays += daysSince(c.connectedOn);
      datedCount++;
    }
    if (c.seniorityConfidence < 0.6) lowConfIds.push(c.id);
    if ((c.enrichedCompany?.confidence ?? 1) < 0.5) flaggedIds.push(c.id);
  }

  const avgAge = datedCount > 0 ? totalAgeDays / datedCount : 0;
  const total = active.length;

  // ── Per-target analysis ────────────────────────────────────────────────────
  const targetAnalysis: TargetCompanyAnalysis[] = targetCompanies.map(target => {
    const direct = active.filter(c => companiesMatch(c.company, target.name));
    const targetInd = inferTargetIndustry(direct, target.name);

    const industryConn = active.filter(
      c =>
        !companiesMatch(c.company, target.name) &&
        industriesMatch(c.enrichedCompany?.industry ?? null, targetInd)
    );

    const scored = active
      .map(c => scoreConnection(c, target, targetInd))
      .filter(s => s.score > 8)
      .sort((a, b) => b.score - a.score)
      .slice(0, 15);

    const hasDMs = scored.slice(0, 8).some(s => DECISION_MAKER.includes(s.connection.seniorityLevel));
    const hasSenior = scored.some(s => SENIOR_PLUS.includes(s.connection.seniorityLevel));

    const coverageScore = Math.min(
      100,
      (direct.length > 0 ? 40 : 0) +
        (hasDMs ? 30 : 0) +
        (hasSenior ? 20 : 0) +
        Math.min(10, scored.length)
    );

    const tGaps: string[] = [];
    if (direct.length === 0) tGaps.push('No direct connections at this company');
    if (!hasDMs) tGaps.push('No Director+ contacts relevant to this target');
    if (!hasSenior) tGaps.push('No senior-level contacts in the relevant industry');
    if (scored.length < 3) tGaps.push('Fewer than 3 relevant contacts found');

    const targetDept = target.inferredDepartment;
    const hasDeptMatch = targetDept
      ? scored.some(s => s.connection.department?.toLowerCase().includes(targetDept.toLowerCase()))
      : true;

    return {
      targetCompany: target,
      directConnections: direct,
      industryConnections: industryConn,
      topRelevantConnections: scored,
      coverageScore,
      seniorityGap: !hasSenior,
      departmentGap: !hasDeptMatch,
      hasDecisionMakers: hasDMs,
      gaps: tGaps,
    };
  });

  // ── Gap detection ──────────────────────────────────────────────────────────
  const gaps: NetworkGap[] = [];
  const allTargetNames = targetCompanies.map(t => t.name);

  // 1. Thin network
  if (total < 50) {
    gaps.push({
      id: uuidv4(),
      type: 'thin_network',
      severity: 'critical',
      title: 'Network Too Small for Reliable Analysis',
      description: `Your network contains only ${total} active connections. Reliable gap analysis requires at least 50 connections — ideally 150+. Results below are directional at best.`,
      affectedTargetCompanies: allTargetNames,
      metric: `${total} total connections`,
      recommendation:
        'Prioritise growing your network before relying on these insights. Target 5–10 new connections per week in your target industry.',
    });
  }

  // 2. Zero direct coverage at a target company
  for (const tca of targetAnalysis) {
    if (tca.directConnections.length === 0) {
      gaps.push({
        id: uuidv4(),
        type: 'company_coverage_gap',
        severity: tca.coverageScore < 25 ? 'critical' : 'high',
        title: `No Direct Connections at ${tca.targetCompany.name}`,
        description: `You have 0 connections currently employed at ${tca.targetCompany.name}. You do have ${tca.industryConnections.length} adjacent-industry contact${tca.industryConnections.length !== 1 ? 's' : ''} and ${tca.topRelevantConnections.length} potentially useful contact${tca.topRelevantConnections.length !== 1 ? 's' : ''} who could provide warm introductions.`,
        affectedTargetCompanies: [tca.targetCompany.name],
        metric: '0 direct connections',
        recommendation: `Ask your top ${Math.min(3, tca.topRelevantConnections.length)} relevant contacts for introductions. Use LinkedIn's "Alumni" feature and attend events where ${tca.targetCompany.name} employees speak or network.`,
      });
    }
  }

  // 3. Seniority gap across the full network
  const seniorCount = active.filter(c => SENIOR_PLUS.includes(c.seniorityLevel)).length;
  const seniorPct = pct(seniorCount, total);
  if (seniorPct < 25 && total >= 20) {
    gaps.push({
      id: uuidv4(),
      type: 'seniority_gap',
      severity: seniorPct < 10 ? 'critical' : 'high',
      title: 'Senior-Level Contacts Are Under-Represented',
      description: `Only ${seniorPct}% of your network (${seniorCount} of ${total} connections) are at senior-or-above seniority. Hiring decisions for ${targetCompanies.map(t => `"${t.role}"`).join(', ')} roles are driven or heavily influenced by senior staff — yet they are scarce in your network.`,
      affectedTargetCompanies: allTargetNames,
      metric: `${seniorPct}% senior connections (target: ≥ 25%)`,
      recommendation:
        'Connect with Directors, VPs, and Heads-of-Department at your target companies. Engage meaningfully with 2–3 of their LinkedIn posts before cold-messaging.',
    });
  }

  // 4. No decision-makers for specific targets
  const noDMTargets = targetAnalysis.filter(tca => !tca.hasDecisionMakers);
  if (noDMTargets.length > 0) {
    const dmCount = active.filter(c => DECISION_MAKER.includes(c.seniorityLevel)).length;
    gaps.push({
      id: uuidv4(),
      type: 'seniority_gap',
      severity: 'high',
      title: 'No Decision-Maker Contacts for Key Targets',
      description: `You have ${dmCount} Director+ connection${dmCount !== 1 ? 's' : ''} total, but none are relevant to ${noDMTargets.map(t => t.targetCompany.name).join(', ')}. Decision-makers drive or veto final hiring decisions — referrals from this tier convert at a dramatically higher rate than peer referrals.`,
      affectedTargetCompanies: noDMTargets.map(t => t.targetCompany.name),
      metric: `0 Director+ contacts relevant to ${noDMTargets.length} target${noDMTargets.length !== 1 ? 's' : ''}`,
      recommendation:
        'Use LinkedIn job postings to identify likely hiring managers, then map second-degree paths through your existing network. A warm intro from even a mid-level contact at the target company is 5× more effective than cold outreach.',
    });
  }

  // 5. Stage mismatch
  const topStageEntry = Object.entries(stageDist).sort((a, b) => b[1] - a[1])[0];
  if (topStageEntry && total >= 30) {
    const [topStage, topStageCount] = topStageEntry;
    const topStagePct = pct(topStageCount, total);

    // If network is heavily skewed toward one stage but targets suggest another
    const publicCompanies = ['google', 'microsoft', 'apple', 'meta', 'amazon', 'salesforce', 'oracle', 'netflix', 'shopify', 'stripe', 'uber', 'airbnb', 'nvidia', 'adobe', 'intel', 'cisco'];
    const targetSeemPublic = targetCompanies.some(t =>
      publicCompanies.some(p => t.name.toLowerCase().includes(p))
    );
    const networkMostlyStartup = ['pre-seed', 'seed', 'series-a', 'series-b'].includes(topStage) && topStagePct > 40;

    if (networkMostlyStartup && targetSeemPublic) {
      gaps.push({
        id: uuidv4(),
        type: 'stage_mismatch',
        severity: 'medium',
        title: 'Network Skewed Toward Early-Stage; Targets Are Later-Stage',
        description: `${topStagePct}% of your connections (${topStageCount} people) are at ${topStage} companies, but your target companies appear to be at a more mature stage. Early-stage insiders have different networks and referral pathways than those at established firms.`,
        affectedTargetCompanies: allTargetNames,
        metric: `${topStagePct}% connections at ${topStage} stage`,
        recommendation:
          'Deliberately connect with employees at later-stage or public companies in your target space. Alumni networks of your target companies are an excellent source.',
      });
    }
  }

  // 6. Stale network
  if (datedCount >= 20) {
    const staleCount = active.filter(
      c => c.connectedOn && daysSince(c.connectedOn) > 365 * 2
    ).length;
    const stalePct = pct(staleCount, total);
    if (stalePct > 60) {
      gaps.push({
        id: uuidv4(),
        type: 'recency_gap',
        severity: 'medium',
        title: 'Most Connections Are More Than 2 Years Old',
        description: `${stalePct}% of your connections (${staleCount} people) were added more than 2 years ago. Outreach to dormant connections has significantly lower reply rates — people forget you, change roles, or leave the industry.`,
        affectedTargetCompanies: allTargetNames,
        metric: `${stalePct}% connections ≥ 2 years old`,
        recommendation:
          'Warm up 10–20 high-value dormant connections by liking or commenting on their recent posts before reaching out. Reference something specific from their feed to re-establish familiarity.',
      });
    }
  }

  // 6b. High unknown-seniority rate → data quality gap
  const unknownCount = active.filter(c => c.seniorityLevel === 'unknown').length;
  const unknownPct = pct(unknownCount, total);
  if (unknownPct > 65 && total >= 30) {
    gaps.push({
      id: uuidv4(),
      type: 'seniority_gap',
      severity: unknownPct > 80 ? 'high' : 'medium',
      title: 'Too Many Connections Have Unclassifiable Titles',
      description: `${unknownPct}% of your connections (${unknownCount} of ${total}) could not be seniority-classified — likely because of very generic, non-English, or missing job titles. Scoring and gap detection will be less reliable than normal.`,
      affectedTargetCompanies: allTargetNames,
      metric: `${unknownPct}% unclassifiable (target: < 30%)`,
      recommendation: 'For higher accuracy, export only connections with complete English profiles. Focus manual review on your top 50 highest-value connections and verify their seniority against the scoring table.',
    });
  }

  // 7. Industry concentration mismatch
  const topInd = Object.entries(industryDist)
    .filter(([k]) => k !== 'Unknown')
    .sort((a, b) => b[1] - a[1])[0];

  if (topInd && total >= 30) {
    const [topIndName, topIndCount] = topInd;
    const topIndPct = pct(topIndCount, total);

    const targetIndustries = new Set(
      targetAnalysis
        .flatMap(tca => tca.directConnections)
        .map(c => c.enrichedCompany?.industry)
        .filter((x): x is string => Boolean(x))
    );

    if (
      topIndPct > 40 &&
      targetIndustries.size > 0 &&
      !targetIndustries.has(topIndName)
    ) {
      gaps.push({
        id: uuidv4(),
        type: 'industry_mismatch',
        severity: 'medium',
        title: `Network Concentrated in ${topIndName} — Targets Are Elsewhere`,
        description: `${topIndPct}% of your analysed connections (${topIndCount} people) are in ${topIndName}. Your target companies are in different industries. Cross-industry referrals have a much lower conversion rate and hiring managers discount candidates without relevant network context.`,
        affectedTargetCompanies: allTargetNames,
        metric: `${topIndPct}% network in ${topIndName}`,
        recommendation:
          'Build deliberate bridges into your target industry. Join relevant Slack communities, attend industry meetups, and engage publicly with target-industry thought leaders to make your presence visible.',
      });
    }
  }

  // 8. Department / function gap
  const deptGapTargets = targetAnalysis.filter(
    tca => tca.departmentGap && tca.targetCompany.inferredDepartment
  );
  if (deptGapTargets.length > 0) {
    const dept = deptGapTargets[0].targetCompany.inferredDepartment!;
    const names = deptGapTargets.map(t => t.targetCompany.name);
    gaps.push({
      id: uuidv4(),
      type: 'department_gap',
      severity: 'high',
      title: `No ${dept} Contacts Relevant to Your Targets`,
      description: `Your network has no connections classified in ${dept}, yet ${names.join(' and ')} ${names.length === 1 ? 'is' : 'are'} your target${names.length !== 1 ? 's' : ''} for this function. Hiring managers rely heavily on referrals from within their own department — cross-functional referrals are rarely forwarded to interviews.`,
      affectedTargetCompanies: names,
      metric: `0 relevant connections in ${dept}`,
      recommendation: `Build deliberate ${dept} connections: join function-specific Slack/Discord communities, attend role-relevant meetups, and engage publicly with ${dept} thought leaders on LinkedIn before cold-messaging.`,
    });
  }

  // ── Sort gaps by severity ──────────────────────────────────────────────────
  const sevOrder = { critical: 0, high: 1, medium: 2, low: 3 };
  gaps.sort((a, b) => sevOrder[a.severity] - sevOrder[b.severity]);

  // ── Overall quality ────────────────────────────────────────────────────────
  const avgCoverage =
    targetAnalysis.reduce((s, t) => s + t.coverageScore, 0) /
    Math.max(1, targetAnalysis.length);

  let quality = 40;
  quality += pct(seniorCount, total) * 0.3;
  quality += (avgCoverage / 100) * 20;
  if (avgAge < 365) quality += 10;
  else if (avgAge > 365 * 2) quality -= 10;
  if (total >= 500) quality += 5;
  else if (total < 50) quality -= 20;

  return {
    totalConnections: connections.length,
    analyzedConnections: total,
    skippedConnections: skipped.length,
    skipReasons,
    seniorityDistribution: seniorityDist,
    companyDistribution: companyDist,
    industryDistribution: industryDist,
    stageDistribution: stageDist,
    departmentDistribution: deptDist,
    averageConnectionAge: avgAge,
    gaps,
    targetCompanyAnalysis: targetAnalysis,
    overallNetworkQuality: Math.min(100, Math.max(0, Math.round(quality))),
    lowConfidenceCount: lowConfIds.length,
    flaggedConnections: flaggedIds,
  };
}
