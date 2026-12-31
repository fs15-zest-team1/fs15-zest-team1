import { notFound } from 'next/navigation';
import { PublicJobPreview } from '@/app/jobs/public-job-preview';

export default function Page() {
  if (process.env.NODE_ENV !== 'development') notFound();
  return (
    <main className="mx-auto max-w-6xl px-4 py-12">
      <PublicJobPreview />
    </main>
  );
}
