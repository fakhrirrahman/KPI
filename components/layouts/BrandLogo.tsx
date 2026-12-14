import Image from "next/image";
import { cn } from "@/lib/utils";

interface BrandLogoProps {
  className?: string;
  imageClassName?: string;
}

export function BrandLogo({ className, imageClassName }: BrandLogoProps) {
  return (
    <span
      className={cn(
        "inline-flex h-8 shrink-0 items-center justify-center overflow-hidden",
        className
      )}
    >
      <Image
        src="/images/nsoc-light.png"
        alt="NSOC by Infomedia Nusantara"
        width={683}
        height={365}
        priority
        className={cn(
          "h-11 w-auto max-w-none object-contain dark:hidden",
          imageClassName
        )}
      />
      <Image
        src="/images/nsoc.png"
        alt="NSOC by Infomedia Nusantara"
        width={683}
        height={365}
        priority
        className={cn(
          "hidden h-11 w-auto max-w-none object-contain dark:block",
          imageClassName
        )}
      />
    </span>
  );
}
