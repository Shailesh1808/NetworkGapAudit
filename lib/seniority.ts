import Anthropic from '@anthropic-ai/sdk';
import type { ParsedConnection, ClassifiedConnection, EnrichedCompany, SeniorityLevel } from './types';

const client = new Anthropic({ apiKey: process.env.CLAUDE_API_KEY });

interface SeniorityRule {
  pattern: RegExp;
  level: SeniorityLevel;
  confidence: number;
}

// Ordered from most specific to most general
const SENIORITY_RULES: SeniorityRule[] = [
  // Students / interns — highest priority
  { pattern: /\b(intern(ship)?|graduate (student|intern|trainee)|phd (student|candidate)|mba student|research (assistant|intern)|teaching assistant|trainee|apprentice|cadet)\b/i, level: 'student', confidence: 0.95 },

  // C-suite
  { pattern: /\bchief executive officer\b|\bceo\b/i, level: 'c-suite', confidence: 0.97 },
  { pattern: /\bchief (technology|technical|information|data|digital|product|operating|financial|marketing|revenue|human resources|people|security|legal|compliance|strategy|growth|creative|commercial|analytics|ai|innovation|transformation|risk|scientific|medical|nursing|supply chain|procurement|sustainability|diversity|experience|customer) officer\b|\bc[tfpordilmnsg]o\b/i, level: 'c-suite', confidence: 0.93 },

  // Founder
  { pattern: /\b(co-?founder|cofounder)\b/i, level: 'founder', confidence: 0.93 },
  { pattern: /\bfounder\b(?! of \b(the|a)\b)/i, level: 'founder', confidence: 0.88 },
  { pattern: /\bfounding (engineer|member|partner|team)\b/i, level: 'founder', confidence: 0.85 },

  // VP
  { pattern: /\b(executive|group) vice president\b|\bevp\b/i, level: 'vp', confidence: 0.95 },
  { pattern: /\bsenior vice president\b|\bsvp\b/i, level: 'vp', confidence: 0.95 },
  { pattern: /\bvice president\b/i, level: 'vp', confidence: 0.92 },
  { pattern: /\bvp[, \-](of |for |\b)/i, level: 'vp', confidence: 0.88 },

  // Director
  { pattern: /\bmanaging director\b|\bmd\b(?= of| at|\b)/i, level: 'director', confidence: 0.90 },
  { pattern: /\bdirector (of|,|-|\b)/i, level: 'director', confidence: 0.87 },
  { pattern: /\bhead of\b/i, level: 'director', confidence: 0.80 },
  { pattern: /\bgeneral manager\b|\bgm\b(?= of| at|\b)/i, level: 'director', confidence: 0.78 },

  // Consulting / professional services — partner tier
  { pattern: /\b(senior partner|managing partner|equity partner)\b/i, level: 'vp', confidence: 0.88 },
  { pattern: /\b(consulting partner|audit partner|tax partner|advisory partner|associate partner|founding partner|practice partner)\b/i, level: 'director', confidence: 0.83 },

  // Academic — faculty ladder (must come before generic "associate" / "professor" rules)
  { pattern: /\b(full professor|professor emeritus|chaired professor)\b/i, level: 'director', confidence: 0.85 },
  { pattern: /\bassociate professor\b/i, level: 'manager', confidence: 0.83 },
  { pattern: /\bassistant professor\b/i, level: 'senior', confidence: 0.82 },
  { pattern: /\b(postdoc(toral)?|post-doctoral|postdoctoral (researcher|fellow|associate))\b/i, level: 'senior', confidence: 0.80 },

  // Principal / Staff (IC above senior)
  { pattern: /\b(distinguished|principal|staff) (software |ml |machine learning |data |research |platform |frontend |backend |full.?stack |cloud |devops |security )?(engineer|scientist|architect|researcher|designer)\b/i, level: 'lead', confidence: 0.92 },
  { pattern: /\b(technical lead|tech lead|lead (engineer|developer|scientist|designer|architect|researcher))\b/i, level: 'lead', confidence: 0.87 },
  { pattern: /\bstaff (engineer|scientist|designer|researcher|pm|product manager)\b/i, level: 'lead', confidence: 0.90 },

  // Manager
  { pattern: /\bsenior (engineering|product|program|project|people|team) manager\b/i, level: 'manager', confidence: 0.90 },
  { pattern: /\b(engineering|product|program|project|people|team|marketing|sales|operations|finance|hr|design|research|account|customer success|technical|solutions|delivery|service|category|brand|content|growth|demand generation) manager\b/i, level: 'manager', confidence: 0.85 },
  { pattern: /\bmanager (of|,|-|\b)/i, level: 'manager', confidence: 0.75 },

  // Senior IC
  { pattern: /\b(senior|sr\.?) (software|frontend|backend|full.?stack|mobile|ios|android|ml|machine learning|ai|data|platform|cloud|devops|security|qa|test|site reliability|sre|infrastructure|embedded|firmware|game|graphics|systems|network|database|bi|analytics|product|ux|ui|brand|visual|motion|content|technical|solutions|field|customer success|account|sales|business development|marketing|growth|finance|financial|legal|hr|hr|recruiting|talent|supply chain|operations|program|project|policy|clinical|research|medical|scientific|regulatory) (engineer|developer|scientist|analyst|designer|architect|consultant|manager|associate|specialist|researcher|advisor|strategist|writer|director|lead)\b/i, level: 'senior', confidence: 0.87 },
  { pattern: /\b(senior|sr\.?) (analyst|consultant|associate|specialist|researcher|advisor|strategist|writer|scientist|architect)\b/i, level: 'senior', confidence: 0.83 },
  { pattern: /\bspecialist\b.*\b(iii|iv|v|3|4|5)\b/i, level: 'senior', confidence: 0.75 },

  // Consulting — mid-level IC (engagement manager, plain consultant; must come before generic analyst/associate)
  { pattern: /\b(engagement manager|delivery manager|client manager|practice manager|consulting manager)\b/i, level: 'manager', confidence: 0.82 },
  { pattern: /\bconsultant\b/i, level: 'mid', confidence: 0.72 },

  // Leveled IC titles: "Software Engineer III", "Data Analyst II", etc.
  { pattern: /\b(engineer|developer|analyst|scientist|designer|researcher|specialist|associate) (vi|6)\b/i, level: 'lead', confidence: 0.82 },
  { pattern: /\b(engineer|developer|analyst|scientist|designer|researcher|specialist|associate) (iv|v|4|5)\b/i, level: 'senior', confidence: 0.82 },
  { pattern: /\b(engineer|developer|analyst|scientist|designer|researcher|specialist|associate) (iii|3)\b/i, level: 'mid', confidence: 0.80 },
  { pattern: /\b(engineer|developer|analyst|scientist|designer|researcher|specialist|associate) (i|ii|1|2)\b/i, level: 'entry', confidence: 0.80 },

  // Entry-level
  { pattern: /\b(junior|jr\.?|associate|entry.?level) (engineer|developer|analyst|consultant|designer|scientist|researcher|pm|product manager)\b/i, level: 'entry', confidence: 0.88 },
  { pattern: /\brecent graduate\b|\bnew grad\b/i, level: 'entry', confidence: 0.85 },
  { pattern: /\banalyst\b(?! senior)(?! lead)(?! principal)/i, level: 'entry', confidence: 0.60 }, // generic analyst → entry, low confidence
  { pattern: /\bassociate\b(?! director)(?! vp)(?! professor)/i, level: 'entry', confidence: 0.50 },

  // Military (rough rank mapping)
  { pattern: /\b(general|admiral|brigadier general|major general|lieutenant general|vice admiral|rear admiral)\b/i, level: 'director', confidence: 0.82 },
  { pattern: /\b(colonel|commander|captain)\b/i, level: 'manager', confidence: 0.75 },
  { pattern: /\b(major|lieutenant colonel|lieutenant commander)\b/i, level: 'senior', confidence: 0.70 },
  { pattern: /\b(lieutenant|sergeant|corporal|specialist|private)\b/i, level: 'mid', confidence: 0.65 },

  // Freelancer / independent (default to senior-ish, low confidence)
  { pattern: /\b(freelance(r)?|independent (contractor|consultant)|self.?employed|solopreneur)\b/i, level: 'senior', confidence: 0.55 },

  // Owner (small biz context)
  { pattern: /\b(owner|proprietor|principal)\b/i, level: 'founder', confidence: 0.70 },
];

