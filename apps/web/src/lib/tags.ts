import type { Configuration } from "@newfront/domain";

// Pickers and cross-group lists must distinguish equal names in different groups.
export function tagDisplayName(item: Configuration, items: Configuration[]) {
  const tag = item.definition;
  if (tag.kind !== "tag") return tag.name;
  const group = items.find((v) => v.id === tag.groupId)?.definition;
  return group?.kind === "tag_group" ? `${group.name}: ${tag.name}` : tag.name;
}
