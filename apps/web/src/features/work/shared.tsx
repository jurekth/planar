import { Link } from "@tanstack/react-router";
import {
  Circle,
  CircleCheck,
  CircleDashed,
  CircleX,
  SignalLow,
  SignalMedium,
  SignalHigh,
  Minus,
  AlertCircle,
} from "lucide-react";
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
  const Icon = {
    backlog: CircleDashed,
    active: Circle,
    done: CircleCheck,
    canceled: CircleX,
  }[status];
  return (
    <Icon size={14} className={`issue-status-icon issue-status-${status}`} />
  );
}
export function TagIcon({ item }: { item: Configuration }) {
  const d = item.definition;
  if (d.kind !== "tag") return null;
  if (d.presentation.kind === "priority") {
    const Icon =
      [Minus, SignalLow, SignalMedium, SignalHigh, AlertCircle][
        d.presentation.level
      ] ?? Minus;
    return <Icon size={13} aria-label={`Priority ${d.presentation.level}`} />;
  }
  return d.presentation.color ? (
    <i style={{ background: d.presentation.color }} />
  ) : null;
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
      {issues.map((issue) => (
        <Link
          className="product-row issue-row"
          key={issue.id}
          to="/issue/$issueId"
          params={{ issueId: issue.id }}
        >
          <StatusIcon status={issue.status} />
          <span className="issue-row-title">{issue.title}</span>
          {showTags && (
            <span className="issue-row-tags">
              {issue.tagIds.slice(0, 3).map((id) => {
                const tag = configuration.find((t) => t.id === id);
                return tag ? <TagLabel key={id} item={tag} /> : null;
              })}
              {issue.tagIds.length > 3 && (
                <span
                  title={issue.tagIds
                    .map(
                      (id) =>
                        configuration.find((t) => t.id === id)?.definition.name,
                    )
                    .join(", ")}
                >
                  +{issue.tagIds.length - 3}
                </span>
              )}
            </span>
          )}
          <span className="product-note">
            {issueStatusLabels[issue.status]}
          </span>
        </Link>
      ))}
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
