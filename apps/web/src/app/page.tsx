import Image from 'next/image';

export default function Home() {
  return (
    <div className="flex flex-col flex-1 items-center justify-center bg-surface-page font-sans">
      <main className="flex flex-1 w-full max-w-3xl flex-col items-center justify-between py-32 px-16 bg-surface-default sm:items-start">
        <Image
          src="/brand/zest-logo-primary.svg"
          alt="Zest"
          width={120}
          height={44}
          priority
        />
        <div className="flex flex-col items-center gap-6 text-center sm:items-start sm:text-left">
          <h1 className="max-w-xs text-page-title text-content-primary">
            시작하려면{' '}
            <code className="rounded-tight bg-surface-muted px-1.5 py-0.5 font-mono text-[0.9em]">
              page.tsx
            </code>{' '}
            파일을 수정하세요.
          </h1>
          <p className="max-w-md text-body text-content-secondary">
            개발에 필요한{' '}
            <a
              href="https://vercel.com/templates?framework=next.js&utm_source=create-next-app&utm_medium=appdir-template-tw&utm_campaign=create-next-app"
              className="font-medium text-content-primary underline"
            >
              템플릿
            </a>
            과{' '}
            <a
              href="https://nextjs.org/learn?utm_source=create-next-app&utm_medium=appdir-template-tw&utm_campaign=create-next-app"
              className="font-medium text-content-primary underline"
            >
              학습 자료
            </a>
            를 확인하세요.
          </p>
        </div>
        <div className="flex flex-col gap-4 text-label sm:flex-row">
          <a
            className="group flex h-control-hit w-full items-center justify-center rounded-card md:w-[158px]"
            href="https://vercel.com/new?utm_source=create-next-app&utm_medium=appdir-template-tw&utm_campaign=create-next-app"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="flex h-control w-full items-center justify-center gap-2 rounded-control bg-action-primary px-4 text-action-foreground group-hover:bg-action-primary-hover group-active:bg-action-primary-pressed">
              <Image src="/vercel.svg" alt="" width={16} height={14} />
              배포하기
            </span>
          </a>
          <a
            className="group flex h-control-hit w-full items-center justify-center rounded-card md:w-[158px]"
            href="https://nextjs.org/docs?utm_source=create-next-app&utm_medium=appdir-template-tw&utm_campaign=create-next-app"
            target="_blank"
            rel="noopener noreferrer"
          >
            <span className="flex h-control w-full items-center justify-center rounded-control bg-action-secondary px-4 text-action-secondary-foreground group-hover:bg-action-secondary-hover group-active:bg-action-secondary-pressed">
              문서 보기
            </span>
          </a>
        </div>
      </main>
    </div>
  );
}
