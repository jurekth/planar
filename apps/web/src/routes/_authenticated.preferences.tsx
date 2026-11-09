import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { Switch } from "@base-ui/react/switch";
import { ViewHeader } from "@/components/view-layout";
export const Route = createFileRoute("/_authenticated/preferences")({
  component: Preferences,
});
function Preferences() {
  const [section, setSection] = useState("appearance");
  const [light, setLight] = useState(
    () => localStorage.getItem("ayumi-theme") !== "dark",
  );
  const [reduced, setReduced] = useState(
    () => localStorage.getItem("ayumi-reduced-motion") === "true",
  );
  useEffect(() => {
    const sync = () => setLight(localStorage.getItem("ayumi-theme") !== "dark");
    window.addEventListener("ayumi-theme-changed", sync);
    return () => window.removeEventListener("ayumi-theme-changed", sync);
  }, []);
  function theme(value: boolean) {
    setLight(value);
    window.dispatchEvent(
      new CustomEvent("ayumi-appearance", { detail: value }),
    );
  }
  function motion(value: boolean) {
    setReduced(value);
    localStorage.setItem("ayumi-reduced-motion", String(value));
    document.documentElement.toggleAttribute("data-reduced-motion", value);
  }
  return (
    <section>
      <ViewHeader title="Preferences" subtitle="This browser" />
      <div className="settings-layout">
        <nav aria-label="Preference sections">
          <p className="menu-label">Personal</p>
          <button
            className="sidebar-link"
            aria-current={section === "appearance" ? "page" : undefined}
            onClick={() => setSection("appearance")}
          >
            Appearance
          </button>
          <button
            className="sidebar-link"
            aria-current={section === "shortcuts" ? "page" : undefined}
            onClick={() => setSection("shortcuts")}
          >
            Keyboard shortcuts
          </button>
        </nav>
        <div className="settings-content">
          {section === "appearance" ? (
            <>
              <h2>Appearance</h2>
              <p>Choose how Ayumi looks on this device.</p>
              <div className="settings-row">
                <div>
                  <label htmlFor="appearance-theme">Interface theme</label>
                  <p>Saved in this browser.</p>
                </div>
                <select
                  id="appearance-theme"
                  value={light ? "light" : "dark"}
                  onChange={(e) => theme(e.target.value === "light")}
                >
                  <option value="dark">Dark</option>
                  <option value="light">Light</option>
                </select>
              </div>
              <div className="theme-previews">
                <button
                  className={!light ? "selected" : ""}
                  aria-label="Use dark theme"
                  aria-pressed={!light}
                  onClick={() => theme(false)}
                >
                  <Moon />
                  Dark
                </button>
                <button
                  className={light ? "selected" : ""}
                  aria-label="Use light theme"
                  aria-pressed={light}
                  onClick={() => theme(true)}
                >
                  <Sun />
                  Light
                </button>
              </div>
              <div className="settings-row">
                <div>
                  <label htmlFor="reduce-motion">Reduce motion</label>
                  <p>Also respects your operating system preference.</p>
                </div>
                <Switch.Root
                  id="reduce-motion"
                  className="app-switch"
                  checked={reduced}
                  onCheckedChange={motion}
                >
                  <Switch.Thumb />
                </Switch.Root>
              </div>
            </>
          ) : (
            <>
              <h2>Keyboard shortcuts</h2>
              <p>Move through your workspace without leaving the keyboard.</p>
              {[
                ["Search and commands", "Ctrl / Cmd K"],
                ["Toggle sidebar", "Ctrl / Cmd \\"],
                ["Close dialog or menu", "Esc"],
                ["Navigate commands", "↑ ↓"],
                ["Open command", "Enter"],
                ["Move focus", "Tab / Shift Tab"],
              ].map(([label, key]) => (
                <div className="settings-row" key={label}>
                  <span>{label}</span>
                  <kbd>{key}</kbd>
                </div>
              ))}
            </>
          )}
        </div>
      </div>
    </section>
  );
}
