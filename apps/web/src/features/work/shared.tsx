import { Link } from "@tanstack/react-router";
import { PriorityIcon } from "@newfront/ui/components/icons";
import { IssueStatusIcon } from "@newfront/ui/components/indicators";
import { issueStatusLabels, type Configuration } from "@newfront/domain";
import type { Issue } from "@/utils/orpc";
import { MultiSelect } from "@newfront/ui/components/multi-select";
export function CommandError({ error }: { error: string }) {
  return error ? (
    <p className="form-error" role="alert">
      {error}
    </p>
  ) : null;
}
export function StatusIcon({ status }: { status: Issue["status"] }) {
  return <IssueStatusIcon status={status} label={issueStatusLabels[status]} />;
}
export function TagIcon({ item }: { item: Configuration }) {
  const d = item.definition;
  if (d.kind !== "tag") return null;
  if (d.presentation.kind === "priority")
    return <PriorityIcon level={d.presentation.level} size={13} aria-hidden />;
  return (
    <i style={{ background: d.presentation.color ?? "var(--text-tertiary)" }} />
  );
}
export function TagLabel({ item }: { item: Configuration }) {
  if (item.definition.kind !== "tag") return null;
  return (
    <span className="tag-label">
      <TagIcon item={item} />
      {item.definition.name}
    </span>
  );
}
export function initials(name: string) {
  return name
    .split(/\s+/)
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
export function formatShortDate(value: Date | string) {
  return new Date(value).toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}
export function IssueRows({
  issues,
  configuration = [],
  showTags = true,
}: {
  issues: Issue[];
  configuration?: Configuration[];
  showTags?: boolean;
}) {
  return (
    <div className="product-list">
      {issues.map((issue) => {
        const tags = issue.tagIds
          .map((id) => configuration.find((t) => t.id === id))
          .filter((tag): tag is Configuration => !!tag);
        return (
          <Link
            className="product-row issue-row"
            key={issue.id}
            to="/issue/$issueId"
            params={{ issueId: issue.id }}
          >
            <StatusIcon status={issue.status} />
            <span className="issue-row-title">{issue.title}</span>
            {showTags && tags.length > 0 && (
              <span className="issue-row-tags">
                {tags.slice(0, 3).map((tag) => (
                  <TagLabel key={tag.id} item={tag} />
                ))}
                {tags.length > 3 && (
                  <span
                    className="tag-label"
                    title={tags
                      .slice(3)
                      .map((tag) => tag.definition.name)
                      .join(", ")}
                  >
                    +{tags.length - 3}
                  </span>
                )}
              </span>
            )}
            {issue.assigneeName && (
              <span
                className="avatar-chip"
                role="img"
                aria-label={`Assigned to ${issue.assigneeName}`}
                title={issue.assigneeName}
              >
                {initials(issue.assigneeName)}
              </span>
            )}
            <time
              className="issue-row-date"
              dateTime={new Date(issue.updatedAt).toISOString()}
              title={`Updated ${new Date(issue.updatedAt).toLocaleString()}`}
            >
              {formatShortDate(issue.updatedAt)}
            </time>
          </Link>
        );
      })}
    </div>
  );
}
export function TagPicker({
  items,
  value,
  onChange,
  disabled = false,
  label = "Tags",
}: {
  items: Configuration[];
  value: string[];
  onChange: (ids: string[]) => void;
  disabled?: boolean;
  label?: string;
}) {
  const tags = items
    .filter((item) => item.definition.kind === "tag")
    .sort((a, b) =>
      a.definition.kind === "tag" && b.definition.kind === "tag"
        ? a.definition.order - b.definition.order
        : 0,
    );
  return (
    <MultiSelect
      aria-label={label}
      placeholder={label}
      disabled={disabled}
      value={value}
      options={tags.map((item) => ({
        value: item.id,
        label: item.definition.name,
      }))}
      onValueChange={(next) => {
        const added = next.find((id) => !value.includes(id));
        const tag = tags.find((item) => item.id === added);
        if (tag?.definition.kind === "tag") {
          const groupId = tag.definition.groupId;
          const group = items.find((item) => item.id === groupId);
          if (
            group?.definition.kind === "tag_group" &&
            group.definition.exclusive
          ) {
            onChange(
              next.filter(
                (id) =>
                  id === added ||
                  !items.some(
                    (item) =>
                      item.id === id &&
                      item.definition.kind === "tag" &&
                      item.definition.groupId === groupId,
                  ),
              ),
            );
            return;
          }
        }
        onChange(next);
      }}
    />
  );
}
