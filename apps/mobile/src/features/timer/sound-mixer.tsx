import {
  soundGroups,
  sounds,
  type SoundMix,
} from "@newfront/data/timer-sounds";
import { SoundIcon } from "@newfront/ui/components/icons";
import { ActivityIndicator, Pressable, StyleSheet, View } from "react-native";
import { Slider } from "../../components/amount";
import { Icon } from "../../components/icon";
import { Panel } from "../../components/panel";
import { Text } from "../../components/text";
import { soft } from "../../components/figures";
import { useTheme } from "../../lib/theme";

/** What plays behind the timer. A volume appears once there is something to turn down. */
export function SoundMixer({ mix, color }: { mix: SoundMix; color: string }) {
  const theme = useTheme();
  return soundGroups.map(({ id: group, label }) => {
    const members = sounds.filter((sound) => sound.group === group);
    const volume = mix.volume[group];
    const silent = !members.some(({ id }) => mix.chosen.includes(id));
    return (
      <Panel
        key={group}
        title={label}
        style={styles.panel}
        aside={
          // Keeps its place while silent, so nothing moves when a sound starts.
          <View
            style={[styles.volume, silent && styles.hidden]}
            pointerEvents={silent ? "none" : "auto"}
            importantForAccessibility={silent ? "no-hide-descendants" : "auto"}
          >
            <Icon of={SoundIcon} size={16} color={theme.muted} />
            <View style={styles.fill}>
              <Slider
                label={`${label} volume`}
                value={volume.value}
                onChange={volume.set}
                max={100}
                step={5}
                text={(value) => `${value}%`}
                color={color}
              />
            </View>
          </View>
        }
      >
        <View style={styles.choices}>
          {members.map(({ id, name, icon }) => {
            const chosen = mix.chosen.includes(id);
            const busy = chosen && mix.loading === id;
            return (
              <Pressable
                key={id}
                accessibilityRole="togglebutton"
                accessibilityLabel={name}
                accessibilityState={{ checked: chosen, busy }}
                onPress={() => mix.toggle(id)}
                style={({ pressed }) => [
                  styles.choice,
                  (chosen || pressed) && {
                    backgroundColor: chosen ? soft(color) : theme.pressed,
                  },
                ]}
              >
                {busy ? (
                  <ActivityIndicator size={22} color={color} />
                ) : (
                  <Icon
                    of={icon}
                    size={22}
                    color={chosen ? color : theme.muted}
                  />
                )}
                <Text
                  size="mini"
                  weight="medium"
                  numberOfLines={1}
                  tone={chosen ? "foreground" : "muted"}
                >
                  {name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Panel>
    );
  });
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  panel: { flexGrow: 0, gap: 4 },
  volume: {
    flexDirection: "row",
    alignItems: "center",
    gap: 16,
    width: 176,
    paddingRight: 12,
  },
  hidden: { opacity: 0 },
  choices: { flexDirection: "row", gap: 4, marginHorizontal: -6 },
  choice: {
    flex: 1,
    alignItems: "center",
    gap: 6,
    paddingVertical: 10,
    borderRadius: 14,
  },
});
