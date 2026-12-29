export const queryKeys = {
  health: ['health'] as const,
  me: ['me'] as const,
  applications: ['applications'] as const,
  application: (id: string) => ['applications', 'detail', id] as const,
  applicationSchedules: ['applications', 'schedules'] as const,
  coverLetters: (applicationId: string) =>
    ['applications', 'cover-letters', applicationId] as const,
  experiences: ['experiences'] as const,
  experience: (id: string) => ['experiences', 'detail', id] as const,
  tags: ['tags'] as const,
};
