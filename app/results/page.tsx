'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import type { SessionData, TargetCompanyAnalysis, ClassifiedConnection, RelevanceScore } from '@/lib/types';
import { extractCountry } from '@/lib/location';
import QualityBanner from '@/components/QualityBanner';
import GapCard from '@/components/GapCard';
import NetworkMap from '@/components/NetworkMap';
import ConnectionTable from '@/components/ConnectionTable';
import WarmPathCard from '@/components/WarmPathCard';
import IntroRequestCard from '@/components/IntroRequestCard';

// ── Country filter helpers ─────────────────────────────────────────────────

function matchesCountry(c: ClassifiedConnection, country: string): boolean {
  const cc = extractCountry(c.location);
  return cc?.toLowerCase() === country.toLowerCase();
}

function filterConnections(
  connections: ClassifiedConnection[],
  country: string | null
): ClassifiedConnection[] {
  if (!country) return connections;
  return connections.filter(c => matchesCountry(c, country));
}

function filterScores(
  scores: RelevanceScore[],
  country: string | null
): RelevanceScore[] {
  if (!country) return scores;
  return scores.filter(s => matchesCountry(s.connection, country));
}

// ── UI sub-components ──────────────────────────────────────────────────────

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-4">
      <h2 className="text-sm font-semibold text-white">{title}</h2>
      {children}
    </section>
  );
}

function CoverageBar({ score }: { score: number }) {
  const color = score >= 70 ? 'bg-green-500' : score >= 40 ? 'bg-amber-500' : 'bg-red-500';
  return (
    <div className="w-28 space-y-1 shrink-0">
      <div className="flex justify-between text-xs text-zinc-600">
        <span>Coverage</span>
        <span className="tabular">{score}</span>
      </div>
      <div className="h-px bg-[#1f1f1f] rounded-full overflow-hidden">
        <div className={`h-full ${color} rounded-full transition-all duration-700`} style={{ width: `${score}%` }} />
      </div>
    </div>
  );
}

function StatusDot({ ok, label }: { ok: boolean; label: string }) {
  return (
    <div className="flex flex-col items-center gap-1.5">
      <span className={`w-2 h-2 rounded-full ${ok ? 'bg-green-500' : 'bg-red-500'}`} />
      <span className="text-xs text-zinc-600 text-center leading-tight">{label}</span>
    </div>
  );
}

function UrgencyDot({ urgency }: { urgency: string }) {
  const cfg =
    urgency === 'immediate' ? 'bg-red-500' :
    urgency === 'soon' ? 'bg-amber-500' : 'bg-zinc-600';
  return (
    <span className="flex items-center gap-1.5 text-xs text-zinc-500">
      <span className={`w-1.5 h-1.5 rounded-full ${cfg}`} />
      {urgency}
    </span>
  );
}

// ── Country filter chip bar ────────────────────────────────────────────────

interface CountryFilterProps {
  countries: { name: string; count: number }[];
  selected: string | null;
  onSelect: (c: string | null) => void;
  hasLocationData: boolean;
}

