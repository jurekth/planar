import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import {
  Switch,
  Tabs,
  Toggle,
  ToggleGroup,
} from "@newfront/ui/components/primitives";
import { ViewHeader } from "@/components/view-layout";
export const Route = createFileRoute("/_authenticated/preferences")({
  component: Preferences,
});
function Preferences() {
  const [light, setLight] = useState(
      () => localStorage.getItem("ayumi-theme") !== "dark",
    ),
    [reduced, setReduced] = useState(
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
      <ViewHeader title="Preferences" />
      <Tabs.Root defaultValue="appearance">
        <Tabs.List className="preference-tabs" aria-label="Preference sections">
          <Tabs.Tab value="appearance">Appearance</Tabs.Tab>
          <Tabs.Tab value="shortcuts">Keyboard shortcuts</Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="appearance" className="settings-content">
          <h2>Appearance</h2>
          <p>Choose how Ayumi looks on this device.</p>
          <ToggleGroup
            className="theme-previews"
            value={[light ? "light" : "dark"]}
            onValueChange={(values) => {
              if (values[0]) theme(values[0] === "light");
            }}
            aria-label="Interface theme"
          >
            <Toggle value="light">
              <Sun size={18} />
              Light
            </Toggle>
            <Toggle value="dark">
              <Moon size={18} />
              Dark
            </Toggle>
          </ToggleGroup>
          <div className="settings-row">
            <div>
              <label htmlFor="reduce-motion">Reduce motion</label>
              <p>Also respects your operating system preference.</p>
            </div>
            <Switch.Root
              id="reduce-motion"
              checked={reduced}
              onCheckedChange={motion}
            >
              <Switch.Thumb />
            </Switch.Root>
          </div>
        </Tabs.Panel>
        <Tabs.Panel value="shortcuts" className="settings-content">
          <h2>Keyboard shortcuts</h2>
          {[
            ["Search and commands", "Ctrl / Cmd K"],
            ["Toggle sidebar", "Ctrl / Cmd \\"],
            ["Close dialog or menu", "Esc"],
            ["Navigate commands", "↑ ↓"],
            ["Open command", "Enter"],
            ["Move focus", "Tab / Shift Tab"],
            ["Navigate attention requests", "J / K or ↑ ↓"],
          ].map(([label, key]) => (
            <div className="settings-row" key={label}>
              <span>{label}</span>
              <kbd>{key}</kbd>
            </div>
          ))}
        </Tabs.Panel>
      </Tabs.Root>
    </section>
  );
}
