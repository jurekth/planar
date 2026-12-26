import {
  ageDifference,
  ageMethods,
  methodIds,
  plotAges,
  signedYears,
  useAgeStates,
  useBiologicalAge,
  wearableFactors,
  type AgeEstimate,
} from "@newfront/data/biological-age";
import { dayDate, shortDate } from "@newfront/data/days";
import { useProfileEditor } from "@newfront/data/profile";
import {
  biologicalAgeFrom,
  type AgeMethod,
  type BloodEstimate,
  type WearableEstimate,
} from "@newfront/domain";
import {
  CheckIcon,
  ChevronDownIcon,
  UserIcon,
} from "@newfront/ui/components/icons";
import { useState, type ReactNode } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { Button, Loading } from "../../components/controls";
import { Icon } from "../../components/icon";
import { Panel } from "../../components/panel";
import { Scrub } from "../../components/scrub";
import { Editor, Sheet } from "../../components/sheet";
import { Text } from "../../components/text";
import { useNavigation } from "../../lib/navigation";
import { faded, useTheme } from "../../lib/theme";
import { DetailsEditor } from "./body";

/** Chooses the one method in use, saying when each is the right one. */
export function AgeMethodEditor({ onClose }: { onClose: () => void }) {
  const theme = useTheme();
  const { profile, save, pending, error } = useProfileEditor(onClose);
  const states = useAgeStates();
  const [chosen, setChosen] = useState<AgeMethod>();
  const method = chosen ?? profile?.ageMethod;
  return (
    <Editor
      title="Biological age method"
      saveLabel="Use method"
      pending={pending}
      error={error}
      onClose={onClose}
      disabled={!method}
      onSubmit={() =>
        method === profile?.ageMethod ? onClose() : save({ ageMethod: method })
      }
    >
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel="Method"
        style={styles.methods}
      >
        {methodIds.map((id) => {
          const { label, summary } = ageMethods[id];
          const state = states[id];
          const selected = id === method;
          return (
            <Pressable
              key={id}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => setChosen(id)}
              style={[
                styles.method,
                {
                  borderColor: selected ? theme.foreground : theme.border,
                  backgroundColor: selected ? theme.control : "transparent",
                },
              ]}
            >
              <View style={styles.methodHead}>
                <Text size="body" weight="semibold" style={styles.fill}>
                  {label}
                </Text>
                {selected && (
                  <Icon of={CheckIcon} size={18} color={theme.foreground} />
                )}
              </View>
              <Text tone="muted">{summary}</Text>
              {state.kind === "missing" && (
                <Text size="mini" tone="muted">
                  {state.needs}
                </Text>
              )}
            </Pressable>
          );
        })}
      </View>
    </Editor>
  );
}

/** The latest estimate, or the one touched in the chart, over how it came about. */
function Estimates({
  estimates,
  latest,
  onDetails,
}: {
  estimates: AgeEstimate[];
  latest: AgeEstimate;
  onDetails: () => void;
}) {
  const [picked, setPicked] = useState<string>();
  const shown = estimates.find(({ day }) => day === picked) ?? latest;
  return (
    <>
      <View style={styles.age}>
        <Text size="hero" weight="semibold">
          {shown.biologicalAge.toFixed(1)}
        </Text>
        <View style={styles.fill}>
          <Text weight="medium">{ageDifference(shown)}</Text>
          <Text size="mini" tone="muted">
            Age {Math.floor(shown.age)} · {shortDate.format(dayDate(shown.day))}
          </Text>
        </View>
        <Button
          size="small"
          variant="secondary"
          label="Details"
          onPress={onDetails}
        />
      </View>
      <AgeChart estimates={estimates} picked={picked} onPick={setPicked} />
    </>
  );
}

