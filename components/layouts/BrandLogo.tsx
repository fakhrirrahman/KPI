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
  const markSize =
    size === "lg"
      ? "size-11 rounded-[12px]"
      : size === "sm"
        ? "size-9 rounded-[10px]"
        : "size-[38px] rounded-[11px]";

  const svgSize = size === "lg" ? "size-7" : "size-6";

  const titleSize =
    size === "lg"
      ? "text-[22px]"
      : size === "sm"
        ? "text-[18px]"
        : "text-[19px]";

  const subSize =
    size === "lg"
      ? "text-[11px] tracking-[1.5px]"
      : "text-[8.5px] leading-[1.35] tracking-[0.4px] max-w-[170px]";

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <div
        className={cn(
          "grid shrink-0 place-items-center shadow-[0_6px_18px_rgba(0,0,0,0.18)]",
          inverted ? "bg-white" : "bg-primary",
          markSize
        )}
      >
        <svg
          viewBox="0 0 32 32"
          aria-hidden="true"
          className={svgSize}
        >
          <path
            d="M3 17h6l3-8 5 15 3-7h9"
            stroke={inverted ? "#E4002B" : "#FFFFFF"}
            strokeWidth="2.8"
            fill="none"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      {!collapsed && (
        <div className="min-w-0">
          <div
            className={cn(
              "flex flex-wrap items-center gap-x-1.5 leading-none font-extrabold tracking-[0.5px]",
              inverted ? "text-white" : "text-foreground",
              titleSize
            )}
          >
            <span>NSOC</span>
            <span className="font-light">PULSE</span>
          </div>
          {showSubtitle && (
            <div
              className={cn(
                "mt-1 uppercase",
                inverted ? "text-white/85" : "text-muted-foreground",
                subSize
              )}
            >
              Performance, Uptime &amp; Level-of-Service Excellence
            </div>
          )}
        </div>
      )}
    </div>
  );
}
