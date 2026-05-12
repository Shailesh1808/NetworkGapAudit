'use client';

import { useState, useEffect } from 'react';
import type { ClassifiedConnection, TargetCompany } from '@/lib/types';
import type { FoundContact, FindContactsResult } from '@/app/api/find-contacts/route';

interface Props {
  directConnections: ClassifiedConnection[];
  target: TargetCompany;
}

export function inferHiringManagerTitles(role: string, department?: string): string[] {
  const r = role.toLowerCase();
  const d = (department ?? '').toLowerCase();

  if (/product manager|^pm\b|product lead|head of product|group pm/i.test(r) || d === 'product')
    return ['Director of Product Management', 'Group Product Manager', 'VP of Product', 'Head of Product'];
  if (/software engineer|swe|backend|frontend|full.?stack|platform engineer|mobile|ios|android|developer|programmer/i.test(r) || d === 'engineering')
    return ['Engineering Manager', 'Senior Engineering Manager', 'Director of Engineering', 'VP of Engineering'];
  if (/machine learning|ml engineer|data scientist|ai engineer|deep learning|llm|nlp/i.test(r) || d === 'data / ai')
    return ['Applied Science Manager', 'Director of Machine Learning', 'Head of AI/ML', 'VP of Data Science'];
  if (/data analyst|analytics engineer|business analyst|bi engineer/i.test(r) || d === 'data / analytics')
    return ['Analytics Manager', 'Director of Business Intelligence', 'Head of Analytics'];
  if (/designer|ux|product design|ui designer/i.test(r) || d === 'design')
    return ['Design Manager', 'Director of UX', 'Head of Product Design', 'VP of Design'];
  if (/marketing|growth|demand gen|seo|content|brand/i.test(r) || d === 'marketing')
    return ['Marketing Manager', 'Director of Marketing', 'Head of Growth', 'VP of Marketing'];
  if (/sales|account executive|sdr|bdr/i.test(r) || d === 'sales')
    return ['Sales Manager', 'Director of Sales', 'VP of Sales', 'Regional Sales Director'];
  if (/customer success|account manager/i.test(r) || d === 'customer success')
    return ['Customer Success Manager', 'Director of Customer Success', 'Head of CS'];
  if (/devops|sre|site reliability|platform|infrastructure|cloud/i.test(r))
    return ['Infrastructure Engineering Manager', 'Director of Platform Engineering', 'Head of DevOps'];
  if (/security engineer|cybersecurity|infosec/i.test(r) || d === 'security')
    return ['Security Engineering Manager', 'Director of Security', 'Head of Cybersecurity'];
  if (/finance|financial analyst|fp&a/i.test(r) || d === 'finance')
    return ['Finance Manager', 'Director of Finance', 'Head of FP&A'];
  if (/recruiter|talent|hr|people ops/i.test(r) || d === 'hr / people')
    return ['Recruiting Manager', 'Director of Talent Acquisition', 'Head of People Ops'];
  if (/operations|program manager|project manager/i.test(r) || d === 'operations')
    return ['Operations Manager', 'Director of Program Management', 'Head of Operations'];
  if (/research|research engineer|scientist/i.test(r) || d === 'research')
    return ['Research Manager', 'Director of Research', 'Principal Scientist'];
  return ['Hiring Manager for this team', 'Department Director', 'Senior Manager or Team Lead'];
}

function buildOutreachToInsider(
  insider: ClassifiedConnection,
  target: TargetCompany,
  contactName: string | null,
  contactTitle: string,
): string {
  const first = insider.firstName || insider.fullName.split(' ')[0] || 'there';
  if (contactName) {
    return `Hi ${first}! Hope all's well at ${insider.company}.

I'm actively interviewing for a ${target.role} role at ${target.name} and I noticed you're connected with ${contactName} (${contactTitle}) there. Would you be comfortable making a quick intro? Even a 15-minute informal chat with them would make a real difference.

Totally understand if it's not something you can do right now — just wanted to ask since you're the best connection I have there. Thanks!`;
  }
  return `Hi ${first}! Hope all's well at ${insider.company}.

I'm actively interviewing for a ${target.role} role at ${target.name} and was hoping you might know someone in the right team — specifically someone like a ${contactTitle}. Would you be open to making an intro if you do?

Even a 15-minute informal chat would be huge. Totally understand if it's not possible. Thanks so much either way!`;
}

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    await navigator.clipboard.writeText(text).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }
  return (
    <button
      onClick={copy}
      className={`flex items-center gap-1.5 text-xs transition-colors shrink-0 ${
        copied ? 'text-green-400' : 'text-zinc-500 hover:text-zinc-300'
      }`}
    >
      {copied ? (
        <><svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" /></svg>Copied</>
      ) : (
        <><svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" /></svg>Copy</>
      )}
    </button>
  );
}

