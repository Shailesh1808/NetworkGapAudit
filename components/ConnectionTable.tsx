'use client';

import { useState, useMemo } from 'react';
import type { RelevanceScore, SeniorityLevel } from '@/lib/types';

interface Props {
  scores: RelevanceScore[];
  targetName: string;
}

const SENIORITY_DOT: Record<SeniorityLevel, string> = {
  'c-suite': 'bg-purple-400',
  'founder': 'bg-purple-400',
  'vp': 'bg-blue-400',
  'director': 'bg-blue-500',
  'manager': 'bg-sky-400',
  'lead': 'bg-teal-400',
  'senior': 'bg-green-400',
  'mid': 'bg-zinc-400',
  'entry': 'bg-zinc-500',
  'student': 'bg-zinc-600',
  'unknown': 'bg-zinc-700',
};

const MATCH_COLOR: Record<string, string> = {
  direct: 'text-green-400',
  industry: 'text-blue-400',
  adjacent: 'text-amber-400',
  none: 'text-zinc-600',
};

type SortKey = 'score' | 'seniority' | 'company' | 'recency';

const SENIORITY_RANK: Record<SeniorityLevel, number> = {
  'c-suite': 9, 'founder': 8, 'vp': 7, 'director': 6, 'manager': 5,
  'lead': 4, 'senior': 3, 'mid': 2, 'entry': 1, 'student': 0, 'unknown': 0,
};

export default function ConnectionTable({ scores, targetName }: Props) {
  const [sortKey, setSortKey] = useState<SortKey>('score');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const sorted = useMemo(() => {
    return [...scores].sort((a, b) => {
      let diff = 0;
      if (sortKey === 'score') diff = a.score - b.score;
      else if (sortKey === 'seniority') {
        diff = SENIORITY_RANK[a.connection.seniorityLevel] - SENIORITY_RANK[b.connection.seniorityLevel];
      } else if (sortKey === 'company') {
        diff = a.connection.company.localeCompare(b.connection.company);
      } else if (sortKey === 'recency') {
        const aD = a.connection.connectedOn?.getTime() ?? 0;
        const bD = b.connection.connectedOn?.getTime() ?? 0;
        diff = aD - bD;
      }
      return sortDir === 'desc' ? -diff : diff;
    });
  }, [scores, sortKey, sortDir]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) setSortDir(d => d === 'desc' ? 'asc' : 'desc');
    else { setSortKey(key); setSortDir('desc'); }
  }

  function SortBtn({ k, label }: { k: SortKey; label: string }) {
    return (
      <button
        onClick={() => toggleSort(k)}
        className={`text-xs font-medium uppercase tracking-wide transition-colors ${
          sortKey === k ? 'text-zinc-300' : 'text-zinc-600 hover:text-zinc-400'
        }`}
      >
        {label}{sortKey === k ? (sortDir === 'desc' ? ' ↓' : ' ↑') : ''}
      </button>
    );
  }

  if (scores.length === 0) {
    return (
      <p className="text-zinc-600 text-sm text-center py-6">
        No relevant connections found for {targetName}.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-[#1f1f1f]">
            <th className="text-left pb-2 pr-4"><SortBtn k="score" label="Score" /></th>
            <th className="text-left pb-2 pr-4 text-zinc-600 text-xs uppercase tracking-wide font-medium">Name</th>
            <th className="text-left pb-2 pr-4 text-zinc-600 text-xs uppercase tracking-wide font-medium">Title</th>
            <th className="text-left pb-2 pr-4"><SortBtn k="company" label="Company" /></th>
            <th className="text-left pb-2 pr-4"><SortBtn k="seniority" label="Level" /></th>
            <th className="text-left pb-2 pr-4 text-zinc-600 text-xs uppercase tracking-wide font-medium">Match</th>
            <th className="text-left pb-2"><SortBtn k="recency" label="Connected" /></th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((s, i) => {
            const c = s.connection;
            const lowConf = c.seniorityConfidence < 0.6;
            return (
              <tr key={c.id} className={`border-b border-[#1a1a1a] ${i % 2 === 1 ? 'bg-[#0d0d0d]' : ''}`}>
                {/* Score */}
                <td className="py-2.5 pr-4">
                  <span className={`text-sm font-bold tabular ${s.score >= 70 ? 'text-green-400' : s.score >= 40 ? 'text-amber-400' : 'text-zinc-500'}`}>
                    {s.score}
                  </span>
                </td>

                {/* Name */}
                <td className="py-2.5 pr-4 text-white font-medium whitespace-nowrap">
                  {c.fullName}
                </td>

                {/* Title */}
                <td className="py-2.5 pr-4 text-zinc-400 max-w-[180px] truncate text-xs">
                  {c.position || '—'}
                </td>

                {/* Company */}
                <td className="py-2.5 pr-4 text-zinc-400 whitespace-nowrap text-xs">
                  {c.company || '—'}
                </td>

                {/* Seniority */}
                <td className="py-2.5 pr-4">
                  <span className="flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${SENIORITY_DOT[c.seniorityLevel]}`} />
                    <span className="text-xs text-zinc-400">{c.seniorityLevel}</span>
                    {lowConf && (
                      <span
                        title={`Low confidence: ${Math.round(c.seniorityConfidence * 100)}%`}
                        className="w-1.5 h-1.5 rounded-full bg-yellow-500/60 shrink-0"
                      />
                    )}
                  </span>
                </td>

                {/* Match type */}
                <td className="py-2.5 pr-4">
                  <span className={`text-xs font-medium ${MATCH_COLOR[s.matchType]}`}>
                    {s.matchType}
                  </span>
                </td>

                {/* Connected on */}
                <td className="py-2.5 text-zinc-600 text-xs whitespace-nowrap">
                  {c.connectedOn
                    ? c.connectedOn.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })
                    : '—'}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
