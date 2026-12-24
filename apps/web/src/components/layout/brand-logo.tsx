import Image from 'next/image';
import Link from 'next/link';

export function BrandLogo({ href }: { href?: string }) {
  const logo = (
    <Image
      src="/brand/zest-logo-primary.svg"
      alt="Zest"
      width={112}
      height={41}
      className="h-auto w-28"
    />
  );

  return href ? (
    <Link href={href} className="inline-flex shrink-0 rounded-tight">
      {logo}
    </Link>
  ) : (
    logo
  );
}
