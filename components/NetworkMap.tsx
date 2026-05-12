'use client';

import {
  Treemap,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Cell,
  ResponsiveContainer,
  PieChart,
  Pie,
  Legend,
} from 'recharts';
import type { NetworkAnalysis } from '@/lib/types';

interface Props {
  analysis: NetworkAnalysis;
}

const INDUSTRY_COLORS = [
  '#3b82f6', '#6366f1', '#8b5cf6', '#0ea5e9', '#14b8a6',
  '#10b981', '#84cc16', '#f59e0b', '#f97316', '#ef4444',
];

const SENIORITY_COLORS: Record<string, string> = {
  'c-suite': '#a78bfa',
  'founder': '#8b5cf6',
  'vp': '#60a5fa',
  'director': '#3b82f6',
  'manager': '#38bdf8',
  'lead': '#2dd4bf',
  'senior': '#4ade80',
  'mid': '#52525b',
  'entry': '#3f3f46',
  'student': '#27272a',
  'unknown': '#18181b',
};

const TOOLTIP_STYLE = {
  contentStyle: { background: '#111111', border: '1px solid #1f1f1f', borderRadius: 8, color: '#e4e4e7' },
  labelStyle: { color: '#a1a1aa' },
  itemStyle: { color: '#a1a1aa' },
};

interface TreemapContentProps {
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  name?: string;
  value?: number;
  depth?: number;
}

function TreemapContent({ x = 0, y = 0, width = 0, height = 0, name = '', value = 0, depth = 0 }: TreemapContentProps) {
  if (depth === 0) return null;
  const showLabel = width > 50 && height > 28;
  return (
    <g>
      <rect x={x + 1} y={y + 1} width={width - 2} height={height - 2} fill="#161616" stroke="#1f1f1f" strokeWidth={1} rx={3} />
      {showLabel && (
        <>
          <text x={x + 7} y={y + 16} fill="#71717a" fontSize={10} fontWeight={500}>
            {name.length > 20 ? name.slice(0, 18) + '…' : name}
          </text>
          <text x={x + 7} y={y + 28} fill="#52525b" fontSize={9}>
            {value}
          </text>
        </>
      )}
    </g>
  );
}

export default function NetworkMap({ analysis }: Props) {
  const seniorityData = Object.entries(analysis.seniorityDistribution)
    .filter(([, v]) => v > 0)
    .sort((a, b) => {
      const order = ['c-suite', 'founder', 'vp', 'director', 'manager', 'lead', 'senior', 'mid', 'entry', 'student', 'unknown'];
      return order.indexOf(a[0]) - order.indexOf(b[0]);
    })
    .map(([name, value]) => ({ name, value }));

  const industryData = Object.entries(analysis.industryDistribution)
    .filter(([k]) => k !== 'Unknown')
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([name, value]) => ({ name, value }));

  const companyData = Object.entries(analysis.companyDistribution)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 30)
    .map(([name, value]) => ({ name, value }));

  return (
    <div className="space-y-4">
      {/* Seniority distribution */}
      <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl p-5">
        <p className="label mb-4">Seniority Distribution</p>
        <ResponsiveContainer width="100%" height={200}>
          <BarChart data={seniorityData} margin={{ top: 0, right: 0, bottom: 0, left: -20 }}>
            <XAxis dataKey="name" tick={{ fill: '#52525b', fontSize: 10 }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fill: '#52525b', fontSize: 10 }} axisLine={false} tickLine={false} />
            <Tooltip {...TOOLTIP_STYLE} />
            <Bar dataKey="value" radius={[3, 3, 0, 0]} maxBarSize={40}>
              {seniorityData.map((entry) => (
                <Cell key={entry.name} fill={SENIORITY_COLORS[entry.name] ?? '#27272a'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>

      {/* Industry breakdown */}
      {industryData.length > 0 && (
        <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl p-5">
          <p className="label mb-4">Industry Breakdown</p>
          <ResponsiveContainer width="100%" height={240}>
            <PieChart>
              <Pie
                data={industryData}
                cx="50%"
                cy="50%"
                innerRadius={55}
                outerRadius={95}
                paddingAngle={2}
                dataKey="value"
                nameKey="name"
                label={({ percent }) => percent > 0.06 ? `${Math.round(percent * 100)}%` : ''}
                labelLine={false}
              >
                {industryData.map((_, i) => (
                  <Cell key={i} fill={INDUSTRY_COLORS[i % INDUSTRY_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip
                contentStyle={TOOLTIP_STYLE.contentStyle}
                formatter={(value: number, name: string) => [`${value} connections`, name]}
                itemStyle={TOOLTIP_STYLE.itemStyle}
              />
              <Legend
                formatter={(value) => <span style={{ color: '#71717a', fontSize: 11 }}>{value}</span>}
              />
            </PieChart>
          </ResponsiveContainer>
        </div>
      )}

      {/* Company treemap */}
      {companyData.length > 0 && (
        <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl p-5">
          <p className="label mb-1">Network by Company</p>
          <p className="text-zinc-600 text-xs mb-4">Top 30 employers in your network</p>
          <ResponsiveContainer width="100%" height={260}>
            <Treemap
              data={companyData}
              dataKey="value"
              content={<TreemapContent />}
              isAnimationActive={false}
            />
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
