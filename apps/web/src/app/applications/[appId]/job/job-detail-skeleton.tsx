export function JobDetailSkeleton() {
  return (
    <div
      role="status"
      className="mx-auto max-w-6xl space-y-5 motion-safe:animate-pulse"
    >
      <span className="sr-only">공고를 불러오고 있어요.</span>
      <div className="h-8 w-1/2 rounded-control bg-surface-muted" />
      <div className="h-5 w-1/4 rounded-control bg-surface-muted" />
      <div className="h-28 rounded-panel border border-line bg-surface-muted" />
      <div className="grid gap-5 lg:grid-cols-2">
        {[0, 1].map((item) => (
          <div
            key={item}
            className="space-y-5 rounded-panel border border-line p-6"
          >
            <div className="h-6 w-1/3 rounded-control bg-surface-muted" />
            <div className="h-4 rounded-control bg-surface-muted" />
            <div className="h-4 w-3/4 rounded-control bg-surface-muted" />
          </div>
        ))}
      </div>
    </div>
  );
}