function ruleClassify(position: string, isRecentGrad: boolean): { level: SeniorityLevel; confidence: number } | null {
  if (!position && isRecentGrad) return { level: 'student', confidence: 0.85 };
  if (!position) return null;

  for (const rule of SENIORITY_RULES) {
    if (rule.pattern.test(position)) {
      return { level: rule.level, confidence: rule.confidence };
    }
  }
  return null;
}

interface AIInput {
  id: string;
  title: string;
  company: string;
  companySize: string | null;
  isRecentGrad: boolean;
}

interface AIResult {
  id: string;
  seniority: SeniorityLevel;
  confidence: number;
  notes?: string;
}

async function batchClassifyWithAI(batch: AIInput[]): Promise<AIResult[]> {
  const prompt = `You are a professional career analyst. Classify each person's seniority level.

Seniority values (use exactly): student, entry, mid, senior, lead, manager, director, vp, c-suite, founder, unknown

Rules:
- student: intern, trainee, student, recent grad with student title
- entry: 0–2 yrs, coordinator, associate (unqualified), analyst (unqualified), junior
- mid: 2–5 yrs IC, no senior/lead qualifier in title
- senior: 5+ yrs IC, "Senior" in title, independent contributor expert
- lead: technical/functional lead, staff/principal engineer, IC above senior
- manager: people manager, program manager, team manager
- director: Director, Head of, GM, Managing Director
- vp: VP, SVP, EVP, Vice President
- c-suite: CEO, CTO, CFO, COO, CMO, CPO, any Chief X Officer
- founder: Founder, Co-founder, Owner of startup/small biz
- unknown: cannot determine

Extra rules:
1. Non-English: translate then classify (e.g., "Leiterin" = Head → director, "Entwickler" = Developer → mid/senior based on context)
2. Military: General/Admiral → director; Colonel/Commander → manager; Captain/Lieutenant → mid
3. Government grades: GS-1–6 → entry; GS-7–12 → mid; GS-13–15 → senior; SES → director
4. Consulting ladders: Analyst → entry; Consultant/Associate → mid; Senior Consultant/Senior Associate → senior; Engagement Manager/Manager → manager; Principal/Associate Director → lead; Partner/Director → director; Managing/Senior Partner → vp
5. Investment banking (common at bulge-bracket/boutique firms): Analyst → entry; Associate → mid (post-MBA, confidence 0.70); Vice President (IB VP) → manager (NOT exec VP — give confidence 0.65 to flag ambiguity); Director (IB) → manager; Managing Director (IB MD) → director
6. Academic: Research Associate → mid; Postdoc/Postdoctoral Fellow → senior; Assistant Professor → senior; Associate Professor → manager; Professor / Full Professor → director
7. Company size context: if companySize is "tiny" or "solo" and title is "Engineer", likely senior or founder-level
8. isRecentGrad=true: bias toward student or entry
9. Freelancers with no seniority indicator: senior at confidence 0.55

Input:
${JSON.stringify(batch, null, 2)}

Return ONLY a JSON array (no markdown, no explanation):
[{"id":"...","seniority":"...","confidence":0.0,"notes":"optional"}]`;

  const msg = await client.messages.create({
    model: 'claude-sonnet-4-6',
    max_tokens: 2048,
    messages: [{ role: 'user', content: prompt }],
  });

  const text = msg.content[0].type === 'text' ? msg.content[0].text : '';

  try {
    const m = text.match(/\[[\s\S]*\]/);
    if (!m) throw new Error('no JSON array');
    return JSON.parse(m[0]) as AIResult[];
  } catch {
    return batch.map(b => ({ id: b.id, seniority: 'unknown' as SeniorityLevel, confidence: 0.3, notes: 'parse error' }));
  }
}

