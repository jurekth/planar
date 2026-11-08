import { Link } from "@tanstack/react-router";
import { CircleHelp, Inbox, TriangleAlert } from "lucide-react";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

export function PageLoading({ label = "Loading page" }: { label?: string }) {
  return (
    <div
      role="status"
      aria-label={label}
      className="mx-auto max-w-3xl space-y-4 py-8"
    >
      <Skeleton className="h-8 w-1/2" />
      <Skeleton className="h-24 w-full" />
      <Skeleton className="h-24 w-full" />
    </div>
  );
}

export function PageState({
  kind,
  title,
  description,
  onRetry,
}: {
  kind: "empty" | "error" | "missing";
  title: string;
  description?: string;
  onRetry?: () => void;
}) {
  const Icon =
    kind === "empty" ? Inbox : kind === "missing" ? CircleHelp : TriangleAlert;
  return (
    <div role={kind === "error" ? "alert" : undefined} className="empty-state">
      <span className="flex size-10 items-center justify-center">
        <Icon className="size-6" aria-hidden="true" />
      </span>
      <h2 className="font-medium">{title}</h2>
      {description && (
        <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
          {description}
        </p>
      )}
      <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
        {onRetry && (
          <Button variant="outline" onClick={onRetry}>
            Try again
          </Button>
        )}
        {kind === "missing" && (
          <Link to="/" className={buttonVariants({ variant: "outline" })}>
            Go to repositories
          </Link>
        )}
      </div>
    </div>
  );
}

export function QueryFailure({
  error,
  onRetry,
}: {
  error: Error;
  onRetry: () => void;
}) {
  const missing = /not found/i.test(error.message);
  return (
    <PageState
      kind={missing ? "missing" : "error"}
      title={missing ? error.message : "Couldn't load this view"}
      description={
        missing
          ? "The link may be outdated or the resource may have moved."
          : error.message
      }
      onRetry={missing ? undefined : onRetry}
    />
  );
}
