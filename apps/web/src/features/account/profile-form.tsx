'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ClientError } from 'graphql-request';
import { type FormEvent, useState } from 'react';
import { Button } from '@/components/ui/button';
import { FormField } from '@/components/ui/form-field';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import type { JobRoleCategory, MeQuery } from '@/gql/graphql';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { UpdateProfileMutation } from './queries';

const CATEGORY_LABEL: Record<JobRoleCategory, string> = {
  DEV: '개발',
  PM: 'PM·기획',
  DESIGN: 'UI/UX 디자인',
  DATA: '데이터',
  QA: 'QA',
  ETC: '기타 IT',
};
const CATEGORY_OPTIONS = Object.entries(CATEGORY_LABEL).map(
  ([value, label]) => ({ value, label }),
);

function getFieldErrors(error: unknown): Record<string, string> {
  if (!(error instanceof ClientError)) return {};
  const extensions = error.response.errors?.[0]?.extensions;
  return (extensions?.fieldErrors ?? {}) as Record<string, string>;
}

export function ProfileForm({
  me,
  onSaved,
}: {
  me: MeQuery['me'];
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const isGithub = me.oauthAccount?.provider === 'GITHUB';
  const [nickname, setNickname] = useState(me.nickname);
  const [githubUsername, setGithubUsername] = useState(
    (isGithub ? me.oauthAccount?.providerUsername : me.githubUsername) ?? '',
  );
  const [category, setCategory] = useState<JobRoleCategory>(
    me.preferredCategory,
  );

  const { mutate, error, isPending } = useMutation({
    mutationFn: async () => {
      await graphqlClient.request(UpdateProfileMutation, {
        input: {
          nickname,
          preferredCategory: category,
          ...(!isGithub && { githubUsername }),
        },
      });
      await queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
    onSuccess: onSaved,
  });
  const fieldErrors = getFieldErrors(error);

  function handleSubmit(event: FormEvent) {
    event.preventDefault();
    mutate();
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3.5 p-0.5">
      <FormField label="닉네임" error={fieldErrors.nickname}>
        <Input
          required
          maxLength={50}
          value={nickname}
          onChange={(event) => setNickname(event.target.value)}
        />
      </FormField>
      <FormField
        label="GitHub 사용자 ID"
        description={
          isGithub
            ? 'GitHub 로그인 계정이라 수정할 수 없어요.'
            : 'Google 로그인이라 직접 입력할 수 있어요.'
        }
        error={fieldErrors.githubUsername}
      >
        <Input
          readOnly={isGithub}
          className={
            isGithub ? 'bg-surface-page text-content-secondary' : undefined
          }
          placeholder="GitHub ID를 입력하세요"
          value={githubUsername}
          onChange={(event) => setGithubUsername(event.target.value)}
        />
      </FormField>
      <FormField
        label="희망 직군"
        description="선택한 직군은 직무에 맞는 안내에 활용돼요."
        error={fieldErrors.preferredCategory}
      >
        <Select
          size="default"
          options={CATEGORY_OPTIONS}
          value={category}
          onValueChange={(value) => setCategory(value as JobRoleCategory)}
        />
      </FormField>
      {error && Object.keys(fieldErrors).length === 0 && (
        <InlineFeedback
          variant="error"
          title="저장하지 못했어요"
          description="잠시 후 다시 시도해 주세요."
        />
      )}
      <div className="flex justify-end">
        <Button type="submit" loading={isPending} loadingLabel="저장 중…">
          저장
        </Button>
      </div>
    </form>
  );
}
