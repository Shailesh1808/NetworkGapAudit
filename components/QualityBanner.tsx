'use client';

import type { NetworkAnalysis } from '@/lib/types';

interface Props {
  analysis: NetworkAnalysis;
}

function QualityRing({ score }: { score: number }) {
  const radius = 28;
  const circ = 2 * Math.PI * radius;
  const fill = (score / 100) * circ;
  const color = score >= 70 ? '#22c55e' : score >= 45 ? '#f59e0b' : '#ef4444';

  return (
    <svg width="72" height="72" className="-rotate-90">
      <circle cx="36" cy="36" r={radius} fill="none" stroke="#1f1f1f" strokeWidth="6" />
      <circle
        cx="36" cy="36" r={radius} fill="none"
        stroke={color} strokeWidth="6"
        strokeDasharray={`${fill} ${circ}`}
        strokeLinecap="round"
      />
      <text
        x="36" y="36"
        textAnchor="middle" dominantBaseline="central"
        fill="white" fontSize="13" fontWeight="700"
        style={{ transform: 'rotate(90deg)', transformOrigin: '36px 36px' }}
      >
        {score}
      </text>
    </svg>
  );
}

function Stat({ label, value, sub }: { label: string; value: string | number; sub?: string }) {
  return (
    <div className="flex flex-col gap-0.5">
      <span className="text-xl font-bold text-white tabular">{value}</span>
      <span className="text-xs text-zinc-500">{label}</span>
      {sub && <span className="text-xs text-zinc-600">{sub}</span>}
    </div>
  );
}

export default function QualityBanner({ analysis }: Props) {
  const skipList = Object.entries(analysis.skipReasons)
    .map(([k, v]) => `${v} ${k}`)
    .join(', ');

  const avgMonths = Math.round(analysis.averageConnectionAge / 30);
  const qualityLabel =
    analysis.overallNetworkQuality >= 70 ? 'Strong' :
    analysis.overallNetworkQuality >= 45 ? 'Moderate' : 'Weak';

  return (
    <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl p-5">
      <div className="flex flex-wrap items-center gap-6">
        <div className="flex items-center gap-4">
          <QualityRing score={analysis.overallNetworkQuality} />
          <div>
            <p className="label mb-0.5">Network Quality</p>
            <p className="text-white font-semibold">{qualityLabel}</p>
          </div>
        </div>

        <div className="h-10 w-px bg-[#1f1f1f] hidden sm:block" />

        <div className="flex flex-wrap gap-8">
          <Stat label="Total connections" value={analysis.totalConnections} />
          <Stat label="Analysed" value={analysis.analyzedConnections} />
          <Stat
            label="Skipped"
            value={analysis.skippedConnections}
            sub={skipList || undefined}
          />
          <Stat label="Avg connection age" value={`${avgMonths}mo`} />
          <Stat
            label="Low-confidence"
            value={analysis.lowConfidenceCount}
            sub="flagged in table"
          />
        </div>
      </div>

      {analysis.lowConfidenceCount > 0 && (
        <div className="mt-4 pt-4 border-t border-[#1f1f1f] flex items-start gap-2">
          <span className="w-1.5 h-1.5 rounded-full bg-yellow-500 mt-1 shrink-0" />
          <p className="text-xs text-zinc-500">
            {analysis.lowConfidenceCount} connection{analysis.lowConfidenceCount !== 1 ? 's' : ''} have seniority classifications below 60% confidence — flagged in the scored contact table.
          </p>
        </div>
      )}
    </div>
  );
}
