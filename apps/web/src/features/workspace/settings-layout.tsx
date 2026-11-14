import type { ReactNode } from "react";
import { ViewHeader } from "@/components/view-layout";
import "./settings.css";
/** A settings page: Linear's centred column under the page header. */
export function SettingsPage({
  title,
  breadcrumb = "Settings",
  children,
}: {
  title: string;
  breadcrumb?: ReactNode;
  children: ReactNode;
}) {
  return (
    <section>
      <ViewHeader title={title} breadcrumb={breadcrumb} />
      <div className="settings-column">{children}</div>
    </section>
  );
}
/** A titled group of rows inside one rounded card. */
export function SettingsGroup({
  title,
  description,
  children,
  actions,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <section className="settings-group">
      <header className="settings-group-header">
        <div>
          <h2>{title}</h2>
          {description && <p>{description}</p>}
        </div>
        {actions}
      </header>
      <div className="settings-card">{children}</div>
    </section>
  );
}
/** Label and optional description on the left, the control on the right. */
export function SettingsRow({
  label,
  description,
  children,
  start,
}: {
  label: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  start?: ReactNode;
}) {
  return (
    <div className="settings-item">
      {start}
      <div className="settings-item-text">
        <div className="settings-item-label">{label}</div>
        {description && <div className="settings-item-note">{description}</div>}
      </div>
      {children && <div className="settings-item-control">{children}</div>}
    </div>
  );
}
