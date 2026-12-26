import { useHealth } from "@newfront/data/health";
import { useSources } from "@newfront/data/health-source";
import { ActivityIcon, HeartIcon } from "@newfront/ui/components/icons";
import type { ReactNode } from "react";
import { StyleSheet, View } from "react-native";
import { Button } from "../../components/controls";
import type { IconSource } from "../../components/icon";
import { Loaded, Screen } from "../../components/screen";
import { Setting, SettingsGroup } from "../preferences/settings";
import { ExportRow } from "./export-row";
import { GoogleHealthButton, useGoogleHealth } from "./google-health";

export function ConnectionsScreen() {
  const query = useHealth();
  const access = useGoogleHealth();
  const { google, demo, pending } = useSources(access);
  return (
    <Screen>
      <Loaded label="connections" query={query}>
        {() => (
          <>
            <SettingsGroup title="Health sources">
              {google && (
                <Source source={google} icon={ActivityIcon} pending={pending}>
                  <GoogleHealthButton
                    google={access}
                    label="Connect"
                    size="small"
                    variant="secondary"
                    disabled={pending}
                  />
                </Source>
              )}
              {demo && (
                <Source source={demo} icon={HeartIcon} pending={pending}>
                  <Button
                    size="small"
                    variant="secondary"
                    label={demo.action.label}
                    disabled={pending}
                    onPress={demo.action.run}
                  />
                </Source>
              )}
            </SettingsGroup>
            <SettingsGroup title="Your data">
              <ExportRow />
            </SettingsGroup>
          </>
        )}
      </Loaded>
    </Screen>
  );
}

function Source({
  source,
  pending,
  icon,
  children,
}: {
  source: {
    label: string;
    failure?: string;
    status?: string;
    description: string;
    connected: boolean;
    disconnecting: boolean;
    disconnect: () => void;
  };
  icon: IconSource;
  pending: boolean;
  children: ReactNode;
}) {
  return (
    <Setting
      icon={icon}
      label={source.label}
      note={source.failure ?? source.status ?? source.description}
      failed={!!source.failure}
    >
      <View style={styles.actions}>
        {children}
        {source.connected && (
          <Button
            size="small"
            variant="plain"
            label={source.disconnecting ? "Disconnecting…" : "Disconnect"}
            disabled={pending}
            onPress={source.disconnect}
          />
        )}
      </View>
    </Setting>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: "row", gap: 8 },
});
