'use client';

import { useState } from 'react';
import type { RelevanceScore, TargetCompany, SeniorityLevel } from '@/lib/types';

interface Props {
  scores: RelevanceScore[];
  target: TargetCompany;
  directCount: number;
}

const DECISION_MAKER: SeniorityLevel[] = ['director', 'vp', 'c-suite', 'founder'];
const SENIOR_PLUS: SeniorityLevel[] = ['senior', 'lead', 'manager', 'director', 'vp', 'c-suite', 'founder'];

function bridgeReason(score: RelevanceScore): string {
  const { connection: c, matchType } = score;

  if (matchType === 'direct') return `Works at ${score.targetCompany.name} — direct contact`;

  const parts: string[] = [];

  if (DECISION_MAKER.includes(c.seniorityLevel)) {
    parts.push(`${c.seniorityLevel}-level — broad executive network spanning multiple companies`);
  } else if (SENIOR_PLUS.includes(c.seniorityLevel)) {
    parts.push(`Senior ${c.seniorityLevel} — typically connected across the industry`);
  }

  if (matchType === 'industry' && c.enrichedCompany?.industry) {
    parts.push(`works in ${c.enrichedCompany.industry} — same industry as ${score.targetCompany.name}`);
  } else if (matchType === 'adjacent' && c.enrichedCompany?.industry) {
    parts.push(`adjacent industry (${c.enrichedCompany.industry})`);
  }

  if (c.connectedOn) {
    const days = (Date.now() - new Date(c.connectedOn).getTime()) / (24 * 3600 * 1000);
    if (days < 365) parts.push('recent connection — more likely to respond');
  }

  return parts.join(' · ') || 'In your network — worth asking about mutual connections';
}

function buildOutreachMessage(score: RelevanceScore): string {
  const c = score.connection;
  const t = score.targetCompany;
  const first = c.firstName || c.fullName.split(' ')[0] || 'there';
  const industryCtx = c.enrichedCompany?.industry
    ? `your experience in ${c.enrichedCompany.industry}`
    : 'your industry background';

  if (score.matchType === 'direct') {
    return `Hi ${first}, I noticed you're at ${t.name} — I'm actively interviewing for a ${t.role} role there and would love any candid perspective on the team and culture. Would you be open to a 15-minute chat this week? Happy to keep it informal.`;
  }

  if (DECISION_MAKER.includes(c.seniorityLevel)) {
    return `Hi ${first}, I'm pursuing a ${t.role} role at ${t.name} and your name came to mind given ${industryCtx}. Would you happen to have any connections on their ${score.targetCompany.inferredDepartment ?? 'team'} who might be open to a brief conversation? Happy to make it easy — even a quick intro email would help.`;
  }

  return `Hi ${first}, hope things are going well! I'm exploring a ${t.role} opportunity at ${t.name} and thought you might know someone on their team given ${industryCtx}. Would you be open to a quick 15-min chat or potentially connecting me with someone there?`;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch { /* clipboard not available */ }
  }

  return (
    <button
      onClick={copy}
      className={`flex items-center gap-1.5 text-xs transition-colors ${
        copied ? 'text-green-400' : 'text-zinc-500 hover:text-zinc-300'
      }`}
    >
      {copied ? (
        <>
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
          </svg>
          Copied
        </>
      ) : (
        <>
          <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
              d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
          </svg>
          Copy
        </>
      )}
    </button>
  );
}

const SENIORITY_DOT: Partial<Record<SeniorityLevel, string>> = {
  'c-suite': 'bg-purple-400',
  'founder': 'bg-purple-400',
  'vp': 'bg-blue-400',
  'director': 'bg-blue-500',
  'manager': 'bg-sky-400',
  'lead': 'bg-teal-400',
  'senior': 'bg-green-400',
};

const MATCH_LABEL: Record<string, { dot: string; text: string }> = {
  direct: { dot: 'bg-green-400', text: 'Direct match' },
  industry: { dot: 'bg-blue-400', text: 'Same industry' },
  adjacent: { dot: 'bg-amber-400', text: 'Adjacent industry' },
  none: { dot: 'bg-zinc-600', text: 'General' },
};

