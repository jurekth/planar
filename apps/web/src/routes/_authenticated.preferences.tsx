import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { z } from "zod";
import {
  extrasPriceAnnual,
  isPaidTheme,
  themeId,
  themeOption,
  themeOptions,
  type ThemeId,
} from "@newfront/domain";
import { Button } from "@newfront/ui/components/button";
import { Dialog } from "@newfront/ui/components/dialog";
import { CheckIcon, LockIcon } from "@newfront/ui/components/icons";
import { Disclosure, Switch } from "@newfront/ui/components/primitives";
import { Select } from "@newfront/ui/components/select";
import { ageMethods } from "@newfront/data/biological-age";
import { describeDetails } from "@newfront/data/body";
import {
  useBilling,
  useManageBilling,
  useStartCheckout,
} from "@newfront/data/billing";
import { formatDay } from "@newfront/data/days";
import { useProfile, useSaveTheme } from "@newfront/data/profile";
import { toast } from "@/components/toast";
import { AgeMethodEditor } from "@/features/wellness/biological-age";
import { DetailsEditor } from "@/features/wellness/body";
import { SettingsGroup, SettingsPage, SettingsRow } from "@/features/workspace";
import { chooseTheme, useTheme } from "@/lib/theme";

const billingReturn = z.object({
  billing: z.enum(["success", "canceled"]).optional(),
});

export const Route = createFileRoute("/_authenticated/preferences")({
  validateSearch: billingReturn,
  component: Preferences,
});

function DetailsRow() {
  const profile = useProfile();
  const [editing, setEditing] = useState(false);
  const details = profile.data && describeDetails(profile.data);
  return (
    <SettingsRow
      label="Personal details"
      description={
        profile.isError && !profile.data ? (
          <span role="alert">Couldn’t load your details.</span>
        ) : (
          details || "Birth date, sex and height."
        )
      }
    >
      <Button
        size="sm"
        variant="secondary"
        disabled={profile.isPending}
        onClick={() =>
          profile.data ? setEditing(true) : void profile.refetch()
        }
      >
        {profile.isError && !profile.data
          ? "Try again"
          : details
            ? "Edit"
            : "Add"}
      </Button>
      {editing && <DetailsEditor onClose={() => setEditing(false)} />}
    </SettingsRow>
  );
}

function AgeMethodRow() {
  const method = useProfile().data?.ageMethod;
  const [editing, setEditing] = useState(false);
  return (
    <SettingsRow
      label="Biological age method"
      description={method && ageMethods[method].label}
    >
      <Button
        size="sm"
        variant="secondary"
        disabled={!method}
        onClick={() => setEditing(true)}
      >
        Change
      </Button>
      {editing && <AgeMethodEditor onClose={() => setEditing(false)} />}
    </SettingsRow>
  );
}

function ExtrasDialog({
  requestedTheme,
  provider,
  onUnlocked,
  onClose,
}: {
  requestedTheme: ThemeId | null;
  provider: "stripe" | "local" | "unavailable" | undefined;
  onUnlocked: (theme: ThemeId | null) => void;
  onClose: () => void;
}) {
  const checkout = useStartCheckout({
    onUrl: (url) => {
      window.location.assign(url);
    },
    onActivated: () => {
      onUnlocked(requestedTheme);
      onClose();
    },
  });
  const label = requestedTheme ? themeOption(requestedTheme).label : null;
  const unavailable = provider === "unavailable";
  return (
    <Dialog
      title={label ? `Unlock ${label} theme` : "Optional Extras"}
      size="sm"
      pending={checkout.pending}
      onClose={onClose}
      footer={
        <>
          <Button
            variant="secondary"
            disabled={checkout.pending}
            onClick={onClose}
          >
            Not now
          </Button>
          <Button
            disabled={checkout.pending || unavailable}
            onClick={checkout.start}
          >
            {checkout.pending
              ? "Opening…"
              : `Upgrade · $${extrasPriceAnnual}/year`}
          </Button>
        </>
      }
    >
      <div className="extras-dialog">
        <div className="extras-price">
          <strong>${extrasPriceAnnual}</strong>
          <span>per year · cancel anytime</span>
        </div>
        <ul className="extras-list">
          <li>
            <CheckIcon size={15} />
            Additional themes: OLED, Paper, Midnight and Forest
          </li>
          <li>
            <CheckIcon size={15} />
            Extra focus sounds and music
          </li>
          <li>
            <CheckIcon size={15} />
            Scheduled encrypted backups and PDF reviews
          </li>
        </ul>
        <p className="extras-note">
          Core tracking stays free forever.
          {provider === "local" && " Local dev activates immediately."}
          {unavailable && " Billing is not configured on this server yet."}
        </p>
        {checkout.error && (
          <p role="alert" className="extras-error">
            {checkout.error}
          </p>
        )}
      </div>
    </Dialog>
  );
}

