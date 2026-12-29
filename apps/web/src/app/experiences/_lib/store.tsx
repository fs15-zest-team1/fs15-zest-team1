'use client';

import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { isSameSavedDraft } from './draft';
import { MOCK_EXPERIENCES, type MockExperience } from './mock-data';
import type { ExperienceDraft } from './types';

type ExperienceStoreValue = {
  ready: boolean;
  experiences: MockExperience[];
  draft: ExperienceDraft | null;
  saveExperience: (draft: ExperienceDraft, id?: string) => MockExperience;
  setDraft: (draft: ExperienceDraft | null) => void;
  clearDraftIfSame: (saved: ExperienceDraft) => void;
  findBySourceUrl: (url: string) => MockExperience | undefined;
};

const ExperienceStoreContext = createContext<ExperienceStoreValue | null>(null);

export function ExperienceStoreProvider({ children }: { children: ReactNode }) {
  const [experiences, setExperiences] =
    useState<MockExperience[]>(MOCK_EXPERIENCES);
  const [draft, setDraftState] = useState<ExperienceDraft | null>(null);

  const saveExperience = useCallback(
    (nextDraft: ExperienceDraft, id?: string) => {
      const saved: MockExperience = {
        id: id ?? `exp-${Date.now()}`,
        title: nextDraft.title.trim(),
        sourceUrl: nextDraft.sourceUrl?.trim() || null,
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
    [],
  );

  const setDraft = useCallback((next: ExperienceDraft | null) => {
    setDraftState(next);
  }, []);

  const clearDraftIfSame = useCallback((saved: ExperienceDraft) => {
    setDraftState((current) =>
      current && !isSameSavedDraft(current, saved) ? current : null,
    );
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
      saveExperience,
      setDraft,
      clearDraftIfSame,
      findBySourceUrl,
    }),
    [
      clearDraftIfSame,
      draft,
      experiences,
      findBySourceUrl,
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
