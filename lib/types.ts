export type CompanySize =
  | 'solo'        // 1 person
  | 'tiny'        // 2–10
  | 'small'       // 11–50
  | 'medium'      // 51–500
  | 'large'       // 501–5000
  | 'enterprise'; // 5000+

export type CompanyStage =
  | 'pre-seed'
  | 'seed'
  | 'series-a'
  | 'series-b'
  | 'series-c+'
  | 'public'
  | 'non-profit'
  | 'government'
  | 'acquired'
  | 'unknown';

export type SeniorityLevel =
  | 'student'
  | 'entry'
  | 'mid'
  | 'senior'
  | 'lead'
  | 'manager'
  | 'director'
  | 'vp'
  | 'c-suite'
  | 'founder'
  | 'unknown';

export type DataSource = 'clearbit' | 'ai_inferred' | 'rule_based' | 'unknown';

export type GapType =
  | 'seniority_gap'
  | 'company_coverage_gap'
  | 'industry_mismatch'
  | 'stage_mismatch'
  | 'department_gap'
  | 'recency_gap'
  | 'thin_network';

// Raw row from the CSV before normalization
export interface RawConnection {
  firstName: string;
  lastName: string;
  url?: string;
  emailAddress: string;
  company: string;
  position: string;
  connectedOn: string;
  [key: string]: string | undefined;
}

// After parsing and cleaning
export interface ParsedConnection {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  email: string;
  company: string;
  position: string;
  location: string | null;
  connectedOn: Date | null;
  connectedOnRaw: string;
  isRecentGrad: boolean;
  parseIssues: string[];
}

// Company enrichment from Clearbit / AI / rules
export interface EnrichedCompany {
  name: string;
  normalizedName: string;
  domain: string | null;
  logo: string | null;
  industry: string | null;
  companySize: CompanySize | null;
  stage: CompanyStage | null;
  isStealthStartup: boolean;
  source: DataSource;
  confidence: number; // 0–1
}

// After seniority + company classification
export interface ClassifiedConnection extends ParsedConnection {
  enrichedCompany: EnrichedCompany;
  seniorityLevel: SeniorityLevel;
  seniorityConfidence: number; // 0–1
  senioritySource: 'rule_based' | 'ai_inferred';
  department: string | null;
  isFreelancer: boolean;
  isCareerBreak: boolean;
  isMilitary: boolean;
  isGovernment: boolean;
  seniorityNotes?: string;
}

// User-supplied target from the input form
export interface TargetCompany {
  name: string;
  role: string;
  country?: string;
  inferredDepartment?: string;
}

// Per-connection relevance score for one target
export interface RelevanceScore {
  connection: ClassifiedConnection;
  targetCompany: TargetCompany;
  score: number; // 0–100
  scoreBreakdown: {
    companyMatch: number;
    seniorityMatch: number;
    industryMatch: number;
    recencyBonus: number;
  };
  reasons: string[];
  confidence: number;
  matchType: 'direct' | 'industry' | 'adjacent' | 'none';
}

// Aggregated analysis for one target company
export interface TargetCompanyAnalysis {
  targetCompany: TargetCompany;
  directConnections: ClassifiedConnection[];
  industryConnections: ClassifiedConnection[];
  topRelevantConnections: RelevanceScore[];
  coverageScore: number; // 0–100
  seniorityGap: boolean;
  departmentGap: boolean;
  hasDecisionMakers: boolean;
  gaps: string[];
}

// One identified gap in the network
export interface NetworkGap {
  id: string;
  type: GapType;
  severity: 'critical' | 'high' | 'medium' | 'low';
  title: string;
  description: string;
  affectedTargetCompanies: string[];
  metric: string;
  recommendation: string;
}

// Full network analysis result
export interface NetworkAnalysis {
  totalConnections: number;
  analyzedConnections: number;
  skippedConnections: number;
  skipReasons: Record<string, number>;
  seniorityDistribution: Record<string, number>;
  companyDistribution: Record<string, number>;
  industryDistribution: Record<string, number>;
  stageDistribution: Record<string, number>;
  departmentDistribution: Record<string, number>;
  averageConnectionAge: number; // days
  gaps: NetworkGap[];
  targetCompanyAnalysis: TargetCompanyAnalysis[];
  overallNetworkQuality: number; // 0–100
  lowConfidenceCount: number;
  flaggedConnections: string[]; // ids
}

// AI-generated narrative output
export interface AIInsight {
  summary: string;
  topPriorities: string[];
  gapAnalysis: string;
  actionPlan: string[];
  targetCompanyInsights: TargetCompanyInsight[];
  confidenceNotes: string[];
}

export interface TargetCompanyInsight {
  company: string;
  role: string;
  insight: string;
  topContacts: string[];
  missingConnections: string;
  urgency: 'immediate' | 'soon' | 'build-over-time';
}

// Result from /api/parse-csv
export interface ParseResult {
  connections: ParsedConnection[];
  totalRows: number;
  skippedRows: number;
  duplicatesRemoved: number;
  parseIssues: string[];
  isThinNetwork: boolean;
  isLargeNetwork: boolean;
}

// Full session payload stored in sessionStorage between pages
export interface SessionData {
  parseResult: ParseResult;
  classifiedConnections: ClassifiedConnection[];
  enrichedCompanies: Record<string, EnrichedCompany>;
  networkAnalysis: NetworkAnalysis;
  aiInsight: AIInsight;
  targetCompanies: TargetCompany[];
  processedAt: string;
}
