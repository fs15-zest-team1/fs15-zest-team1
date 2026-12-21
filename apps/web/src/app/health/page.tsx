'use client';
import { Suspense } from 'react';
import { useQuery } from 'urql';
import { HealthQuery } from '@/queries';

function HealthStatus() {
  const [{ data, fetching, error }] = useQuery({ query: HealthQuery });
  if (fetching) return <p>loading...</p>;
  if (error) return <p>{error.message}</p>;
  return <p>health: {data?.health}</p>;
}

export default function Page() {
  return (
    <Suspense fallback={<p>loading...</p>}>
      <HealthStatus />
    </Suspense>
  );
}
