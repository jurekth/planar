import { useSource } from "@newfront/data/health-source";
import { HabitsIcon, HeartIcon } from "@newfront/ui/components/icons";
import { StyleSheet, View } from "react-native";
import { Button } from "../../components/controls";
import { Screen } from "../../components/screen";
import { Heading, Text } from "../../components/text";
import { useNavigation } from "../../lib/navigation";
import { useTheme } from "../../lib/theme";
import {
  GoogleHealthButton,
  GoogleHealthNote,
  useGoogleHealth,
} from "../connections/google-health";
import { SetupPanel } from "../health/health-setup";
import { WelcomeArt } from "../../components/illustrations";

/** First use: the two ways to fill Planar, or sample data to look around in. */
export function Welcome() {
  const { hues } = useTheme();
  const { open } = useNavigation();
  const google = useGoogleHealth();
  const demo = useSource("demo");
  const pending = google.pending || demo.pending;
  return (
    <Screen>
      <View style={styles.welcome}>
        <View style={styles.art}>
          <WelcomeArt />
        </View>
        <View style={styles.words}>
          <Heading size="headline" align="center">
            Welcome to Planar
          </Heading>
          <Text tone="muted" align="center">
            Your days, health and habits in one private place.
          </Text>
        </View>
        {/* First, as Habits then leaves out what health data records. */}
        {google.available && (
          <SetupPanel
            icon={HeartIcon}
            color={hues.pink}
            title="Google Health"
            note={
              <GoogleHealthNote google={google}>
                Your last 90 days of sleep, steps and workouts
              </GoogleHealthNote>
            }
          >
            <GoogleHealthButton
              google={google}
              label="Connect"
              size="small"
              disabled={pending}
            />
          </SetupPanel>
        )}
        <SetupPanel
          icon={HabitsIcon}
          color={hues.green}
          title="Habits"
          note={
            <Text size="mini" tone="muted">
              What a device can’t track, such as reading
            </Text>
          }
        >
          <Button
            size="small"
            variant={google.available ? "secondary" : "primary"}
            label="Choose"
            onPress={() => open("/habits")}
          />
        </SetupPanel>
        <View style={styles.sample}>
          <Button
            variant="plain"
            disabled={pending}
            label={
              demo.syncing
                ? "Adding sample data…"
                : "Look around with sample data"
            }
            onPress={demo.sync}
          />
          <Text
            size="mini"
            tone={demo.failure ? "danger" : "muted"}
            align="center"
            accessibilityLiveRegion="polite"
          >
            {demo.failure ?? "You can remove it in Connections."}
          </Text>
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  welcome: { flexGrow: 1, justifyContent: "center", gap: 12 },
  art: { alignItems: "center" },
  words: { gap: 4, marginBottom: 12 },
  sample: { alignItems: "center", marginTop: 4 },
});