export function inferDepartment(position: string): string | null {
  const t = position.toLowerCase();
  const checks: [RegExp, string][] = [
    [/\b(machine learning|ml engineer|ai engineer|deep learning|nlp|computer vision|llm|generative ai|data science|data scientist)\b/i, 'Data / AI'],
    [/\b(data engineer|data analyst|data architect|analytics engineer|bi engineer|business intelligence|etl|data warehouse|data platform)\b/i, 'Data / Analytics'],
    [/\b(software engineer|frontend|backend|full.?stack|mobile|ios|android|platform engineer|infrastructure|devops|sre|site reliability|cloud engineer|firmware|embedded|systems engineer|developer|programmer|coding|web developer)\b/i, 'Engineering'],
    [/\b(product manager|pm |head of product|vp product|cpo|product lead|product director|group pm)\b/i, 'Product'],
    [/\b(ux|ui designer|product designer|visual designer|graphic designer|interaction design|design research|user research|user experience)\b/i, 'Design'],
    [/\b(account executive|ae |sdr|bdr|sales development|inside sales|field sales|enterprise sales|sales engineer|revenue|quota|sales manager|vp sales|head of sales)\b/i, 'Sales'],
    [/\b(marketing|brand|content|growth|demand generation|seo|sem|paid media|email marketing|product marketing|communications|pr |public relations|field marketing|event)\b/i, 'Marketing'],
    [/\b(finance|accounting|fp&a|financial planning|controller|treasurer|audit|tax|cfo|finance manager)\b/i, 'Finance'],
    [/\b(hr |human resources|recruiting|talent acquisition|people ops|people operations|l&d|learning|development|dei|diversity|total rewards|hrbp|hr business partner)\b/i, 'HR / People'],
    [/\b(legal|attorney|counsel|compliance|regulatory|privacy|intellectual property|contracts|paralegal)\b/i, 'Legal'],
    [/\b(business development|bd |partnerships|partner|alliance|strategic partnerships)\b/i, 'Business Development'],
    [/\b(customer success|cs manager|account manager|client services|technical account|solutions engineer|pre-?sales|professional services|implementation)\b/i, 'Customer Success'],
    [/\b(operations|ops manager|chief of staff|program manager|project manager|supply chain|procurement|logistics|facilities)\b/i, 'Operations'],
    [/\b(research scientist|researcher|r&d|innovation|lab|principal researcher|applied research)\b/i, 'Research'],
    [/\b(security engineer|security analyst|information security|cybersecurity|penetration|red team|blue team|ciso)\b/i, 'Security'],
  ];
  for (const [re, dept] of checks) {
    if (re.test(t)) return dept;
  }
  return null;
}

