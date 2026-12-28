import { useQuery } from '@tanstack/react-query';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { MeQuery } from './queries';

export function useMe() {
  const { data, isPending } = useQuery({
    queryKey: queryKeys.me,
    queryFn: ({ signal }) =>
      graphqlClient.request({ document: MeQuery, signal }),
  });
  return { me: data?.me, isPending };
}
