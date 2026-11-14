import { Link } from "@tanstack/react-router";
import { EmptyState } from "@newfront/ui/components/presentation";
import {
  ActivityIcon,
  PipelineIcon,
  RepositoriesIcon,
  SettingsIcon,
  WorkflowIcon,
  type IconProps,
} from "@newfront/ui/components/icons";
import type { ComponentType } from "react";
import { ViewHeader, GroupHeading } from "@/components/view-layout";
import { PageLoading, QueryFailure } from "@/components/page-state";
import { useOverview } from "./data";

/** Icon per event family (`workflow.published` belongs to "workflow"). */
const familyIcons: Record<string, ComponentType<IconProps>> = {
  workflow: WorkflowIcon,
  configuration: SettingsIcon,
  cicd: PipelineIcon,
  repository: RepositoriesIcon,
};
const sentence = (kind: string) => {
  const text = kind.replaceAll(".", " ").replaceAll("_", " ");
  return text[0]!.toUpperCase() + text.slice(1);
};
const dayLabel = (date: Date) => {
  const days = Math.round(
    (new Date().setHours(0, 0, 0, 0) - new Date(date).setHours(0, 0, 0, 0)) /
      86_400_000,
  );
  return days === 0
    ? "Today"
    : days === 1
      ? "Yesterday"
      : date.toLocaleDateString(undefined, {
          weekday: "long",
          month: "short",
          day: "numeric",
        });
};
export function ActivityPage() {
  const query = useOverview();
  if (query.isPending) return <PageLoading label="Loading activity" />;
  if (query.isError)
    return (
      <QueryFailure error={query.error} onRetry={() => void query.refetch()} />
    );
  const days = new Map<string, typeof query.data.activity>();
  for (const event of query.data.activity) {
    const label = dayLabel(new Date(event.createdAt));
    days.set(label, [...(days.get(label) ?? []), event]);
  }
  return (
    <section>
      <ViewHeader title="Activity" />
      {[...days].map(([label, events]) => (
        <div key={label}>
          <GroupHeading title={label} count={events.length} />
          <div className="product-list">
            {events.map((event) => {
              const Icon =
                familyIcons[event.kind.split(".")[0]!] ?? ActivityIcon;
              const issueId = event.payload["issueId"];
              const content = (
                <>
                  <Icon size={14} aria-hidden />
                  <span className="attention-title">
                    {sentence(event.kind)}
                  </span>
                  <time title={new Date(event.createdAt).toLocaleString()}>
                    {new Date(event.createdAt).toLocaleTimeString(undefined, {
                      hour: "numeric",
                      minute: "2-digit",
                    })}
                  </time>
                </>
              );
              return typeof issueId === "string" ? (
                <Link
                  key={event.id}
                  className="product-row attention-row"
                  to="/issue/$issueId"
                  params={{ issueId }}
                >
                  {content}
                </Link>
              ) : (
                <div key={event.id} className="product-row attention-row">
                  {content}
                </div>
              );
            })}
          </div>
        </div>
      ))}
      {!query.data.activity.length && (
        <EmptyState icon={<ActivityIcon size={28} />} title="No activity yet" />
      )}
    </section>
  );
}
