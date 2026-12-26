import { useRef, useState } from "react";
import type { Notification } from "@newfront/domain";
import { Button, IconButton } from "@newfront/ui/components/button";
import { BellIcon } from "@newfront/ui/components/icons";
import { Popover } from "@newfront/ui/components/primitives";
import { describe, useNotifications } from "@newfront/data/notifications";
import { useOpenTarget } from "@/lib/open-target";
import "./notifications.css";

export function NotificationBell() {
  const openTarget = useOpenTarget();
  const [open, setOpen] = useState(false);
  const { now, items, unread, mark, unsaved, error, retry } =
    useNotifications();
  const count = unread.length;
  const list = useRef<HTMLUListElement>(null);
  function show(item: Notification) {
    if (unread.includes(item)) mark([item]);
    setOpen(false);
    openTarget(describe(item, now).target);
  }
  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger
        render={
          <IconButton
            className="notification-bell"
            label={count ? `Notifications, ${count} new` : "Notifications"}
          />
        }
      >
        <BellIcon />
        {count > 0 && (
          <span className="notification-count" aria-hidden="true">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Positioner align="start" sideOffset={6} collisionPadding={12}>
          <Popover.Popup
            className="notifications"
            // Not "Mark all read", which Enter would press by accident.
            initialFocus={() => list.current?.querySelector("button") ?? true}
          >
            <header>
              <Popover.Title>Notifications</Popover.Title>
              {count > 0 && (
                <Button size="xs" variant="ghost" onClick={() => mark(unread)}>
                  Mark all read
                </Button>
              )}
            </header>
            {unsaved && (
              <p role="alert" className="tracker-error">
                Couldn’t mark as read. Try again.
              </p>
            )}
            {items?.length ? (
              <ul ref={list}>
                {items.map((item) => {
                  const { icon: Icon, title, detail } = describe(item, now);
                  const isNew = unread.includes(item);
                  return (
                    <li key={item.key}>
                      <button
                        type="button"
                        data-new={isNew || undefined}
                        onClick={() => show(item)}
                      >
                        <Icon />
                        <span>
                          <strong>{title}</strong>
                          <small>{detail}</small>
                        </span>
                        {isNew && <i role="img" aria-label="New" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : error ? (
              <div className="notifications-state" role="alert">
                Couldn’t load notifications.
                <Button size="sm" variant="secondary" onClick={retry}>
                  Try again
                </Button>
              </div>
            ) : (
              <p className="notifications-state" role="status">
                {items ? "Nothing right now" : "Loading…"}
              </p>
            )}
          </Popover.Popup>
        </Popover.Positioner>
      </Popover.Portal>
    </Popover.Root>
  );
}
