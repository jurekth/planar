import { Link } from "@tanstack/react-router";
import { CircleHelp, Inbox, TriangleAlert } from "lucide-react";
import { Button, buttonVariants } from "@newfront/ui/components/button";
import { Skeleton } from "@newfront/ui/components/skeleton";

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
          <Link
            to="/attention"
            className={buttonVariants({ variant: "outline" })}
          >
            Go to attention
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
  return (
    <PageState
      kind="error"
      title="Couldn't load this view"
      description={error.message}
      onRetry={onRetry}
    />
  );
}