function Preferences() {
  const { billing: billingResult } = Route.useSearch();
  const theme = useTheme();
  const billing = useBilling();
  const hasExtras = billing.data?.active ?? false;
  const [upgradeTheme, setUpgradeTheme] = useState<ThemeId | null | undefined>(
    undefined,
  );
  const [reduced, setReduced] = useState(
    () => localStorage.getItem("planar-reduced-motion") === "true",
  );
  const saveTheme = useSaveTheme((message) => toast(message));
  const manage = useManageBilling({
    onUrl: (url) => {
      window.location.assign(url);
    },
    onCanceled: () => {
      toast("Optional Extras canceled. Switched back to free themes.");
    },
  });

  useEffect(() => {
    if (billingResult === "success") {
      void billing.refetch();
      toast("Optional Extras unlocked.");
    }
  }, [billingResult]);

  function selectTheme(id: ThemeId) {
    if (id === theme) return;
    if (isPaidTheme(id) && !hasExtras) {
      setUpgradeTheme(id);
      return;
    }
    chooseTheme(id);
    saveTheme.save(id);
  }

  function handleUnlocked(requested: ThemeId | null) {
    if (requested) {
      chooseTheme(requested);
      saveTheme.save(requested);
      toast(`Optional Extras unlocked. Using ${themeOption(requested).label}.`);
    } else {
      toast("Optional Extras unlocked.");
    }
  }

  function motion(value: boolean) {
    setReduced(value);
    localStorage.setItem("planar-reduced-motion", String(value));
    document.documentElement.toggleAttribute("data-reduced-motion", value);
  }

  const renewsDay = billing.data?.renewsAt
    ? formatDay(billing.data.renewsAt.slice(0, 10))
    : null;

  return (
    <SettingsPage title="Preferences">
      <SettingsGroup title="Profile">
        <DetailsRow />
        <AgeMethodRow />
      </SettingsGroup>
      <SettingsGroup title="Appearance">
        <SettingsRow
          label={<label htmlFor="theme">Theme</label>}
          description={
            !hasExtras && "OLED, Paper, Midnight and Forest require Extras."
          }
        >
          <Select
            id="theme"
            value={theme}
            options={themeOptions.map((option) => ({
              value: option.id,
              label: option.label,
              icon: option.paid && !hasExtras && <LockIcon size={12} />,
            }))}
            onValueChange={(value) => selectTheme(themeId.parse(value))}
          />
        </SettingsRow>
        <SettingsRow
          label={<label htmlFor="reduce-motion">Reduce motion</label>}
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
      <SettingsGroup title="Plan">
        <SettingsRow
          label={
            billing.isPending
              ? "Loading plan…"
              : hasExtras
                ? `Optional Extras · $${extrasPriceAnnual}/year`
                : "Planar · Free"
          }
          description={
            billing.isError && !billing.data ? (
              <span role="alert">Couldn’t load your plan.</span>
            ) : hasExtras ? (
              <>
                {billing.data?.canceled
                  ? `Active until ${renewsDay}.`
                  : `Renews on ${renewsDay}.`}
                {manage.error && (
                  <span role="alert" className="extras-error">
                    {" "}
                    {manage.error}
                  </span>
                )}
              </>
            ) : (
              "Core features are free. Extras unlock more themes."
            )
          }
        >
          {billing.isError && !billing.data ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => void billing.refetch()}
            >
              Try again
            </Button>
          ) : hasExtras ? (
            <Button
              size="sm"
              variant="secondary"
              disabled={
                manage.pending || billing.data?.provider === "unavailable"
              }
              onClick={manage.manage}
            >
              {manage.pending
                ? "Updating…"
                : billing.data?.provider === "stripe"
                  ? "Manage plan"
                  : "Cancel plan"}
            </Button>
          ) : (
            <Button
              size="sm"
              disabled={billing.isPending}
              onClick={() => setUpgradeTheme(null)}
            >
              Upgrade · ${extrasPriceAnnual}/year
            </Button>
          )}
        </SettingsRow>
      </SettingsGroup>
      <Disclosure title="Keyboard shortcuts">
        <div className="panel settings-card">
          {[
            ["Search", ["Ctrl", "K"]],
            ["Toggle sidebar", ["Ctrl", "\\"]],
            ["Navigate habits", ["←", "↑", "↓", "→"]],
            ["New event", ["N"]],
            ["Calendar view", ["D", "W", "M"]],
            ["Step calendar", ["←", "→"]],
            ["Today", ["T"]],
          ].map(([label, keys]) => (
            <SettingsRow key={label as string} label={label}>
              <span className="settings-kbd">
                {(keys as string[]).map((key) => (
                  <kbd key={key}>{key}</kbd>
                ))}
              </span>
            </SettingsRow>
          ))}
        </div>
      </Disclosure>
      {upgradeTheme !== undefined && (
        <ExtrasDialog
          requestedTheme={upgradeTheme}
          provider={billing.data?.provider}
          onUnlocked={handleUnlocked}
          onClose={() => setUpgradeTheme(undefined)}
        />
      )}
    </SettingsPage>
  );
}