export default function WarmPathCard({ scores, target, directCount }: Props) {
  const [expandedIdx, setExpandedIdx] = useState<number | null>(null);

  const prioritised = [...scores]
    .sort((a, b) => {
      const dmA = DECISION_MAKER.includes(a.connection.seniorityLevel) ? 1 : 0;
      const dmB = DECISION_MAKER.includes(b.connection.seniorityLevel) ? 1 : 0;
      if (dmA !== dmB) return dmB - dmA;
      return b.score - a.score;
    })
    .slice(0, 8);

  if (prioritised.length === 0) {
    return (
      <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl p-5">
        <p className="text-zinc-600 text-sm text-center">No relevant bridge contacts found for {target.name}.</p>
      </div>
    );
  }

  return (
    <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#1f1f1f]">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="text-white font-medium text-sm">Warm Intro Pathways</p>
            <p className="text-zinc-500 text-xs mt-0.5">
              {directCount === 0
                ? `No direct connections at ${target.name} — ${prioritised.length} bridge contact${prioritised.length !== 1 ? 's' : ''} ranked below`
                : `${directCount} direct connection${directCount !== 1 ? 's' : ''} found — plus additional bridges`}
            </p>
          </div>
          <span className="text-xs text-zinc-600 bg-[#161616] border border-[#1f1f1f] px-2 py-1 rounded shrink-0">
            {target.role}
          </span>
        </div>
      </div>

      {/* Contact list */}
      <ul className="divide-y divide-[#1a1a1a]">
        {prioritised.map((score, i) => {
          const c = score.connection;
          const isExpanded = expandedIdx === i;
          const message = buildOutreachMessage(score);
          const dot = SENIORITY_DOT[c.seniorityLevel];
          const isDM = DECISION_MAKER.includes(c.seniorityLevel);
          const matchInfo = MATCH_LABEL[score.matchType];

          return (
            <li key={c.id} className="px-5 py-4">
              <div className="flex items-start gap-3">
                {/* Rank */}
                <div className="shrink-0 w-5 text-right">
                  <span className="text-zinc-700 text-xs font-mono">{i + 1}</span>
                </div>

                {/* Main content */}
                <div className="flex-1 min-w-0">
                  <div className="flex items-baseline gap-2 flex-wrap">
                    <span className="text-white font-medium text-sm">{c.fullName}</span>
                    {isDM && (
                      <span className="text-xs text-zinc-500">decision-maker</span>
                    )}
                    {dot && (
                      <span className="flex items-center gap-1 text-xs text-zinc-500">
                        <span className={`w-1.5 h-1.5 rounded-full ${dot}`} />
                        {c.seniorityLevel}
                      </span>
                    )}
                    <span className="text-xs font-bold text-zinc-600 tabular ml-auto">{score.score}</span>
                  </div>

                  <p className="text-zinc-500 text-xs mt-0.5 truncate">
                    {c.position || '—'} · {c.company || '—'}
                  </p>

                  {/* Why useful */}
                  <div className="flex items-start gap-1.5 mt-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 mt-1 ${matchInfo.dot}`} />
                    <p className="text-zinc-600 text-xs leading-relaxed">{bridgeReason(score)}</p>
                  </div>

                  {/* Actions */}
                  <div className="mt-2.5 flex items-center gap-3 flex-wrap">
                    <button
                      onClick={() => setExpandedIdx(isExpanded ? null : i)}
                      className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors flex items-center gap-1"
                    >
                      <svg
                        className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-90' : ''}`}
                        fill="none" viewBox="0 0 24 24" stroke="currentColor"
                      >
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                      </svg>
                      {isExpanded ? 'Hide' : 'Outreach message'}
                    </button>
                    {isExpanded && <CopyButton text={message} />}
                  </div>

                  {isExpanded && (
                    <div className="mt-2 bg-[#161616] border border-[#1f1f1f] rounded-lg p-3">
                      <p className="text-zinc-400 text-xs leading-relaxed whitespace-pre-wrap">{message}</p>
                    </div>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>

      {/* Footer legend */}
      <div className="px-5 py-3 border-t border-[#1f1f1f] bg-[#0d0d0d] flex flex-wrap gap-4">
        {Object.entries(MATCH_LABEL).filter(([k]) => k !== 'none').map(([, v]) => (
          <span key={v.text} className="flex items-center gap-1.5 text-xs text-zinc-600">
            <span className={`w-1.5 h-1.5 rounded-full ${v.dot}`} />
            {v.text}
          </span>
        ))}
      </div>
    </div>
  );
}
