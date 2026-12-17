import Image from "next/image";

export function Logo({ size = 32, withName = true }: { size?: number; withName?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <Image src="/brand/apple-touch-icon.png" alt="Nurche" width={size} height={size} className="rounded-lg" priority />
      {withName && (
        <span className="text-[17px] font-semibold tracking-tight text-[#14532d]">
          Nurche <span className="font-normal text-muted-foreground">Learn</span>
        </span>
      )}
    </span>
  );
}
