import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { MoonIcon, SunIcon } from "@newfront/ui/components/icons";
import {
  Switch,
  Toggle,
  ToggleGroup,
} from "@newfront/ui/components/primitives";
import { SettingsGroup, SettingsPage, SettingsRow } from "@/features/workspace";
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
    <SettingsPage title="Preferences">
      <SettingsGroup title="Appearance">
        <SettingsRow
          label="Interface theme"
          description="Applies on this device."
        >
          <ToggleGroup
            className="settings-segmented"
            value={[light ? "light" : "dark"]}
            onValueChange={(values) => {
              if (values[0]) theme(values[0] === "light");
            }}
            aria-label="Interface theme"
          >
            <Toggle value="light">
              <SunIcon size={14} />
              Light
            </Toggle>
            <Toggle value="dark">
              <MoonIcon size={14} />
              Dark
            </Toggle>
          </ToggleGroup>
        </SettingsRow>
        <SettingsRow
          label={<label htmlFor="reduce-motion">Reduce motion</label>}
          description="Also follows your system setting."
        >
          <Switch.Root
            id="reduce-motion"
            checked={reduced}
            onCheckedChange={motion}
          >
            <Switch.Thumb />
          </Switch.Root>
        </SettingsRow>
      </SettingsGroup>
      <SettingsGroup title="Keyboard shortcuts">
        {[
          ["Search and commands", ["Ctrl", "K"]],
          ["Toggle sidebar", ["Ctrl", "\\"]],
          ["Close dialog or menu", ["Esc"]],
          ["Navigate commands", ["↑", "↓"]],
          ["Open command", ["Enter"]],
          ["Move focus", ["Tab"]],
          ["Navigate attention requests", ["J", "K"]],
        ].map(([label, keys]) => (
          <SettingsRow key={label as string} label={label}>
            <span className="settings-kbd">
              {(keys as string[]).map((key) => (
                <kbd key={key}>{key}</kbd>
              ))}
            </span>
          </SettingsRow>
        ))}
      </SettingsGroup>
    </SettingsPage>
  );
}
