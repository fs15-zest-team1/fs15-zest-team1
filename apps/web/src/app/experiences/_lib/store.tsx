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
import type { ExperienceDraft } from './types';

type StoredDraft = {
  draft: ExperienceDraft;
  session: string | null;
};

type ExperienceStoreValue = {
  draft: ExperienceDraft | null;
  draftSession: string | null;
  setDraft: (draft: ExperienceDraft | null, session?: string | null) => void;
  clearDraftIfSame: (saved: ExperienceDraft) => void;
};

const ExperienceStoreContext = createContext<ExperienceStoreValue | null>(null);

export function ExperienceStoreProvider({ children }: { children: ReactNode }) {
  const [stored, setStored] = useState<StoredDraft | null>(null);

  const setDraft = useCallback(
    (next: ExperienceDraft | null, session?: string | null) => {
      setStored(next ? { draft: next, session: session ?? null } : null);
    },
    [],
  );

  const clearDraftIfSame = useCallback((saved: ExperienceDraft) => {
    setStored((current) => {
      if (!current) return null;
      if (!isSameSavedDraft(current.draft, saved)) return current;
      return null;
    });
  }, []);

  const value = useMemo(
    () => ({
      draft: stored?.draft ?? null,
      draftSession: stored?.session ?? null,
      setDraft,
      clearDraftIfSame,
    }),
    [clearDraftIfSame, setDraft, stored],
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