/** Estimates against calendar age. Touching it picks the nearest one. */
function AgeChart({
  estimates,
  picked,
  onPick,
}: {
  estimates: AgeEstimate[];
  picked: string | undefined;
  onPick: (day: string | undefined) => void;
}) {
  const theme = useTheme();
  const plot = plotAges(estimates);
  if (!plot) return null;
  const { points } = plot;
  const color = theme.series.biologicalAge;
  const calendar = theme.series.neutral;
  const at = points.findIndex(({ day }) => day === picked);
  const read = points[at];
  const dots = read
    ? [...plot.dots.filter((p) => p !== read), read]
    : plot.dots;
  return (
    <View>
      <Scrub
        label="Biological age over time"
        reading={(read ?? points.at(-1)!).text}
        onStep={(by) => {
          const next = points[read ? at + by : points.length - 1];
          if (next) onPick(next.day);
        }}
        onScrub={({ x }, dragged) => {
          const gaps = points.map((p) => Math.abs(p.x - x * 100));
          const { day } = points[gaps.indexOf(Math.min(...gaps))]!;
          // Tapping the chosen one again lets go of it.
          onPick(!dragged && day === picked ? undefined : day);
        }}
        style={styles.plot}
      >
        <Svg
          width="100%"
          height="100%"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
        >
          <Path d={plot.gap} fill={faded(color, 0.1)} />
          <Path
            d={plot.calendar}
            fill="none"
            stroke={calendar}
            strokeWidth={1.5}
            strokeDasharray={[4, 4]}
            vectorEffect="non-scaling-stroke"
          />
          <Path
            d={plot.biological}
            fill="none"
            stroke={color}
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </Svg>
        {dots.map((p) => (
          <View
            key={p.day}
            style={[
              styles.dot,
              p === read && styles.current,
              {
                left: `${p.x}%`,
                top: `${p.y}%`,
                backgroundColor: color,
                borderColor: theme.card,
              },
            ]}
          />
        ))}
      </Scrub>
      <View style={styles.legend}>
        <Key name="Biological" color={color} />
        <Key name="Calendar" color={calendar} />
      </View>
    </View>
  );
}
function Key({ name, color }: { name: string; color: string }) {
  return (
    <View style={styles.name}>
      <View style={[styles.key, { backgroundColor: color }]} />
      <Text size="mini" tone="muted">
        {name}
      </Text>
    </View>
  );
}

