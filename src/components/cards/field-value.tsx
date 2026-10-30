"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";

// A detail's value exactly as saved, with a copy button. Secret ones are shown
// too: the login PIN is what keeps Locker private.
export function FieldValue({ field, className, wrap }: { field: { key?: string; value: string }; className?: string; /** Let long values (addresses) wrap instead of truncating. */ wrap?: boolean }) {
  const [copied, setCopied] = useState(false);
  const empty = field.value === "";

  async function copy() {
    try {
      await navigator.clipboard.writeText(field.value);
      setCopied(true);
      toast.success(field.key ? `Copied ${field.key}` : "Copied to clipboard");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      toast.error("Couldn't copy");
    }
  }

  return (
    <div className={cn("flex min-w-0 items-center gap-1", className)}>
      <span className={cn("min-w-0 flex-1 font-mono text-sm", wrap ? "break-words whitespace-pre-wrap" : "truncate")}>
        {empty ? <span className="text-muted-foreground">—</span> : field.value}
      </span>
      {!empty && (
        <button
          type="button"
          onClick={copy}
          title="Copy"
          className="flex size-7 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          {copied ? <Check className="size-3.5 text-emerald-500" /> : <Copy className="size-3.5" />}
        </button>
      )}
    </div>
  );
}