function CountryFilter({ countries, selected, onSelect, hasLocationData }: CountryFilterProps) {
  if (!hasLocationData) return null;
  if (countries.length < 2) return null;

  return (
    <div className="flex items-center gap-2 flex-wrap">
      <span className="label shrink-0">Location</span>
      <div className="flex flex-wrap gap-1.5">
        <button
          onClick={() => onSelect(null)}
          className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
            selected === null
              ? 'border-blue-500 text-blue-400 bg-blue-500/10'
              : 'border-[#2a2a2a] text-zinc-500 hover:text-zinc-300 hover:border-[#3a3a3a]'
          }`}
        >
          All
        </button>
        {countries.map(({ name, count }) => (
          <button
            key={name}
            onClick={() => onSelect(selected === name ? null : name)}
            className={`text-xs px-2.5 py-1 rounded-full border transition-colors ${
              selected === name
                ? 'border-blue-500 text-blue-400 bg-blue-500/10'
                : 'border-[#2a2a2a] text-zinc-500 hover:text-zinc-300 hover:border-[#3a3a3a]'
            }`}
          >
            {name}
            <span className="ml-1 text-zinc-700 tabular">{count}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

// ── TargetCard ─────────────────────────────────────────────────────────────

interface TargetCardProps {
  tca: TargetCompanyAnalysis;
  countryFilter: string | null;
}

function TargetCard({ tca, countryFilter }: TargetCardProps) {
  const { targetCompany: t, coverageScore, hasDecisionMakers, seniorityGap, gaps } = tca;

  const directConnections = filterConnections(tca.directConnections, countryFilter);
  const topRelevantConnections = filterScores(tca.topRelevantConnections, countryFilter);

  const filteredHasDMs = topRelevantConnections.slice(0, 8).some(
    s => ['director', 'vp', 'c-suite', 'founder'].includes(s.connection.seniorityLevel)
  );
  const filteredHasSenior = topRelevantConnections.some(
    s => ['senior', 'lead', 'manager', 'director', 'vp', 'c-suite', 'founder'].includes(s.connection.seniorityLevel)
  );

  const showFilteredNotice = countryFilter && (
    directConnections.length !== tca.directConnections.length ||
    topRelevantConnections.length !== tca.topRelevantConnections.length
  );

  return (
    <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl overflow-hidden">
      {/* Company header */}
      <div className="px-5 py-4 border-b border-[#1f1f1f]">
        <div className="flex items-start justify-between gap-4 flex-wrap">
          <div>
            <h3 className="text-white font-semibold">{t.name}</h3>
            <p className="text-zinc-500 text-sm mt-0.5">{t.role}</p>
            <div className="flex items-center gap-2 mt-1 flex-wrap">
              {t.inferredDepartment && (
                <span className="text-zinc-700 text-xs">{t.inferredDepartment}</span>
              )}
              {t.country && (
                <span className="flex items-center gap-1 text-xs text-zinc-600">
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  {t.country}
                </span>
              )}
            </div>
          </div>
          <CoverageBar score={coverageScore} />
        </div>
      </div>

      {/* Stats row */}
      <div className="px-5 py-4 flex items-center gap-8 border-b border-[#1f1f1f]">
        <div className="flex flex-col gap-0.5">
          <span className="text-xl font-bold text-white tabular">
            {directConnections.length}
            {showFilteredNotice && (
              <span className="text-sm font-normal text-zinc-600 ml-1">
                / {tca.directConnections.length}
              </span>
            )}
          </span>
          <span className="text-xs text-zinc-600">Direct connections{countryFilter ? ` in ${countryFilter}` : ''}</span>
        </div>
        <div className="h-8 w-px bg-[#1f1f1f]" />
        <div className="flex gap-6">
          <StatusDot ok={countryFilter ? filteredHasDMs : hasDecisionMakers} label="Decision makers" />
          <StatusDot ok={countryFilter ? filteredHasSenior : !seniorityGap} label="Seniority coverage" />
        </div>
      </div>

      {/* Gap bullets */}
      {gaps.length > 0 && !countryFilter && (
        <div className="px-5 py-3 border-b border-[#1f1f1f]">
          <ul className="space-y-1">
            {gaps.map((g, i) => (
              <li key={i} className="flex items-start gap-2 text-xs text-zinc-500">
                <span className="text-zinc-700 mt-0.5 shrink-0">–</span>
                {g}
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Filtered notice */}
      {showFilteredNotice && (
        <div className="px-5 py-2 bg-[#0d0d0d] border-b border-[#1f1f1f]">
          <p className="text-xs text-zinc-600">
            Showing contacts in <span className="text-zinc-400">{countryFilter}</span> only.{' '}
            {topRelevantConnections.length === 0 && 'No relevant contacts found in this country for this target.'}
          </p>
        </div>
      )}

      {/* Cards */}
      <div className="p-5 space-y-4">
        {directConnections.length > 0 && (
          <IntroRequestCard directConnections={directConnections} target={t} />
        )}

        {topRelevantConnections.length > 0 && (
          <WarmPathCard
            scores={topRelevantConnections}
            target={t}
            directCount={directConnections.length}
          />
        )}

        {topRelevantConnections.length > 0 && (
          <details className="group">
            <summary className="cursor-pointer text-xs text-zinc-600 hover:text-zinc-400 list-none flex items-center gap-1 select-none">
              <svg className="w-3 h-3 group-open:rotate-90 transition-transform" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
              Full scored table ({topRelevantConnections.length} contacts)
            </summary>
            <div className="mt-3">
              <ConnectionTable scores={topRelevantConnections.slice(0, 15)} targetName={t.name} />
            </div>
          </details>
        )}

        {topRelevantConnections.length === 0 && countryFilter && (
          <p className="text-zinc-600 text-sm text-center py-4">
            No scored contacts found in {countryFilter} for this target.
          </p>
        )}
      </div>
    </div>
  );
}

// ── Main page ──────────────────────────────────────────────────────────────

export default function ResultsPage() {
  const router = useRouter();
  const [data, setData] = useState<SessionData | null>(null);
  const [activeTab, setActiveTab] = useState<'gaps' | 'network' | 'targets' | 'insights'>('targets');
  const [countryFilter, setCountryFilter] = useState<string | null>(null);

  useEffect(() => {
    const raw = sessionStorage.getItem('nga_session');
    if (!raw) { router.replace('/'); return; }
    try {
      const parsed = JSON.parse(raw) as SessionData;
      parsed.classifiedConnections = parsed.classifiedConnections.map(c => ({
        ...c,
        connectedOn: c.connectedOn ? new Date(c.connectedOn) : null,
      }));
      parsed.networkAnalysis.targetCompanyAnalysis = parsed.networkAnalysis.targetCompanyAnalysis.map(tca => ({
        ...tca,
        directConnections: tca.directConnections.map(c => ({
          ...c,
          connectedOn: c.connectedOn ? new Date(c.connectedOn) : null,
        })),
        industryConnections: tca.industryConnections.map(c => ({
          ...c,
          connectedOn: c.connectedOn ? new Date(c.connectedOn) : null,
        })),
        topRelevantConnections: tca.topRelevantConnections.map(s => ({
          ...s,
          connection: {
            ...s.connection,
            connectedOn: s.connection.connectedOn ? new Date(s.connection.connectedOn) : null,
          },
        })),
      }));
      setData(parsed);
    } catch {
      router.replace('/');
    }
  }, [router]);

  // Build sorted country list from all connections that have location data
  const { countries, hasLocationData } = useMemo(() => {
    if (!data) return { countries: [], hasLocationData: false };
    const counts: Record<string, number> = {};
    for (const c of data.classifiedConnections) {
      const country = extractCountry(c.location);
      if (country) counts[country] = (counts[country] ?? 0) + 1;
    }
    const sorted = Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 12)
      .map(([name, count]) => ({ name, count }));
    return { countries: sorted, hasLocationData: sorted.length > 0 };
  }, [data]);

  if (!data) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-3">
          <div className="w-5 h-5 border border-[#2a2a2a] border-t-zinc-400 rounded-full animate-spin" />
          <p className="text-zinc-600 text-sm">Loading…</p>
        </div>
      </div>
    );
  }

  const { networkAnalysis: analysis, aiInsight: insight, targetCompanies, parseResult } = data;
  const tabs = [
    { id: 'targets', label: `Targets (${targetCompanies.length})` },
    { id: 'gaps', label: `Gaps (${analysis.gaps.length})` },
    { id: 'network', label: 'Network Map' },
    { id: 'insights', label: 'AI Insights' },
  ] as const;

  return (
    <main className="min-h-screen px-4 py-10 max-w-4xl mx-auto space-y-8">
      {/* Top bar */}
      <div className="flex items-center justify-between flex-wrap gap-4">
        <div>
          <h1 className="text-xl font-bold text-white">Network Gap Report</h1>
          <p className="text-zinc-500 text-sm mt-0.5">
            <span className="tabular">{parseResult.connections.length}</span> connections
            · <span className="tabular">{targetCompanies.length}</span> target{targetCompanies.length !== 1 ? 's' : ''}
            · {new Date(data.processedAt).toLocaleDateString()}
          </p>
        </div>
        <button
          onClick={() => router.push('/')}
          className="text-sm text-zinc-500 hover:text-zinc-200 transition-colors"
        >
          ← New analysis
        </button>
      </div>

      {/* Quality banner */}
      <QualityBanner analysis={analysis} />

      {/* Parse warnings */}
      {parseResult.parseIssues.length > 0 && (
        <div className="border-l-2 border-amber-500 pl-4 py-1 space-y-1">
          <p className="text-amber-400 text-xs font-medium">CSV Parse Notices</p>
          {parseResult.parseIssues.map((issue, i) => (
            <p key={i} className="text-zinc-500 text-xs">{issue}</p>
          ))}
          {parseResult.duplicatesRemoved > 0 && (
            <p className="text-zinc-600 text-xs">{parseResult.duplicatesRemoved} duplicate rows removed.</p>
          )}
          {parseResult.isThinNetwork && (
            <p className="text-zinc-600 text-xs">Network is under 50 connections — analysis may be unreliable.</p>
          )}
        </div>
      )}

      {/* Country filter — only visible if CSV had location data */}
      {hasLocationData && (
        <CountryFilter
          countries={countries}
          selected={countryFilter}
          onSelect={setCountryFilter}
          hasLocationData={hasLocationData}
        />
      )}

      {/* Underline tabs */}
      <div className="flex border-b border-[#1f1f1f] overflow-x-auto">
        {tabs.map(tab => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-sm font-medium transition-colors whitespace-nowrap border-b-2 -mb-px ${
              activeTab === tab.id
                ? 'border-blue-500 text-white'
                : 'border-transparent text-zinc-500 hover:text-zinc-300'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ── Gaps tab ── */}
      {activeTab === 'gaps' && (
        <Section title="Identified Gaps">
          {analysis.gaps.length === 0 ? (
            <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl p-8 text-center">
              <p className="text-green-400 font-medium">No major gaps found</p>
              <p className="text-zinc-500 text-sm mt-1">Your network appears well-positioned for your targets.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {analysis.gaps.map(gap => (
                <GapCard key={gap.id} gap={gap} />
              ))}
            </div>
          )}
        </Section>
      )}

      {/* ── Network Map tab ── */}
      {activeTab === 'network' && (
        <Section title="Network Visualisation">
          <NetworkMap analysis={analysis} />
        </Section>
      )}

      {/* ── Targets tab ── */}
      {activeTab === 'targets' && (
        <Section title="Per-Target Analysis">
          <div className="space-y-5">
            {analysis.targetCompanyAnalysis.map((tca, i) => (
              <TargetCard key={i} tca={tca} countryFilter={countryFilter} />
            ))}
          </div>
        </Section>
      )}

      {/* ── Insights tab ── */}
      {activeTab === 'insights' && (
        <Section title="AI Insights">
          <div className="space-y-4">
            <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl p-5">
              <p className="label mb-3">Executive Summary</p>
              <p className="text-zinc-300 text-sm leading-relaxed">{insight.summary}</p>
            </div>

            <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl p-5">
              <p className="label mb-3">Top Priorities</p>
              <ol className="space-y-3">
                {insight.topPriorities.map((p, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="w-5 h-5 rounded-full bg-[#1f1f1f] text-zinc-500 text-xs flex items-center justify-center font-bold shrink-0 mt-0.5 tabular">
                      {i + 1}
                    </span>
                    <p className="text-zinc-300 text-sm leading-relaxed">{p}</p>
                  </li>
                ))}
              </ol>
            </div>

            <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl p-5">
              <p className="label mb-3">Gap Analysis</p>
              <p className="text-zinc-300 text-sm leading-relaxed whitespace-pre-line">{insight.gapAnalysis}</p>
            </div>

            <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl p-5">
              <p className="label mb-3">Action Plan</p>
              <ol className="space-y-2">
                {insight.actionPlan.map((step, i) => (
                  <li key={i} className="flex items-start gap-3">
                    <span className="mt-1.5 w-4 h-4 rounded border border-[#2a2a2a] shrink-0" />
                    <p className="text-zinc-300 text-sm leading-relaxed">{step}</p>
                  </li>
                ))}
              </ol>
            </div>

            {insight.targetCompanyInsights.length > 0 && (
              <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl p-5 space-y-5">
                <p className="label">Company-Specific Insights</p>
                {insight.targetCompanyInsights.map((ti, i) => (
                  <div key={i} className="border-t border-[#1f1f1f] pt-4 first:border-0 first:pt-0">
                    <div className="flex items-center gap-2 mb-2 flex-wrap">
                      <span className="text-white font-medium text-sm">{ti.company}</span>
                      <span className="text-zinc-600 text-xs">·</span>
                      <span className="text-zinc-400 text-sm">{ti.role}</span>
                      <UrgencyDot urgency={ti.urgency} />
                    </div>
                    <p className="text-zinc-300 text-sm leading-relaxed mb-3">{ti.insight}</p>

                    {ti.topContacts.length > 0 && (
                      <div className="mb-2">
                        <p className="label mb-1">Top contacts to reach</p>
                        <ul className="space-y-1">
                          {ti.topContacts.map((c, j) => (
                            <li key={j} className="text-sm text-zinc-400 flex items-start gap-2">
                              <span className="text-blue-500 mt-0.5">→</span> {c}
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}

                    <div className="border-l-2 border-[#2a2a2a] pl-3 py-0.5">
                      <p className="text-xs text-zinc-600">Missing: {ti.missingConnections}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {insight.confidenceNotes.length > 0 && (
              <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl p-4 space-y-1">
                <p className="label mb-2">Data Quality Notes</p>
                {insight.confidenceNotes.map((n, i) => (
                  <p key={i} className="text-xs text-zinc-600">{n}</p>
                ))}
              </div>
            )}
          </div>
        </Section>
      )}
    </main>
  );
}
