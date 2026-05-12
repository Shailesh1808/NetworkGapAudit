'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import UploadZone from '@/components/UploadZone';
import TargetInput from '@/components/TargetInput';
import type {
  TargetCompany,
  ParseResult,
  EnrichedCompany,
  ClassifiedConnection,
  NetworkAnalysis,
  AIInsight,
  SessionData,
} from '@/lib/types';

type Step = 'idle' | 'parsing' | 'enriching' | 'classifying' | 'analyzing' | 'generating' | 'done' | 'error';

const STEP_LABELS: Record<Step, string> = {
  idle: '',
  parsing: 'Parsing CSV…',
  enriching: 'Enriching company data…',
  classifying: 'Classifying seniority…',
  analyzing: 'Detecting gaps…',
  generating: 'Generating AI insights…',
  done: 'Done',
  error: 'Error',
};

const STEP_ORDER: Step[] = ['parsing', 'enriching', 'classifying', 'analyzing', 'generating', 'done'];

function ProgressBar({ step }: { step: Step }) {
  if (step === 'idle' || step === 'error') return null;
  const idx = STEP_ORDER.indexOf(step);
  const pct = idx < 0 ? 0 : Math.round(((idx + 1) / STEP_ORDER.length) * 100);

  return (
    <div className="space-y-2">
      <div className="flex justify-between text-xs text-zinc-500">
        <span>{STEP_LABELS[step]}</span>
        <span className="tabular">{pct}%</span>
      </div>
      <div className="h-px bg-[#1f1f1f] rounded-full overflow-hidden">
        <div
          className="h-full bg-blue-500 rounded-full transition-all duration-500"
          style={{ width: `${pct}%` }}
        />
      </div>
    </div>
  );
}

export default function Home() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [targets, setTargets] = useState<TargetCompany[]>([]);
  const [step, setStep] = useState<Step>('idle');
  const [errorMsg, setErrorMsg] = useState('');

  async function handleAnalyze() {
    if (!file) { setErrorMsg('Please upload your LinkedIn CSV first.'); return; }
    if (targets.length === 0) { setErrorMsg('Add at least one target company and role.'); return; }
    setErrorMsg('');

    try {
      setStep('parsing');
      const form = new FormData();
      form.append('file', file);
      const parseRes = await fetch('/api/parse-csv', { method: 'POST', body: form });
      if (!parseRes.ok) {
        const err = await parseRes.json();
        throw new Error(err.error ?? 'CSV parse failed.');
      }
      const parseResult: ParseResult = await parseRes.json();

      setStep('enriching');
      const allCompanyNamesRaw = [
        ...parseResult.connections.map(c => c.company).filter(Boolean),
        ...targets.map(t => t.name),
      ];
      const allCompanyNames = Array.from(new Set(allCompanyNamesRaw));
      const enrichRes = await fetch('/api/enrich-companies', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companies: allCompanyNames }),
      });
      if (!enrichRes.ok) throw new Error('Company enrichment failed.');
      const enrichedCompanies: Record<string, EnrichedCompany> = await enrichRes.json();

      setStep('classifying');
      const classifyRes = await fetch('/api/classify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connections: parseResult.connections, enrichedCompanies }),
      });
      if (!classifyRes.ok) throw new Error('Seniority classification failed.');
      const classifiedConnections: ClassifiedConnection[] = await classifyRes.json();

      setStep('analyzing');
      const analyzeRes = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ connections: classifiedConnections, targetCompanies: targets }),
      });
      if (!analyzeRes.ok) throw new Error('Gap analysis failed.');
      const networkAnalysis: NetworkAnalysis = await analyzeRes.json();

      setStep('generating');
      const insightRes = await fetch('/api/insights', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ analysis: networkAnalysis, targetCompanies: targets }),
      });
      if (!insightRes.ok) throw new Error('Insight generation failed.');
      const aiInsight: AIInsight = await insightRes.json();

      setStep('done');
      const session: SessionData = {
        parseResult,
        classifiedConnections,
        enrichedCompanies,
        networkAnalysis,
        aiInsight,
        targetCompanies: targets,
        processedAt: new Date().toISOString(),
      };
      sessionStorage.setItem('nga_session', JSON.stringify(session));
      router.push('/results');
    } catch (err) {
      console.error(err);
      setStep('error');
      setErrorMsg(err instanceof Error ? err.message : 'An unexpected error occurred.');
    }
  }

  const busy = step !== 'idle' && step !== 'error';

  return (
    <main className="min-h-screen flex flex-col items-center justify-center px-4 py-16">
      {/* Header */}
      <div className="text-center mb-10 max-w-xl">
        <p className="label mb-3">Network Gap Auditor</p>
        <h1 className="text-3xl sm:text-4xl font-bold text-white tracking-tight mb-3">
          Find who's missing from your network
        </h1>
        <p className="text-zinc-400 text-base leading-relaxed">
          Upload your LinkedIn CSV, add the companies you're targeting, and get exact answers on which connections are missing and how to get them.
        </p>
      </div>

      {/* Card */}
      <div className="w-full max-w-xl bg-[#111111] border border-[#1f1f1f] rounded-xl p-6 space-y-6">
        <section>
          <p className="label mb-3">1 — Upload LinkedIn CSV</p>
          <UploadZone onFile={setFile} file={file} />
        </section>

        <div className="h-px bg-[#1f1f1f]" />

        <section>
          <p className="label mb-3">2 — Target Companies & Roles</p>
          <TargetInput targets={targets} onChange={setTargets} />
        </section>

        {errorMsg && (
          <div className="border-l-2 border-red-500 pl-3 py-0.5">
            <p className="text-red-400 text-sm">{errorMsg}</p>
          </div>
        )}

        {busy && <ProgressBar step={step} />}

        <button
          onClick={handleAnalyze}
          disabled={busy}
          className={`
            w-full py-2.5 rounded-lg font-medium text-sm transition-all duration-150
            ${busy
              ? 'bg-[#1a1a1a] text-zinc-600 cursor-not-allowed border border-[#1f1f1f]'
              : 'bg-blue-600 hover:bg-blue-500 text-white'
            }
          `}
        >
          {busy ? STEP_LABELS[step] : 'Analyse My Network'}
        </button>

        <p className="text-xs text-zinc-700 text-center">
          Data is processed in-memory and never stored.
        </p>
      </div>

      {/* How it works */}
      <div className="mt-10 w-full max-w-xl grid grid-cols-1 sm:grid-cols-3 gap-3">
        {[
          { n: '1', title: 'Parse & clean', body: 'Deduplicates rows, handles non-standard CSV exports, detects career breaks and students.' },
          { n: '2', title: 'Enrich & classify', body: 'Clearbit looks up companies. Claude classifies seniority with 35+ rules and AI fallback.' },
          { n: '3', title: 'Surface gaps', body: 'Scores every connection against your targets. Generates specific, number-backed recommendations.' },
        ].map(({ n, title, body }) => (
          <div key={n} className="bg-[#111111] border border-[#1f1f1f] rounded-xl p-4">
            <p className="label mb-2">Step {n}</p>
            <h3 className="text-white font-medium text-sm mb-1">{title}</h3>
            <p className="text-zinc-500 text-xs leading-relaxed">{body}</p>
          </div>
        ))}
      </div>
    </main>
  );
}
