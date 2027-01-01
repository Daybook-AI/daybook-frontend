export type InsightCategory =
  | 'personal_growth'
  | 'self_reflection'
  | 'self_confidence'
  | 'identity'
  | 'life_purpose'
  | 'discipline'
  | 'habits'
  | 'motivation'
  | 'family'
  | 'friendship'
  | 'romance'
  | 'marriage'
  | 'loneliness'
  | 'social_connection'
  | 'conflict'
  | 'communication'
  | 'career'
  | 'work'
  | 'productivity'
  | 'learning'
  | 'education'
  | 'creativity'
  | 'ambition'
  | 'financial_stability'
  | 'mental_wellbeing'
  | 'physical_health'
  | 'sleep'
  | 'exercise'
  | 'stress_management'
  | 'self_care'
  | 'spirituality'
  | 'gratitude'
  | 'challenges'
  | 'success'
  | 'failure'
  | 'change'
  | 'uncertainty'
  | 'decision_making'
  | 'memories'
  | 'future_planning';

export type InsightStatus = 'ACTIVE' | 'RESOLVED';

export interface IInsightGenerationState {
  id: number;
  status: 'PENDING' | 'PROCESSING' | 'RETRYING' | 'COMPLETED' | 'FAILED';
  attemptCount: number;
  maxAttempts: number;
  nextRetryAt: string | null;
}

export interface IInsightListItem {
  id: number;
  title: string;
  description: string;
  category: InsightCategory;
  status: InsightStatus;
  confidence: number | null;
  evidenceCount: number;
  createdAt: string;
  updatedAt: string;
  resolvedAt: string | null;
}

export interface IInsightDetail extends IInsightListItem {
  startCheckpoint: number;
  endCheckpoint: number | null;
  firstObservedAt: string;
  lastObservedAt: string;
  periodStart: string | null;
  periodEnd: string | null;
}

export interface IInsightEvidence {
  evidenceId: number;
  journalId: number;
  title: string;
  excerpt: string;
  journalCreatedAt: string;
}

export interface IInsightPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export interface IInsightPaginatedResponse<T> {
  data: T[];
  meta: IInsightPaginationMeta;
}

export interface IInsightCategoryOption {
  value: InsightCategory | 'All';
  label: string;
}
