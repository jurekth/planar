import { Toast } from "@base-ui/react/toast";
import { Check, X } from "lucide-react";
const manager = Toast.createToastManager();
export function toast(message: string) {
  manager.add({ title: message, timeout: 4000 });
}
function Notifications() {
  const { toasts } = Toast.useToastManager();
  return (
    <Toast.Portal>
      <Toast.Viewport className="toast-region">
        {toasts.map((item) => (
          <Toast.Root key={item.id} toast={item} className="app-toast">
            <Toast.Content className="ui-toast-content">
              <Check size={16} />
              <Toast.Title />
              <Toast.Close
                className="icon-button"
                aria-label="Dismiss notification"
              >
                <X size={14} />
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
      <Notifications />
    </Toast.Provider>
  );
}
