export const queryKeys = {
  health: ['health'] as const,
  me: ['me'] as const,
  jobViewer: ['me', 'job-viewer'] as const,
  applications: ['applications'] as const,
  application: (id: string) => ['applications', 'detail', id] as const,
  jobPosting: (appId: string) =>
    ['applications', 'detail', appId, 'job'] as const,
  applicationSchedules: ['applications', 'schedules'] as const,
  coverLetters: (applicationId: string) =>
    ['applications', 'cover-letters', applicationId] as const,
  coverLetterState: (applicationId: string) =>
    ['applications', 'cover-letter-state', applicationId] as const,
  experiences: ['experiences'] as const,
  experience: (id: string) => ['experiences', 'detail', id] as const,
  tags: ['tags'] as const,
  certifications: ['certifications'] as const,
  // 스펙을 고치면 certifications 무효화에 함께 걸리도록 하위 key를 쓴다.
  expiringCertifications: ['certifications', 'expiring'] as const,
};
