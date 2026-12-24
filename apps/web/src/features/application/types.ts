import type { ApplicationCardFragment } from '@/gql/graphql';

// companyName·positionTitle은 Application.jobPosting 공개 전까지 화면 전용 필드다.
export type ApplicationCardData = Omit<
  ApplicationCardFragment,
  ' $fragmentName'
> & {
  companyName: string;
  positionTitle: string;
};
