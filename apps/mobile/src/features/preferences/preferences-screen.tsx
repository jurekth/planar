import { ageMethods } from "@newfront/data/biological-age";
import { describeDetails } from "@newfront/data/body";
import {
  useBilling,
  useManageBilling,
  useStartCheckout,
} from "@newfront/data/billing";
import { formatDay } from "@newfront/data/days";
import { useProfile, useSaveTheme } from "@newfront/data/profile";
import {
  extrasPriceAnnual,
  themeOption,
  themeOptions,
  type ThemeId,
} from "@newfront/domain";
import { LockIcon } from "@newfront/ui/components/icons";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Button, Chip, Problem, Switch } from "../../components/controls";
import { Screen } from "../../components/screen";
import { Sheet } from "../../components/sheet";
import { Text } from "../../components/text";
import { toast } from "../../components/toast";
import { tick } from "../../lib/haptics";
import { reduceMotion, useMotionChoice } from "../../lib/motion";
import { chooseTheme, useThemeName } from "../../lib/theme";
import { AgeMethodEditor } from "../health/biological-age";
import { DetailsEditor } from "../health/body";
import { Setting, SettingsGroup } from "./settings";

export function PreferencesScreen() {
  const theme = useThemeName();
  const still = useMotionChoice();
  const billing = useBilling();
  const hasExtras = billing.data?.active ?? false;
  const [upgradeTheme, setUpgradeTheme] = useState<ThemeId | null | undefined>(
    undefined,
  );
  const saveTheme = useSaveTheme((message) => toast(message));
  const manage = useManageBilling({
    onUrl: (url) => {
      void WebBrowser.openBrowserAsync(url).then(() => void billing.refetch());
    },
    onCanceled: () => {
      toast("Optional Extras canceled.");
    },
  });

  function selectTheme(id: ThemeId, paid: boolean) {
    if (id === theme) return;
    tick();
    if (paid && !hasExtras) {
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

  const renewsDay = billing.data?.renewsAt
    ? formatDay(billing.data.renewsAt.slice(0, 10))
    : null;

  return (
    <Screen>
      <SettingsGroup title="Profile">
        <DetailsRow />
        <AgeMethodRow />
      </SettingsGroup>
      <SettingsGroup title="Appearance">
        <Setting
          label="Theme"
          note={
            hasExtras
              ? undefined
              : "Light and Dark are free. Others require Optional Extras."
          }
        >
          <View style={styles.themes}>
            {themeOptions.map((option) => {
              const selected = theme === option.id;
              const locked = option.paid && !hasExtras;
              return (
                <Chip
                  key={option.id}
                  label={option.label}
                  icon={locked ? LockIcon : undefined}
                  selected={selected}
                  accessibilityLabel={
                    locked
                      ? `${option.label} theme, Optional Extras`
                      : `${option.label} theme`
                  }
                  onPress={() => selectTheme(option.id, option.paid)}
                />
              );
            })}
          </View>
        </Setting>
        <Setting beside label="Reduce motion">
          <Switch label="Reduce motion" value={still} onChange={reduceMotion} />
        </Setting>
      </SettingsGroup>
      <SettingsGroup title="Plan">
        <Setting
          beside
          label={
            billing.isPending
              ? "Loading plan…"
              : hasExtras
                ? `Optional Extras · $${extrasPriceAnnual}/year`
                : "Planar · Free"
          }
          failed={Boolean((billing.isError && !billing.data) || manage.error)}
          note={
            billing.isError && !billing.data
              ? "Couldn’t load your plan."
              : manage.error
                ? manage.error
                : hasExtras
                  ? billing.data?.canceled
                    ? `Active until ${renewsDay}.`
                    : `Renews on ${renewsDay}.`
                  : `Unlock OLED, Paper, Midnight and Forest themes for $${extrasPriceAnnual}/year.`
          }
        >
          {billing.isError && !billing.data ? (
            <Button
              size="small"
              variant="secondary"
              label="Try again"
              onPress={() => void billing.refetch()}
            />
          ) : hasExtras ? (
            <Button
              size="small"
              variant="secondary"
              label={
                manage.pending
                  ? "Updating…"
                  : billing.data?.provider === "stripe"
                    ? "Manage"
                    : "Cancel"
              }
              disabled={
                manage.pending || billing.data?.provider === "unavailable"
              }
              onPress={manage.manage}
            />
          ) : (
            <Button
              size="small"
              label={`$${extrasPriceAnnual}/yr`}
              accessibilityLabel={`Upgrade to Optional Extras for $${extrasPriceAnnual} per year`}
              disabled={billing.isPending}
              onPress={() => setUpgradeTheme(null)}
            />
          )}
        </Setting>
      </SettingsGroup>
      {upgradeTheme !== undefined && (
        <ExtrasSheet
          requestedTheme={upgradeTheme}
          provider={billing.data?.provider}
          onUnlocked={handleUnlocked}
          onRefresh={() => void billing.refetch()}
          onClose={() => setUpgradeTheme(undefined)}
        />
      )}
    </Screen>
  );
}

function ExtrasSheet({
  requestedTheme,
  provider,
  onUnlocked,
  onRefresh,
  onClose,
}: {
  requestedTheme: ThemeId | null;
  provider: "stripe" | "local" | "unavailable" | undefined;
  onUnlocked: (theme: ThemeId | null) => void;
  onRefresh: () => void;
  onClose: () => void;
}) {
  const checkout = useStartCheckout({
    onUrl: (url) => {
      void WebBrowser.openBrowserAsync(url).then(() => {
        onRefresh();
        onClose();
      });
    },
    onActivated: () => {
      onUnlocked(requestedTheme);
      onClose();
    },
  });
  const label = requestedTheme ? themeOption(requestedTheme).label : null;
  const unavailable = provider === "unavailable";
  return (
    <Sheet
      title={label ? `Unlock ${label} theme` : "Optional Extras"}
      fixed={checkout.pending}
      onClose={onClose}
      footer={
        <>
          {checkout.error && <Problem>{checkout.error}</Problem>}
          <View style={styles.sheetActions}>
            <View style={styles.fill}>
              <Button
                variant="secondary"
                label="Not now"
                disabled={checkout.pending}
                onPress={onClose}
              />
            </View>
            <View style={styles.fill}>
              <Button
                label={
                  checkout.pending
                    ? "Opening…"
                    : `Upgrade · $${extrasPriceAnnual}/yr`
                }
                disabled={checkout.pending || unavailable}
                onPress={checkout.start}
              />
            </View>
          </View>
        </>
      }
    >
      <Text weight="semibold" size="body">
        ${extrasPriceAnnual} per year · cancel anytime
      </Text>
      <Text tone="muted">
        Unlocks OLED, Paper, Midnight and Forest themes, extra focus sounds,
        scheduled encrypted backups and printable reviews.
      </Text>
      <Text size="mini" tone="muted">
        Core tracking, health sync, insights and export stay free forever.
        {provider === "local" &&
          " Local development mode activates immediately."}
        {unavailable && " Billing is not configured on this server yet."}
      </Text>
    </Sheet>
  );
}

function DetailsRow() {
  const profile = useProfile();
  const [editing, setEditing] = useState(false);
  const details = profile.data && describeDetails(profile.data);
  const failed = profile.isError && !profile.data;
  return (
    <Setting
      beside
      label="Personal details"
      failed={failed}
      note={
        failed
          ? "Couldn’t load your details."
          : details || "Birth date, sex and height."
      }
    >
      <Button
        size="small"
        variant="secondary"
        label={failed ? "Try again" : details ? "Edit" : "Add"}
        accessibilityLabel={
          failed ? undefined : `${details ? "Edit" : "Add"} personal details`
        }
        disabled={profile.isPending}
        onPress={() =>
          profile.data ? setEditing(true) : void profile.refetch()
        }
      />
      {editing && <DetailsEditor onClose={() => setEditing(false)} />}
    </Setting>
  );
}

function AgeMethodRow() {
  const method = useProfile().data?.ageMethod;
  const [editing, setEditing] = useState(false);
  return (
    <Setting
      beside
      label="Biological age method"
      note={method && ageMethods[method].label}
    >
      <Button
        size="small"
        variant="secondary"
        label="Change"
        accessibilityLabel="Change biological age method"
        disabled={!method}
        onPress={() => setEditing(true)}
      />
      {editing && <AgeMethodEditor onClose={() => setEditing(false)} />}
    </Setting>
  );
}

const styles = StyleSheet.create({
  themes: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  sheetActions: {
    flexDirection: "row",
    gap: 8,
  },
  fill: {
    flex: 1,
  },
});
