'use client';

import type { NetworkGap } from '@/lib/types';

interface Props {
  gap: NetworkGap;
}

const SEVERITY_DOT: Record<string, string> = {
  critical: 'bg-red-500',
  high: 'bg-orange-500',
  medium: 'bg-yellow-500',
  low: 'bg-blue-400',
};

const SEVERITY_BAR: Record<string, string> = {
  critical: 'bg-red-500',
  high: 'bg-orange-500',
  medium: 'bg-yellow-500',
  low: 'bg-blue-400',
};

const GAP_TYPE_LABEL: Record<string, string> = {
  seniority_gap: 'Seniority Gap',
  company_coverage_gap: 'Coverage Gap',
  industry_mismatch: 'Industry Mismatch',
  stage_mismatch: 'Stage Mismatch',
  department_gap: 'Department Gap',
  recency_gap: 'Stale Network',
  thin_network: 'Thin Network',
};

export default function GapCard({ gap }: Props) {
  return (
    <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl overflow-hidden">
      {/* Severity top bar */}
      <div className={`h-px w-full ${SEVERITY_BAR[gap.severity]}`} />

      <div className="p-5">
        {/* Header */}
        <div className="flex flex-wrap items-center gap-3 mb-3">
          <span className="flex items-center gap-1.5 text-xs text-zinc-500">
            <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${SEVERITY_DOT[gap.severity]}`} />
            {gap.severity}
          </span>
          <span className="text-zinc-700 text-xs">·</span>
          <span className="text-xs text-zinc-600 font-medium uppercase tracking-wide">
            {GAP_TYPE_LABEL[gap.type] ?? gap.type}
          </span>
          {gap.affectedTargetCompanies.length > 0 && (
            <>
              <span className="text-zinc-700 text-xs">·</span>
              <span className="text-xs text-zinc-600 truncate max-w-xs">
                {gap.affectedTargetCompanies.join(', ')}
              </span>
            </>
          )}
        </div>

        <h3 className="text-white font-semibold text-base mb-1">{gap.title}</h3>

        <p className="text-xs font-mono text-zinc-500 mb-3">{gap.metric}</p>

        <p className="text-zinc-400 text-sm leading-relaxed mb-4">{gap.description}</p>

        {/* Recommendation */}
        <div className="border-l-2 border-[#2a2a2a] pl-3 py-0.5">
          <p className="text-xs text-zinc-500 uppercase tracking-wide font-medium mb-1">Recommendation</p>
          <p className="text-zinc-300 text-sm leading-relaxed">{gap.recommendation}</p>
        </div>
      </div>
    </div>
  );
}
