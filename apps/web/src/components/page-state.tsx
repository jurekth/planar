import { Link } from "@tanstack/react-router";
import {
  HelpIcon,
  InboxIcon,
  WarningIcon,
} from "@newfront/ui/components/icons";
import { Button, buttonVariants } from "@newfront/ui/components/button";
import { Skeleton } from "@newfront/ui/components/skeleton";
import { EmptyState } from "@newfront/ui/components/presentation";

export function PageLoading({ label = "Loading page" }: { label?: string }) {
  return (
    <div role="status" aria-label={label} className="page-loading">
      <Skeleton className="h-6 w-1/3" />
      <Skeleton className="h-16 w-full" />
      <Skeleton className="h-16 w-full" />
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
    kind === "empty" ? InboxIcon : kind === "missing" ? HelpIcon : WarningIcon;
  const action = (onRetry || kind === "missing") && (
    <>
      {onRetry && (
        <Button variant="secondary" onClick={onRetry}>
          Try again
        </Button>
      )}
      {kind === "missing" && (
        <>
          <Link to="/" className={buttonVariants({ variant: "secondary" })}>
            Go home
          </Link>
          <Link
            to="/dashboard"
            className={buttonVariants({ variant: "ghost" })}
          >
            Go to dashboard
          </Link>
        </>
      )}
    </>
  );
  return (
    <EmptyState
      role={kind === "error" ? "alert" : undefined}
      icon={<Icon size={24} />}
      title={title}
      description={description}
      action={action || undefined}
    />
  );
}

export function QueryFailure({
  error,
  onRetry,
}: {
  error: Error;
  onRetry: () => void;
}) {
  if ("code" in error && error.code === "FORBIDDEN")
    return (
      <PageState
        kind="missing"
        title="Access unavailable"
        description="You don't have access to this item in the current workspace."
      />
    );
  if ("code" in error && error.code === "NOT_FOUND")
    return (
      <PageState
        kind="missing"
        title="Item not found"
        description="It may have been removed."
      />
    );
  return (
    <PageState
      kind="error"
      title="Couldn't load this view"
      description={error.message}
      onRetry={onRetry}
    />
  );
}
