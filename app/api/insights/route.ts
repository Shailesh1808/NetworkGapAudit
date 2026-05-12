import { NextRequest, NextResponse } from 'next/server';
import Anthropic from '@anthropic-ai/sdk';
import type { NetworkAnalysis, TargetCompany, AIInsight } from '@/lib/types';

const client = new Anthropic({ apiKey: process.env.CLAUDE_API_KEY });

function buildInsightPrompt(analysis: NetworkAnalysis, targets: TargetCompany[]): string {
  const topCompanies = Object.entries(analysis.companyDistribution)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([name, count]) => `${name}: ${count}`);

  const topIndustries = Object.entries(analysis.industryDistribution)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([ind, count]) => `${ind}: ${count}`);

  const targetSummaries = analysis.targetCompanyAnalysis.map(tca => ({
    company: tca.targetCompany.name,
    role: tca.targetCompany.role,
    coverageScore: tca.coverageScore,
    directConnections: tca.directConnections.length,
    hasDecisionMakers: tca.hasDecisionMakers,
    seniorityGap: tca.seniorityGap,
    gaps: tca.gaps,
    topContacts: tca.topRelevantConnections.slice(0, 5).map(s => ({
      name: s.connection.fullName,
      title: s.connection.position,
      company: s.connection.company,
      score: s.score,
      reasons: s.reasons,
    })),
  }));

  const gapSummaries = analysis.gaps.map(g => ({
    type: g.type,
    severity: g.severity,
    title: g.title,
    metric: g.metric,
  }));

  const networkStats = {
    total: analysis.totalConnections,
    analyzed: analysis.analyzedConnections,
    quality: analysis.overallNetworkQuality,
    avgAgeMonths: Math.round(analysis.averageConnectionAge / 30),
    lowConfidenceCount: analysis.lowConfidenceCount,
    seniorityDistribution: analysis.seniorityDistribution,
    topCompanies,
    topIndustries,
    stageDistribution: analysis.stageDistribution,
    departmentDistribution: analysis.departmentDistribution,
  };

  return `You are a strategic career advisor performing a deep LinkedIn network gap analysis.

IMPORTANT RULES:
- Every statement must cite a specific number from the data. Never give generic advice.
- Be direct, specific, and honest about limitations.
- Flag low-confidence data points where relevant (${analysis.lowConfidenceCount} connections have low-confidence seniority classifications).
- Do not repeat the same recommendation across multiple sections.

NETWORK DATA:
${JSON.stringify(networkStats, null, 2)}

TARGET COMPANIES & ROLES:
${JSON.stringify(targets, null, 2)}

GAPS FOUND:
${JSON.stringify(gapSummaries, null, 2)}

PER-TARGET ANALYSIS:
${JSON.stringify(targetSummaries, null, 2)}

Generate a JSON response (no markdown, no explanation outside JSON):
{
  "summary": "2-3 sentence executive summary with specific numbers (connections count, coverage scores, top gap)",
  "topPriorities": [
    "Priority 1: specific action with specific number/target",
    "Priority 2: ...",
    "Priority 3: ..."
  ],
  "gapAnalysis": "3-4 sentence paragraph analysing the most critical gap pattern — must cite exact numbers",
  "actionPlan": [
    "Step 1: specific, numbered action",
    "Step 2: ...",
    "Step 3: ...",
    "Step 4: ...",
    "Step 5: ..."
  ],
  "targetCompanyInsights": [
    {
      "company": "exact company name from targets",
      "role": "exact role from targets",
      "insight": "2-3 sentences specific to this company — reference coverage score, direct connection count, and top contacts if any",
      "topContacts": [
        "Full Name — Title at Company (reason they are relevant)",
        "..."
      ],
      "missingConnections": "1 sentence: what type of person is missing and why it matters for THIS specific role",
      "urgency": "immediate | soon | build-over-time"
    }
  ],
  "confidenceNotes": [
    "Note about any data quality caveat — only include if material (e.g., '${analysis.lowConfidenceCount} connections have ambiguous titles and were classified with <60% confidence')"
  ]
}`;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json() as {
      analysis: NetworkAnalysis;
      targetCompanies: TargetCompany[];
    };

    if (!body.analysis || !body.targetCompanies) {
      return NextResponse.json({ error: 'analysis and targetCompanies are required.' }, { status: 400 });
    }

    const fallbackInsight = (): AIInsight => {
      const { analysis, targetCompanies } = body;
      const topGaps = analysis.gaps.slice(0, 3);
      return {
        summary: `Your ${analysis.analyzedConnections}-connection network was analysed against ${targetCompanies.length} target role${targetCompanies.length !== 1 ? 's' : ''}. Network quality score: ${analysis.overallNetworkQuality}/100. ${analysis.gaps.length} gap${analysis.gaps.length !== 1 ? 's' : ''} identified — see the Gaps tab for details.`,
        topPriorities: topGaps.map(g => g.recommendation),
        gapAnalysis: analysis.gaps.map(g => g.description).join(' '),
        actionPlan: analysis.gaps.slice(0, 5).map(g => g.recommendation),
        targetCompanyInsights: targetCompanies.map(t => {
          const tca = analysis.targetCompanyAnalysis.find(x => x.targetCompany.name === t.name);
          const topContact = tca?.topRelevantConnections[0];
          return {
            company: t.name,
            role: t.role,
            insight: tca
              ? `Coverage score: ${tca.coverageScore}/100. ${tca.directConnections.length} direct connection${tca.directConnections.length !== 1 ? 's' : ''} at ${t.name}. ${tca.gaps.join(' ')}`
              : `No analysis available for ${t.name}.`,
            topContacts: topContact
              ? [`${topContact.connection.fullName} — ${topContact.connection.position} at ${topContact.connection.company} (score: ${topContact.score})`]
              : [],
            missingConnections: tca?.hasDecisionMakers ? 'Decision-maker coverage is present.' : `No Director+ contacts found relevant to ${t.name}.`,
            urgency: (tca?.coverageScore ?? 0) < 30 ? 'immediate' as const : 'soon' as const,
          };
        }),
        confidenceNotes: [
          ...(analysis.lowConfidenceCount > 0
            ? [`${analysis.lowConfidenceCount} connections have ambiguous seniority classifications (< 60% confidence) — treat their seniority levels as approximate.`]
            : []),
          'AI narrative insights unavailable — add Anthropic API credits to enable them. Gap detection and scoring above are fully rule-based and remain accurate.',
        ],
      };
    };

    let insight: AIInsight;

    try {
      const prompt = buildInsightPrompt(body.analysis, body.targetCompanies);
      const msg = await client.messages.create({
        model: 'claude-sonnet-4-6',
        max_tokens: 4000,
        messages: [{ role: 'user', content: prompt }],
      });
      const text = msg.content[0].type === 'text' ? msg.content[0].text : '';
      const m = text.match(/\{[\s\S]*\}/);
      if (!m) throw new Error('no JSON object in response');
      insight = JSON.parse(m[0]) as AIInsight;
    } catch (aiErr) {
      // Graceful fallback: rule-based summary when Claude API is unavailable
      console.warn('[insights] Claude unavailable, using rule-based fallback:', (aiErr as Error).message);
      insight = fallbackInsight();
    }

    return NextResponse.json(insight);
  } catch (err) {
    console.error('[insights]', err);
    return NextResponse.json({ error: 'Insight generation failed.' }, { status: 500 });
  }
}
