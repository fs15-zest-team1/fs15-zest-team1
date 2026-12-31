export type ExperienceSourceType =
  'MANUAL' | 'INTERVIEW_CHAT' | 'GITHUB' | 'PORTFOLIO_TEXT';

export type CompetencyAxis =
  | 'PROBLEM_ANALYSIS'
  | 'DOMAIN_DESIGN'
  | 'EXECUTION_QUALITY'
  | 'DATA_IMPACT'
  | 'COLLAB_COMM'
  | 'OWNERSHIP_GROWTH';

export type ExperienceTag = {
  id: string;
  name: string;
  axis: CompetencyAxis;
  isActive: boolean;
};

export type Experience = {
  id: string;
  title: string;
  roleTitle: string;
  periodStart: string | null;
  periodEnd: string | null;
  isOngoing: boolean;
  toolsAndSkills: string[];
  situation: string;
  task: string;
  action: string;
  result: string;
  sourceType: ExperienceSourceType;
  sourceUrl: string | null;
  tagIds: string[];
  aiSuggestedTagIds: string[];
  citedCoverLetterCount: number;
  tags: ExperienceTag[];
};

export type ExperienceDraft = {
  title: string;
  roleTitle: string;
  periodStart: string | null;
  periodEnd: string | null;
  isOngoing: boolean;
  toolsAndSkillsText: string;
  situation: string;
  task: string;
  action: string;
  result: string;
  sourceType: ExperienceSourceType;
  sourceUrl: string | null;
  tagIds: string[];
  aiSuggestedTagIds: string[];
  githubDuplicate: boolean;
  extractionToken: string | null;
  githubAuthor: string | null;
  isVerifiedOwner: boolean;
  analyzedPrCount: number | null;
  analyzedIssueCount: number | null;
  existingExperienceId: string | null;
};

export type ExperienceFormErrors = {
  title?: string;
  periodEnd?: string;
  situation?: string;
  task?: string;
  action?: string;
  result?: string;
};

export type CreateMethod = 'manual' | 'interview' | 'github';

export type InterviewPreview = 'default' | 'error' | 'loading' | 'quota';
