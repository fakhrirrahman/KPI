import Link from "next/link";
import { BrandLogo } from "@/components/layouts/BrandLogo";
import { ModeToggle } from "@/components/layouts/ModeToggle";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="relative flex min-h-svh flex-col items-center justify-center gap-6 bg-muted p-6 md:p-10">
      <div className="absolute top-4 right-4">
        <ModeToggle />
      </div>
      <div className="flex w-full max-w-sm flex-col gap-6">
        <Link
          href="/"
          className="flex items-center justify-center self-center"
          aria-label="Beranda NSOC KPI"
        >
          <BrandLogo className="h-11 px-3" imageClassName="h-14" />
        </Link>
        {children}
      </div>
    </div>
  );
}
