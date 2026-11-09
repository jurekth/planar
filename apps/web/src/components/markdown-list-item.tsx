import { Children, cloneElement, isValidElement, type ReactNode } from "react";
import type { Components } from "react-markdown";
function textContent(children: ReactNode): string {
  return Children.toArray(children)
    .map((child) =>
      typeof child === "string" || typeof child === "number"
        ? String(child)
        : isValidElement<{ children?: ReactNode }>(child)
          ? textContent(child.props.children)
          : "",
    )
    .join("")
    .trim();
}
/** GFM task checkboxes are read-only, but still need the adjacent task name. */
export const MarkdownListItem: Components["li"] = ({
  children,
  node: _node,
  ...props
}) => {
  const label = textContent(children);
  return (
    <li {...props}>
      {Children.map(children, (child) =>
        isValidElement<{ "aria-label"?: string }>(child) &&
        child.type === "input"
          ? cloneElement(child, { "aria-label": label || "Task" })
          : child,
      )}
    </li>
  );
};