export function BiologicalAgeCard() {
  const theme = useTheme();
  const { open } = useNavigation();
  const { method, state } = useBiologicalAge();
  const [opened, setOpened] = useState<"birthDate" | "method" | "details">();
  const prompt = (text: string, action: ReactNode) => (
    <View style={styles.prompt}>
      <Text>{text}</Text>
      {action}
    </View>
  );
  const content = () => {
    switch (state.kind) {
      case "loading":
        return <Loading label="Loading biological age" />;
      case "failed":
        return prompt(
          "Couldn’t load your biological age.",
          <Button
            size="small"
            variant="secondary"
            label="Try again"
            onPress={state.retry}
          />,
        );
      case "birthDate":
        return prompt(
          "Estimated from your age and health data.",
          <Button
            size="small"
            label="Add birth date"
            onPress={() => setOpened("birthDate")}
          />,
        );
      case "young":
        return prompt(
          `Available from age ${biologicalAgeFrom}.`,
          <Button
            size="small"
            variant="secondary"
            label="Edit birth date"
            onPress={() => setOpened("birthDate")}
          />,
        );
      case "missing":
        return prompt(
          state.needs,
          method && (
            <Button
              size="small"
              variant="secondary"
              label={ageMethods[method].source.label}
              onPress={() => open(ageMethods[method].source.to)}
            />
          ),
        );
      case "ready":
        return (
          <Estimates
            estimates={state.estimates}
            latest={state.latest}
            onDetails={() => setOpened("details")}
          />
        );
    }
  };
  return (
    <Panel
      title="Biological age"
      icon={UserIcon}
      color={theme.series.biologicalAge}
      aside={
        method && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Method: ${ageMethods[method].label}`}
            hitSlop={12}
            onPress={() => setOpened("method")}
            style={styles.name}
          >
            <Text size="mini" weight="medium" tone="muted">
              {ageMethods[method].label}
            </Text>
            <Icon of={ChevronDownIcon} size={14} color={theme.muted} />
          </Pressable>
        )
      }
    >
      {content()}
      {opened === "birthDate" && (
        <DetailsEditor onClose={() => setOpened(undefined)} />
      )}
      {opened === "method" && (
        <AgeMethodEditor onClose={() => setOpened(undefined)} />
      )}
      {opened === "details" && state.kind === "ready" && (
        <Details
          estimate={state.latest}
          previous={state.estimates.at(-2)}
          onClose={() => setOpened(undefined)}
        />
      )}
    </Panel>
  );
}

/** A table whose first column names each row. */
function Table({ head, rows }: { head: string[]; rows: string[][] }) {
  const theme = useTheme();
  return (
    <View>
      <View importantForAccessibility="no-hide-descendants" style={styles.line}>
        {head.map((name, i) => (
          <Text
            key={name}
            size="micro"
            tone="muted"
            align={i ? "right" : "left"}
            style={i ? styles.cell : styles.fill}
          >
            {name}
          </Text>
        ))}
      </View>
      {rows.map(([name, ...cells]) => (
        <View
          key={name}
          accessible
          accessibilityLabel={[
            name,
            ...cells.map((cell, i) => `${head[i + 1]}: ${cell}`),
          ].join(", ")}
          style={[styles.line, styles.ruled, { borderTopColor: theme.border }]}
        >
          <Text weight="medium" style={styles.fill}>
            {name}
          </Text>
          {cells.map((cell, i) => (
            <Text key={i} align="right" style={styles.cell}>
              {cell}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}
function WearableDetails({
  factors,
}: {
  factors: WearableEstimate["factors"];
}) {
  return (
    <>
      <Table
        head={["30-day average", "You", "Typical adult", "Years"]}
        rows={factors.map(({ id, value, typical, effect }) => {
          const { label, format } = wearableFactors[id];
          return [
            label,
            format(value),
            typical ? format(typical) : "None",
            signedYears(effect),
          ];
        })}
      />
      <Text size="mini" tone="muted">
        Estimate only, not a diagnosis.
      </Text>
    </>
  );
}
function BloodDetails({
  markers,
  since,
}: {
  markers: BloodEstimate["markers"];
  /** The day of the estimate before. */
  since: string | undefined;
}) {
  return (
    <>
      <Table
        head={[
          "Marker",
          "Result",
          ...(since ? [`Years since ${shortDate.format(dayDate(since))}`] : []),
        ]}
        rows={markers.map((m) => [
          m.name,
          `${m.value.toLocaleString("en-US")} ${m.unit}`,
          ...(since ? [signedYears(m.effect!)] : []),
        ])}
      />
      <Text size="mini" tone="muted">
        A PhenoAge estimate (Levine 2018) for populations, not a diagnosis.
        Recent illness and laboratory differences can shift it by years.
      </Text>
    </>
  );
}
function Details({
  estimate,
  previous,
  onClose,
}: {
  estimate: AgeEstimate;
  previous: AgeEstimate | undefined;
  onClose: () => void;
}) {
  return (
    <Sheet
      title={`Biological age · ${ageMethods[estimate.method].label}`}
      onClose={onClose}
    >
      {estimate.method === "blood" ? (
        <BloodDetails markers={estimate.markers} since={previous?.day} />
      ) : (
        <WearableDetails factors={estimate.factors} />
      )}
    </Sheet>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  methods: { gap: 10 },
  method: { gap: 4, padding: 14, borderWidth: 1, borderRadius: 16 },
  methodHead: { flexDirection: "row", alignItems: "center", minHeight: 24 },
  plot: { height: 104, marginHorizontal: 6 },
  dot: {
    position: "absolute",
    width: 11,
    height: 11,
    marginLeft: -5.5,
    marginTop: -5.5,
    borderWidth: 1.5,
    borderRadius: 5.5,
  },
  current: {
    width: 15,
    height: 15,
    marginLeft: -7.5,
    marginTop: -7.5,
    borderRadius: 7.5,
  },
  legend: {
    flexDirection: "row",
    justifyContent: "flex-end",
    gap: 12,
    marginTop: 8,
  },
  name: { flexDirection: "row", alignItems: "center", gap: 6 },
  key: { width: 8, height: 8, borderRadius: 4 },
  prompt: { alignItems: "flex-start", gap: 12 },
  age: { flexDirection: "row", alignItems: "center", gap: 14 },
  line: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 40,
    paddingVertical: 8,
  },
  ruled: { borderTopWidth: StyleSheet.hairlineWidth },
  cell: { width: 72 },
});
