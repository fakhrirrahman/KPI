import { AuthHeroPanel } from "@/components/features/auth/AuthHeroPanel";
import { BrandLogo } from "@/components/layouts/BrandLogo";
import { ModeToggle } from "@/components/layouts/ModeToggle";

export default function AuthLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <div className="grid min-h-dvh grid-cols-1 bg-background lg:grid-cols-[1.15fr_1fr]">
      <AuthHeroPanel />

      <main className="relative flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="absolute top-4 right-4 flex items-center gap-2 sm:top-6 sm:right-6">
          <ModeToggle />
        </div>

        <div className="w-full max-w-[400px] pt-10 lg:pt-0">
          <div className="mb-8 lg:hidden">
            <BrandLogo size="md" />
          </div>
          {children}
        </div>
      </main>
    </div>
  );
}
