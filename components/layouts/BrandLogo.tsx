import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  size?: "sm" | "md" | "lg";
  inverted?: boolean;
  showSubtitle?: boolean;
  collapsed?: boolean;
  className?: string;
}

export function BrandLogo({
  size = "md",
  inverted = false,
  showSubtitle = true,
  collapsed = false,
  className,
}: BrandLogoProps) {
  const logoHeight =
    size === "lg" ? "h-16" : size === "sm" ? "h-10" : "h-12";

  const pulseSize =
    size === "lg"
      ? "text-[13px] tracking-[2px]"
      : size === "sm"
        ? "text-[10px] tracking-[1.4px]"
        : "text-[11px] tracking-[1.6px]";

  const subSize =
    size === "lg"
      ? "text-[11px] tracking-[1.4px]"
      : "text-[8.5px] leading-[1.35] tracking-[0.4px] max-w-[195px]";

  if (collapsed) {
    return (
      <div
        className={cn(
          "grid size-10 shrink-0 place-items-center overflow-hidden rounded-[10px] bg-white/95 p-1 shadow-[0_6px_18px_rgba(0,0,0,0.18)]",
          className
        )}
      >
        <Image
          src="/images/nsoc-light.png"
          alt="NSOC"
          width={683}
          height={365}
          priority
          className="h-auto w-full object-contain"
        />
      </div>
    );
  }

  return (
    <div className={cn("flex flex-col gap-1", className)}>
      <div className="flex items-center gap-2.5">
        {inverted ? (
          <Image
            src="/images/nsoc.png"
            alt="NSOC by Infomedia Nusantara"
            width={683}
            height={365}
            priority
            className={cn(
              "w-auto shrink-0 object-contain drop-shadow-[0_2px_8px_rgba(0,0,0,0.28)]",
              logoHeight
            )}
          />
        ) : (
          <>
            <Image
              src="/images/nsoc-light.png"
              alt="NSOC by Infomedia Nusantara"
              width={683}
              height={365}
              priority
              className={cn(
                "w-auto shrink-0 object-contain dark:hidden",
                logoHeight
              )}
            />
            <Image
              src="/images/nsoc.png"
              alt="NSOC by Infomedia Nusantara"
              width={683}
              height={365}
              priority
              className={cn(
                "hidden w-auto shrink-0 object-contain dark:block",
                logoHeight
              )}
            />
          </>
        )}

        <span
          className={cn(
            "rounded-md border px-2 py-0.5 font-semibold uppercase",
            inverted
              ? "border-white/30 bg-white/14 text-white"
              : "border-border bg-muted text-foreground",
            pulseSize
          )}
        >
          PULSE
        </span>
      </div>

      {showSubtitle && (
        <div
          className={cn(
            "uppercase",
            inverted ? "text-white/85" : "text-muted-foreground",
            subSize
          )}
        >
          Performance, Uptime &amp; Level-of-Service Excellence
        </div>
      )}
    </div>
  );
}
