import Image from "next/image";
import Link from "next/link";

export function TopNavLogo() {
  return (
    <Link
      href="/"
      className="flex shrink-0 items-center gap-3 rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/35"
    >
      <div className="h-12 w-[4.5rem]">
        <Image
          src="/logo_r.png"
          alt="Reeltime logo"
          width={256}
          height={211}
          loading="eager"
          className="h-full w-full object-contain object-left"
          priority
        />
      </div>
    </Link>
  );
}
