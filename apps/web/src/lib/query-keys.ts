export const queryKeys = {
  health: ['health'] as const,
  applications: ['applications'] as const,
  application: (id: string) => ['applications', 'detail', id] as const,
  applicationSchedules: ['applications', 'schedules'] as const,
};
