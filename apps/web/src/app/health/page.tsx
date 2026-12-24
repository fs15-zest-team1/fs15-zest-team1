'use client';
import { Suspense } from 'react';
import { useQuery } from '@tanstack/react-query';
import { graphqlClient } from '@/lib/graphql-client';
import { queryKeys } from '@/lib/query-keys';
import { HealthQuery } from '@/queries';

function HealthStatus() {
  const { data, isPending, error } = useQuery({
    queryKey: queryKeys.health,
    queryFn: ({ signal }) =>
      graphqlClient.request({ document: HealthQuery, signal }),
  });
  if (isPending) return <p>loading...</p>;
  if (error) return <p>{error.message}</p>;
  return <p>health: {data.health}</p>;
}

export default function Page() {
  return (
    <Suspense fallback={<p>loading...</p>}>
      <HealthStatus />
    </Suspense>
  );
}
