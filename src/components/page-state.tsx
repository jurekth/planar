import { Link } from "@tanstack/react-router";
import { CircleHelp, Inbox, TriangleAlert } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function PageLoading({ label = "Loading page" }: { label?: string }) {
  return <div role="status" aria-label={label} className="mx-auto max-w-3xl space-y-4 py-8">
    <Skeleton className="h-8 w-1/2" /><Skeleton className="h-24 w-full" /><Skeleton className="h-24 w-full" />
  </div>;
}

export function PageState({ kind, title, description, onRetry }: {
  kind: "empty" | "error" | "missing";
  title: string;
  description?: string;
  onRetry?: () => void;
}) {
  const Icon = kind === "empty" ? Inbox : kind === "missing" ? CircleHelp : TriangleAlert;
  return <div role={kind === "error" ? "alert" : undefined} className="rounded-2xl border bg-gradient-to-br from-muted/50 via-background to-orange-50/50 px-5 py-10 text-center dark:to-orange-950/10 sm:px-8">
    <span className="mx-auto mb-4 flex size-12 items-center justify-center rounded-2xl bg-background text-orange-600 shadow-sm dark:text-orange-300"><Icon className="size-6" aria-hidden="true" /></span>
    <h2 className="text-xl font-semibold">{title}</h2>
    {description && <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">{description}</p>}
    <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
      {onRetry && <Button variant="outline" onClick={onRetry}>Try again</Button>}
      {kind === "missing" && <Link to="/" className={buttonVariants({ variant: "outline" })}>Go to repositories</Link>}
    </div>
  </div>;
}

export function QueryFailure({ error, onRetry }: { error: Error; onRetry: () => void }) {
  const missing = /not found/i.test(error.message);
  return <PageState kind={missing ? "missing" : "error"} title={missing ? error.message : "Couldn't load this view"} description={missing ? "The link may be outdated or the resource may have moved." : error.message} onRetry={missing ? undefined : onRetry} />;
}
