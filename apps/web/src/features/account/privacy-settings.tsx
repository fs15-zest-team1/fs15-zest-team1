'use client';

import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button } from '@/components/ui/button';
import { InlineFeedback } from '@/components/ui/inline-feedback';
import type { MeQuery } from '@/gql/graphql';
import { graphqlClient } from '@/lib/graphql-client';
import { failureMessage } from '@/lib/graphql-error';
import { queryKeys } from '@/lib/query-keys';
import { RevokeAiConsentMutation } from './queries';

const formatDate = (value: string) =>
  new Date(value).toLocaleDateString('ko-KR', {
    dateStyle: 'long',
    timeZone: 'Asia/Seoul',
  });

export function PrivacySettings({ me }: { me: MeQuery['me'] }) {
  const queryClient = useQueryClient();
  const { mutate, error, isPending } = useMutation({
    mutationFn: async () => {
      await graphqlClient.request(RevokeAiConsentMutation);
      await queryClient.invalidateQueries({ queryKey: queryKeys.me });
    },
  });

  return (
    <section className="space-y-3.5">
      <h3 className="text-heading-3">AI 이용 동의</h3>
      <p role="status" className="text-body-small text-content-secondary">
        {me.hasValidAiConsent && me.aiConsentAt
          ? `동의함 · ${formatDate(me.aiConsentAt as string)}`
          : '동의하지 않음'}
      </p>
      <p className="text-caption text-content-secondary">
        {me.hasValidAiConsent
          ? '철회하면 AI 기능을 사용할 수 없어요. 직접 작성과 관리 기능은 계속 쓸 수 있어요.'
          : 'AI 기능을 사용할 때 동의 여부를 다시 여쭤볼게요.'}
      </p>
      {error && (
        <InlineFeedback
          variant="error"
          title="동의를 철회하지 못했어요"
          description={failureMessage(error, '잠시 후 다시 시도해 주세요.')}
        />
      )}
      {me.hasValidAiConsent && (
        <Button
          variant="secondary"
          loading={isPending}
          loadingLabel="철회 중…"
          onClick={() => mutate()}
        >
          동의 철회
        </Button>
      )}
    </section>
  );
}
