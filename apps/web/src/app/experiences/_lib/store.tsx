'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { parseSkills } from './format';
import { MOCK_EXPERIENCES } from './mock-data';
import type { Experience, ExperienceDraft } from './types';

type ExperienceStoreValue = {
  ready: boolean;
  experiences: Experience[];
  draft: ExperienceDraft | null;
  getExperience: (id: string) => Experience | undefined;
  saveExperience: (draft: ExperienceDraft, id?: string) => Experience;
  deleteExperience: (id: string) => void;
  setDraft: (draft: ExperienceDraft | null) => void;
  findBySourceUrl: (url: string) => Experience | undefined;
};

const ExperienceStoreContext = createContext<ExperienceStoreValue | null>(null);

export function ExperienceStoreProvider({ children }: { children: ReactNode }) {
  const [experiences, setExperiences] =
    useState<Experience[]>(MOCK_EXPERIENCES);
  const [draft, setDraftState] = useState<ExperienceDraft | null>(null);

  const getExperience = useCallback(
    (id: string) => experiences.find((item) => item.id === id),
    [experiences],
  );

  const saveExperience = useCallback(
    (nextDraft: ExperienceDraft, id?: string) => {
      const saved: Experience = {
        id: id ?? `exp-${Date.now()}`,
        title: nextDraft.title.trim(),
        roleTitle: nextDraft.roleTitle.trim(),
        periodStart: nextDraft.periodStart,
        periodEnd: nextDraft.isOngoing ? null : nextDraft.periodEnd,
        isOngoing: nextDraft.isOngoing,
        toolsAndSkills: parseSkills(nextDraft.toolsAndSkillsText),
        situation: nextDraft.situation.trim(),
        task: nextDraft.task.trim(),
        action: nextDraft.action.trim(),
        result: nextDraft.result.trim(),
        listSummary: `${nextDraft.situation.trim()}\n${nextDraft.result.trim()}`,
        sourceType: nextDraft.sourceType,
        sourceUrl: nextDraft.sourceUrl?.trim() || null,
        projectKind: nextDraft.projectKind,
        tagIds: [...nextDraft.tagIds],
        connectedMaterials: id
          ? (experiences.find((item) => item.id === id)?.connectedMaterials ??
            [])
          : [],
      };

      setExperiences((current) => {
        if (id) {
          return current.map((item) => (item.id === id ? saved : item));
        }
        return [saved, ...current];
      });
      setDraftState(null);
      return saved;
    },
    [experiences],
  );

  const deleteExperience = useCallback((id: string) => {
    setExperiences((current) => current.filter((item) => item.id !== id));
  }, []);

  const setDraft = useCallback((next: ExperienceDraft | null) => {
    setDraftState(next);
  }, []);

  const findBySourceUrl = useCallback(
    (url: string) => {
      const normalized = url.trim();
      return experiences.find(
        (item) => item.sourceUrl && item.sourceUrl.trim() === normalized,
      );
    },
    [experiences],
  );

  const value = useMemo(
    () => ({
      ready: true,
      experiences,
      draft,
      getExperience,
      saveExperience,
      deleteExperience,
      setDraft,
      findBySourceUrl,
    }),
    [
      draft,
      deleteExperience,
      experiences,
      findBySourceUrl,
      getExperience,
      saveExperience,
      setDraft,
    ],
  );

  return (
    <ExperienceStoreContext.Provider value={value}>
      {children}
    </ExperienceStoreContext.Provider>
  );
}

export function useExperienceStore() {
  const value = useContext(ExperienceStoreContext);
  if (!value) {
    throw new Error('ExperienceStoreProvider가 필요합니다.');
  }
  return value;
}
