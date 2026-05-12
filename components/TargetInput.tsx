'use client';

import { useState, KeyboardEvent } from 'react';
import type { TargetCompany } from '@/lib/types';

interface Props {
  targets: TargetCompany[];
  onChange: (targets: TargetCompany[]) => void;
}

export default function TargetInput({ targets, onChange }: Props) {
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [country, setCountry] = useState('');
  const [error, setError] = useState('');

  function add() {
    const c = company.trim();
    const r = role.trim();
    if (!c || !r) { setError('Both company and role are required.'); return; }
    if (targets.length >= 10) { setError('Maximum 10 targets.'); return; }
    setError('');
    onChange([...targets, { name: c, role: r, country: country.trim() || undefined }]);
    setCompany('');
    setRole('');
    setCountry('');
  }

  function remove(idx: number) {
    onChange(targets.filter((_, i) => i !== idx));
  }

  function handleKey(e: KeyboardEvent) {
    if (e.key === 'Enter') { e.preventDefault(); add(); }
  }

  const inputCls = 'w-full bg-[#0f0f0f] border border-[#1f1f1f] rounded-lg px-3 py-2 text-white placeholder-zinc-700 focus:outline-none focus:border-[#3a3a3a] text-sm transition-colors';

  return (
    <div className="space-y-3">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        <div>
          <label className="label block mb-1.5">Company</label>
          <input
            type="text"
            value={company}
            onChange={e => setCompany(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Stripe"
            className={inputCls}
          />
        </div>
        <div>
          <label className="label block mb-1.5">Role you're applying for</label>
          <input
            type="text"
            value={role}
            onChange={e => setRole(e.target.value)}
            onKeyDown={handleKey}
            placeholder="Senior Product Manager"
            className={inputCls}
          />
        </div>
      </div>

      <div className="flex items-center gap-2">
        <div className="flex-1">
          <label className="label block mb-1.5">Country <span className="text-zinc-700 normal-case tracking-normal font-normal">(optional)</span></label>
          <input
            type="text"
            value={country}
            onChange={e => setCountry(e.target.value)}
            onKeyDown={handleKey}
            placeholder="United States"
            className={inputCls}
          />
        </div>
      </div>

      {error && <p className="text-red-400 text-xs">{error}</p>}

      <button
        type="button"
        onClick={add}
        className="flex items-center gap-1.5 text-xs text-zinc-500 hover:text-zinc-300 transition-colors"
      >
        <span className="w-4 h-4 rounded border border-[#2a2a2a] flex items-center justify-center text-zinc-600 text-base leading-none">+</span>
        Add target
      </button>

      {targets.length > 0 && (
        <ul className="space-y-1.5">
          {targets.map((t, i) => (
            <li
              key={i}
              className="flex items-center justify-between bg-[#161616] border border-[#1f1f1f] rounded-lg px-3 py-2"
            >
              <div className="min-w-0 flex items-center gap-2 flex-wrap">
                <span className="text-white text-sm font-medium">{t.name}</span>
                <span className="text-zinc-500 text-sm">— {t.role}</span>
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
              <button
                type="button"
                onClick={() => remove(i)}
                className="text-zinc-700 hover:text-zinc-400 transition-colors ml-3 shrink-0"
                aria-label="Remove"
              >
                <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
