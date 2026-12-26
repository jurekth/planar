import type { Activity, Change } from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { Dialog } from "@newfront/ui/components/dialog";
import { activityIcon } from "@newfront/data/activity-icon";

/** Activities no longer tracked, to bring back. */
export function ArchivedDialog({
  items,
  pending,
  error,
  onSave,
  onClose,
}: {
  items: Activity[];
  pending: boolean;
  error: string | null;
  onSave: (change: Change) => void;
  onClose: () => void;
}) {
  return (
    <Dialog
      title="Archived habits"
      size="sm"
      pending={pending}
      onClose={onClose}
    >
      <div className="archived">
        <ul>
          {items.map((item) => {
            const Icon = activityIcon(item);
            return (
              <li key={item.id}>
                <Icon />
                <span className="truncate">{item.name}</span>
                <Button
                  size="sm"
                  variant="secondary"
                  aria-label={`Restore ${item.name}`}
                  disabled={pending}
                  onClick={() =>
                    onSave({
                      previous: item,
                      next: { ...item, archived: false },
                    })
                  }
                >
                  Restore
                </Button>
              </li>
            );
          })}
        </ul>
        {error && (
          <p role="alert" className="tracker-error">
            {error}
          </p>
        )}
      </div>
    </Dialog>
  );
}
