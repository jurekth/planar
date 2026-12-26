import { Toast } from "@base-ui/react/toast";
import { BellIcon, CheckIcon, CloseIcon } from "./icons";
const manager = Toast.createToastManager();
export function toast(message: string) {
  manager.add({ title: message, timeout: 4000 });
}
/** Announces something that needs attention soon, so it stays longer. */
export function remind(message: string) {
  manager.add({ title: message, type: "reminder", timeout: 15_000 });
}
let lastUndo: string | undefined;
/** Offers to take back the latest change, in place of the one before it. */
export function undoable(message: string, undo: () => void) {
  if (lastUndo) manager.close(lastUndo);
  const id = manager.add({
    title: message,
    timeout: 8000,
    actionProps: {
      children: "Undo",
      onClick: () => {
        manager.close(id);
        undo();
      },
    },
  });
  lastUndo = id;
}
function Toasts() {
  const { toasts } = Toast.useToastManager();
  return (
    <Toast.Portal>
      <Toast.Viewport className="toast-region">
        {toasts.map((item) => (
          <Toast.Root key={item.id} toast={item} className="app-toast">
            <Toast.Content className="ui-toast-content">
              {item.type === "reminder" ? (
                <BellIcon size={16} />
              ) : (
                <CheckIcon size={16} />
              )}
              <Toast.Title />
              <Toast.Action className="ui-toast-action" />
              <Toast.Close className="icon-button" aria-label="Dismiss">
                <CloseIcon size={14} />
              </Toast.Close>
            </Toast.Content>
          </Toast.Root>
        ))}
      </Toast.Viewport>
    </Toast.Portal>
  );
}
export function ToastRegion() {
  return (
    <Toast.Provider toastManager={manager} limit={3}>
      <Toasts />
    </Toast.Provider>
  );
}