export function detectFreelancer(position: string): boolean {
  return /\b(freelance(r)?|independent contractor|self.?employed|solopreneur|consultant)\b/i.test(position);
}

export function detectCareerBreak(position: string, company: string): boolean {
  return /\b(career break|sabbatical|on leave|parental leave|gap year|open to work|seeking|between roles|job search|unemployed)\b/i.test(`${position} ${company}`);
}

export function detectMilitary(position: string, company: string): boolean {
  return /\b(military|us army|us navy|us air force|marines|coast guard|national guard|pentagon|department of defense|dod |armed forces|special forces|nato|cia|nsa|dhs|department of homeland)\b/i.test(`${position} ${company}`);
}

export function detectGovernment(position: string, company: string): boolean {
  return /\b(government|federal government|state government|dept\.|department of|bureau of|office of the|city of |county of |municipal|white house|congress|senate|house of representatives|parliament|ministry of|public sector|civil servant|civil service|gsa|fbi|faa|fdic|sec |ftc|irs |usps|va |veterans affairs)\b/i.test(`${position} ${company}`);
}

export async function classifyConnections(
  connections: ParsedConnection[],
  enrichedCompanies: Record<string, EnrichedCompany>
): Promise<ClassifiedConnection[]> {
  const results: ClassifiedConnection[] = [];
  const needsAI: { idx: number; input: AIInput }[] = [];

  for (let i = 0; i < connections.length; i++) {
    const conn = connections[i];
    const enriched = enrichedCompanies[conn.company] ?? {
      name: conn.company,
      normalizedName: conn.company.toLowerCase(),
      domain: null,
      logo: null,
      industry: null,
      companySize: null,
      stage: null,
      isStealthStartup: false,
      source: 'unknown' as const,
      confidence: 0,
    };

    const rule = ruleClassify(conn.position, conn.isRecentGrad);

    const classified: ClassifiedConnection = {
      ...conn,
      enrichedCompany: enriched,
      seniorityLevel: rule?.level ?? 'unknown',
      seniorityConfidence: rule?.confidence ?? 0,
      senioritySource: 'rule_based',
      department: inferDepartment(conn.position),
      isFreelancer: detectFreelancer(conn.position),
      isCareerBreak: detectCareerBreak(conn.position, conn.company),
      isMilitary: detectMilitary(conn.position, conn.company),
      isGovernment: detectGovernment(conn.position, conn.company),
    };

    results.push(classified);

    // Queue for AI if rule confidence is low or no match
    if (!rule || rule.confidence < 0.70) {
      needsAI.push({
        idx: i,
        input: {
          id: conn.id,
          title: conn.position,
          company: conn.company,
          companySize: enriched.companySize,
          isRecentGrad: conn.isRecentGrad,
        },
      });
    }
  }

  // AI classification — cap at 200 to prevent timeouts on large networks
  const toAI = needsAI.slice(0, 200);

  if (toAI.length > 0) {
    const BATCH = 30;
    for (let i = 0; i < toAI.length; i += BATCH) {
      const chunk = toAI.slice(i, i + BATCH);
      try {
        const aiOut = await batchClassifyWithAI(chunk.map(c => c.input));
        const byId = new Map(aiOut.map(r => [r.id, r]));
        for (const { idx } of chunk) {
          const r = byId.get(connections[idx].id);
          if (r) {
            results[idx] = {
              ...results[idx],
              seniorityLevel: r.seniority,
              seniorityConfidence: r.confidence,
              senioritySource: 'ai_inferred',
              seniorityNotes: r.notes,
            };
          }
        }
      } catch (err) {
        console.error('AI classify batch failed:', err);
        // keep rule-based results
      }
    }
  }

  return results;
}
