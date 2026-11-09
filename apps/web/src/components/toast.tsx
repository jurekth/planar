import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
export function toast(message: string) {
  window.dispatchEvent(new CustomEvent("ayumi-toast", { detail: message }));
}
export function ToastRegion() {
  const [message, setMessage] = useState("");
  useEffect(() => {
    let timeout: ReturnType<typeof setTimeout>;
    const show = (event: Event) => {
      setMessage((event as CustomEvent<string>).detail);
      clearTimeout(timeout);
      timeout = setTimeout(() => setMessage(""), 4000);
    };
    window.addEventListener("ayumi-toast", show);
    return () => {
      clearTimeout(timeout);
      window.removeEventListener("ayumi-toast", show);
    };
  }, []);
  return (
    <div className="toast-region" role="status" aria-live="polite">
      {message && (
        <div className="app-toast">
          <Check className="size-4 text-status-verified" />
          <span>{message}</span>
          <button
            className="icon-button"
            aria-label="Dismiss notification"
            onClick={() => setMessage("")}
          >
            <X />
          </button>
        </div>
      )}
    </div>
  );
}
