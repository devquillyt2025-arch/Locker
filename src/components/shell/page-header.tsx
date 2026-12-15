import { cn } from "@/lib/utils";

export const PAGE_CONTAINER_CLASS =
  "mx-auto w-full max-w-[1320px] px-[var(--locker-gutter,1rem)] pt-4 pb-7 sm:pt-6 lg:py-8";

// Every page uses the full width of the main pane; only readable-text
// blocks (like the home hero) cap their own width.
export function PageContainer({
  className,
  ...props
}: React.ComponentProps<"div">) {
  return (
    <div
      className={cn(PAGE_CONTAINER_CLASS, "animate-rise", className)}
      {...props}
    />
  );
}

export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  className,
}: {
  title: React.ReactNode;
  description?: React.ReactNode;
  eyebrow?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-6 flex flex-wrap items-center justify-between gap-x-5 gap-y-3", className)}>
      <div className="min-w-0 flex-1 basis-52">
        {eyebrow && <div className="mb-2">{eyebrow}</div>}
        <h1 className="text-[2rem] leading-tight font-semibold tracking-[-0.055em] sm:text-[2.65rem]">{title}</h1>
        {description && <p className="mt-1.5 max-w-[64ch] text-sm leading-relaxed text-muted-foreground sm:text-[0.9375rem]">{description}</p>}
      </div>
      {actions && <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
