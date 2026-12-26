import type { ReactNode } from "react";
import "./settings.css";
/** A settings page: centred column with a single page title. */
export function SettingsPage({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section aria-label={title}>
      <div className="settings-column">
        <h1 className="settings-title">{title}</h1>
        {children}
      </div>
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
      <div className="panel settings-card">{children}</div>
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
