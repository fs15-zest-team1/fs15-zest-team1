'use client';

import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useFragment as readFragment } from '@/gql/fragment-masking';
import { TagFieldsFragment } from '@/features/experience/fragments';
import { SuggestExperienceTagsMutation } from '@/features/experience/mutations';
import {
  AiConsentDeclinedError,
  useWithAiConsent,
} from '@/features/account/ai-consent';
import { graphqlClient } from '@/lib/graphql-client';
import { hasFormErrors, validateExperienceDraft } from './validation';
import { draftToSuggestInput } from './map';
import type { ExperienceDraft, ExperienceFormErrors } from './types';

export function useTagRecommend({
  form,
  forceFail,
  onSuggested,
  onInvalid,
}: {
  form: ExperienceDraft | null;
  forceFail: boolean;
  onSuggested: (tagIds: string[]) => void;
  onInvalid: (errors: ExperienceFormErrors) => void;
}) {
  const [recommendFailed, setRecommendFailed] = useState(forceFail);
  const withAiConsent = useWithAiConsent();
  const mutation = useMutation({
    mutationFn: (draft: ExperienceDraft) =>
      withAiConsent(() =>
        graphqlClient.request(SuggestExperienceTagsMutation, {
          input: draftToSuggestInput(draft),
        }),
      ),
  });

  async function recommend() {
    if (!form) return;
    const nextErrors = validateExperienceDraft(form);
    if (hasFormErrors(nextErrors)) {
      onInvalid(nextErrors);
      return;
    }
    if (forceFail) {
      setRecommendFailed(true);
      return;
    }
    try {
      const result = await mutation.mutateAsync(form);
      setRecommendFailed(false);
      onSuggested(
        result.suggestExperienceTags.suggestedTags.map(
          (tag) => readFragment(TagFieldsFragment, tag).id,
        ),
      );
    } catch (error) {
      if (error instanceof AiConsentDeclinedError) return;
      setRecommendFailed(true);
    }
  }

  return {
    recommendFailed,
    recommending: mutation.isPending,
    recommend,
  };
}