function ContactRow({ contact, insider, target }: { contact: FoundContact; insider: ClassifiedConnection; target: TargetCompany }) {
  const [open, setOpen] = useState(false);
  const message = buildOutreachToInsider(insider, target, contact.name, contact.title);

  return (
    <div className="py-3 border-b border-[#1a1a1a] last:border-0">
      <div className="flex items-start gap-3">
        <div className="w-7 h-7 rounded-full bg-[#1f1f1f] border border-[#2a2a2a] flex items-center justify-center text-zinc-400 text-xs font-semibold shrink-0">
          {contact.name[0].toUpperCase()}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-white text-sm font-medium">{contact.name}</span>
            <span className="text-xs text-zinc-700 bg-[#1a1a1a] px-1.5 py-0.5 rounded font-medium">Apollo</span>
          </div>
          <p className="text-zinc-500 text-xs mt-0.5">{contact.title} · {contact.company}</p>
          <div className="flex items-center gap-3 mt-2 flex-wrap">
            {contact.linkedinUrl && (
              <a
                href={contact.linkedinUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-zinc-500 hover:text-zinc-300 flex items-center gap-1 transition-colors"
              >
                <svg className="w-3 h-3" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
                </svg>
                LinkedIn
              </a>
            )}
            <button
              onClick={() => setOpen(o => !o)}
              className="text-xs text-zinc-500 hover:text-zinc-300 flex items-center gap-1 transition-colors"
            >
              <svg className={`w-3 h-3 transition-transform ${open ? 'rotate-90' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
              Ask {insider.firstName || insider.fullName.split(' ')[0]} to introduce you
            </button>
          </div>
        </div>
      </div>

      {open && (
        <div className="mt-3 ml-10 space-y-2">
          <p className="text-xs text-zinc-600">Message for <span className="text-zinc-400">{insider.fullName}</span> on LinkedIn:</p>
          <div className="bg-[#161616] border border-[#1f1f1f] rounded-lg p-3">
            <p className="text-zinc-400 text-xs leading-relaxed whitespace-pre-wrap">{message}</p>
          </div>
          <div className="flex justify-end">
            <CopyButton text={message} />
          </div>
        </div>
      )}
    </div>
  );
}

export default function IntroRequestCard({ directConnections, target }: Props) {
  const hiringTitles = inferHiringManagerTitles(target.role, target.inferredDepartment);
  const [result, setResult] = useState<FindContactsResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [openInsiderIdx, setOpenInsiderIdx] = useState<number | null>(0);

  useEffect(() => {
    fetch('/api/find-contacts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ company: target.name, titles: hiringTitles, role: target.role }),
    })
      .then(r => r.json())
      .then(d => setResult(d as FindContactsResult))
      .catch(() => setResult(null))
      .finally(() => setLoading(false));
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target.name, target.role]);

  if (directConnections.length === 0) return null;

  return (
    <div className="bg-[#111111] border border-[#1f1f1f] rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-5 py-4 border-b border-[#1f1f1f]">
        <p className="text-white font-medium text-sm">Insider Intro Requests</p>
        <p className="text-zinc-500 text-xs mt-0.5">
          {directConnections.length} direct connection{directConnections.length !== 1 ? 's' : ''} at {target.name}.
          For a <span className="text-zinc-300">{target.role}</span>, ask them to introduce you to:
        </p>
        <div className="flex flex-wrap gap-1.5 mt-3">
          {hiringTitles.map((t, i) => (
            <span key={i} className="text-xs text-zinc-500 bg-[#161616] border border-[#1f1f1f] px-2 py-0.5 rounded-full">{t}</span>
          ))}
        </div>

        {/* LinkedIn search links */}
        {result && (
          <div className="mt-4 flex flex-wrap gap-2">
            <a
              href={result.linkedInSecondDegreeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 border border-[#2a2a2a] hover:border-[#3a3a3a] px-3 py-1.5 rounded-lg transition-colors"
            >
              <svg className="w-3.5 h-3.5" fill="currentColor" viewBox="0 0 24 24">
                <path d="M19 0h-14c-2.761 0-5 2.239-5 5v14c0 2.761 2.239 5 5 5h14c2.762 0 5-2.239 5-5v-14c0-2.761-2.238-5-5-5zm-11 19h-3v-11h3v11zm-1.5-12.268c-.966 0-1.75-.79-1.75-1.764s.784-1.764 1.75-1.764 1.75.79 1.75 1.764-.783 1.764-1.75 1.764zm13.5 12.268h-3v-5.604c0-3.368-4-3.113-4 0v5.604h-3v-11h3v1.765c1.396-2.586 7-2.777 7 2.476v6.759z" />
              </svg>
              2nd-degree connections at {target.name}
              <svg className="w-3 h-3 opacity-50" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
              </svg>
            </a>
            {!result.apolloConfigured && (
              <span className="inline-flex items-center gap-1.5 text-xs text-zinc-600 border border-[#1f1f1f] px-3 py-1.5 rounded-lg" title="Add APOLLO_API_KEY to .env.local for real hiring manager names">
                Add Apollo key for real names
              </span>
            )}
          </div>
        )}
      </div>

      {/* Apollo contacts */}
      {!loading && result?.contacts && result.contacts.length > 0 && (
        <div className="px-5 py-3 border-b border-[#1f1f1f]">
          <p className="label mb-3">Decision-makers at {target.name}</p>
          <p className="text-zinc-600 text-xs mb-3">
            Real people your insider contact{directConnections.length > 1 ? 's' : ''} can introduce you to.
          </p>
          {result.contacts.map((contact, ci) => (
            <ContactRow
              key={ci}
              contact={contact}
              insider={directConnections[0]}
              target={target}
            />
          ))}
        </div>
      )}

      {/* Loading state */}
      {loading && (
        <div className="px-5 py-4 flex items-center gap-2 text-zinc-600 text-xs">
          <div className="w-3 h-3 border border-[#2a2a2a] border-t-zinc-500 rounded-full animate-spin" />
          Searching for decision-makers at {target.name}…
        </div>
      )}

      {/* Insider contacts */}
      <div className="px-5 py-3">
        <p className="label mb-3">Your insider{directConnections.length !== 1 ? 's' : ''} at {target.name}</p>
        {directConnections.map((conn, i) => {
          const isOpen = openInsiderIdx === i;
          const topTitle = hiringTitles[0];
          const message = buildOutreachToInsider(conn, target, null, topTitle);

          return (
            <div key={conn.id} className="py-3 border-b border-[#1a1a1a] last:border-0">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-3 min-w-0">
                  <div className="w-8 h-8 rounded-full bg-[#1f1f1f] border border-[#2a2a2a] flex items-center justify-center text-zinc-400 font-semibold text-sm shrink-0">
                    {(conn.firstName?.[0] ?? conn.fullName[0] ?? '?').toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <p className="text-white font-medium text-sm">{conn.fullName}</p>
                    <p className="text-zinc-500 text-xs truncate">{conn.position || '—'}</p>
                    {conn.connectedOn && (
                      <p className="text-zinc-700 text-xs mt-0.5">
                        Connected {new Date(conn.connectedOn).toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                      </p>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setOpenInsiderIdx(isOpen ? null : i)}
                  className="text-xs text-zinc-500 hover:text-zinc-300 transition-colors flex items-center gap-1 shrink-0 mt-1"
                >
                  <svg className={`w-3.5 h-3.5 transition-transform ${isOpen ? 'rotate-90' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
                  </svg>
                  Message template
                </button>
              </div>

              <div className="mt-2 ml-11 text-xs text-zinc-600">
                → Ask them to introduce you to{' '}
                {result?.contacts[0]
                  ? <span className="text-zinc-400">{result.contacts[0].name}</span>
                  : <span className="text-zinc-400">{topTitle}</span>
                }
              </div>

              {isOpen && (
                <div className="mt-3 ml-11 space-y-2">
                  <div className="bg-[#161616] border border-[#1f1f1f] rounded-lg p-3">
                    <p className="text-zinc-400 text-xs leading-relaxed whitespace-pre-wrap">{message}</p>
                  </div>
                  <div className="flex items-center justify-between">
                    <p className="text-zinc-700 text-xs">Edit before sending</p>
                    <CopyButton text={message} />
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
