import { LockKeyhole } from "lucide-react";
import { cn } from "@/lib/utils";

export function LockerMark({ className }: { className?: string }) {
  return (
    <span className={cn("locker-mark grid size-9 shrink-0 place-items-center rounded-xl", className)} aria-hidden="true">
      <LockKeyhole className="size-1/2" strokeWidth={2.25} />
    </span>
  );
}
