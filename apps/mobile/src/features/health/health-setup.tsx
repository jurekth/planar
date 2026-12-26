import { useDisplayPreference } from "@newfront/data/display-preference";
import { useHealth } from "@newfront/data/health";
import { CloseIcon, HeartIcon } from "@newfront/ui/components/icons";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Button, IconButton } from "../../components/controls";
import { Icon, type IconSource } from "../../components/icon";
import { Panel } from "../../components/panel";
import { Screen } from "../../components/screen";
import { Heading, Text } from "../../components/text";
import { useNavigation } from "../../lib/navigation";
import { useTheme } from "../../lib/theme";
import {
  GoogleHealthButton,
  GoogleHealthNote,
  useGoogleHealth,
} from "../connections/google-health";

/** Stands in for a health screen until there are readings. */
export function HealthEmpty({
  art,
  title,
  description,
}: {
  art: ReactNode;
  title: string;
  description: string;
}) {
  const { open } = useNavigation();
  const google = useGoogleHealth();
  const connected = useHealth().data?.connection?.provider === "google";
  return (
    <Screen>
      <View style={styles.empty}>
        {art}
        <Heading size="title" align="center" style={styles.title}>
          {title}
        </Heading>
        <GoogleHealthNote google={google} align="center">
          {connected
            ? "Google Health had no readings. Check its app, then sync again."
            : description}
        </GoogleHealthNote>
        <View style={styles.action}>
          {google.available ? (
            <GoogleHealthButton google={google} />
          ) : (
            <Button
              variant="secondary"
              label="Open connections"
              onPress={() => open("/connections")}
            />
          )}
        </View>
      </View>
    </Screen>
  );
}

/** Something to set up: what it brings, with the action that does it. */
export function SetupPanel({
  icon,
  color,
  title,
  note,
  children,
}: {
  icon: IconSource;
  color: string;
  title: string;
  note: ReactNode;
  children: ReactNode;
}) {
  const theme = useTheme();
  return (
    <Panel style={styles.setup}>
      <View style={[styles.source, { backgroundColor: color }]}>
        <Icon of={icon} size={19} color={theme.background} />
      </View>
      <View style={styles.fill}>
        <Text weight="semibold">{title}</Text>
        {note}
      </View>
      {children}
    </Panel>
  );
}

/** Takes the place of the dashboard's scores until health data is connected or declined. */
export function HealthOffer() {
  const { hues } = useTheme();
  const google = useGoogleHealth();
  const [declined, setDeclined] = useDisplayPreference("health-offer");
  if (!google.available || declined) return null;
  return (
    <SetupPanel
      icon={HeartIcon}
      color={hues.pink}
      title="Google Health"
      note={
        <GoogleHealthNote google={google}>
          Add your sleep, steps and workouts
        </GoogleHealthNote>
      }
    >
      <View style={styles.offer}>
        <GoogleHealthButton google={google} label="Connect" size="small" />
        <IconButton
          label="Don’t show again"
          icon={CloseIcon}
          size={16}
          disabled={google.pending}
          onPress={() => setDeclined("declined")}
        />
      </View>
    </SetupPanel>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  empty: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    paddingVertical: 24,
  },
  title: { marginTop: 12 },
  action: { marginTop: 14 },
  setup: { flexGrow: 0, flexDirection: "row", alignItems: "center" },
  source: {
    width: 38,
    height: 38,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  offer: { flexDirection: "row", alignItems: "center", marginRight: -8 },
});
