import {
  clinicalGroups,
  type ClinicalContent,
  type TestDefinition,
} from "@newfront/domain";
import {
  customTest,
  rangeText,
  resultAmount,
  testKey,
  useResultDraft,
  type Result,
} from "@newfront/data/clinical";
import { dayDate, shortDate } from "@newfront/data/days";
import { ChevronDownIcon } from "@newfront/ui/components/icons";
import { useState, type ComponentProps } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import { FigureInput } from "../../components/amount";
import { Field, Row } from "../../components/controls";
import { Icon } from "../../components/icon";
import { DatePicker, Select } from "../../components/pickers";
import { Editor } from "../../components/sheet";
import { fonts, Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { useToday } from "../../lib/today";
import { RangeSlider, Status } from "./range";

export function ResultEditor({
  record,
  onSave,
  ...props
}: Omit<ComponentProps<typeof Editor>, "title" | "children" | "onSubmit"> & {
  record: Result | null;
  onSave: (day: string, content: ClinicalContent) => void;
}) {
  const today = useToday();
  const draft = useResultDraft(record);
  const { test, change, value, ready, own, reversed } = draft;
  /** Why a typed limit can't be used. */
  const [unusable, setUnusable] = useState<string>();
  return (
    <Editor
      {...props}
      title={record ? "Edit " + record.content.name : "Add result"}
      error={
        reversed
          ? "The range must start below its end."
          : (unusable ?? props.error)
      }
      disabled={
        !ready ||
        value === undefined ||
        !test.name.trim() ||
        reversed ||
        !!unusable
      }
      onSubmit={() => {
        const content = draft.content();
        if (content) onSave(draft.day, content);
      }}
    >
      {!record && (
        <Select
          label="Test"
          placeholder="Choose a test"
          value={draft.choice || undefined}
          onChange={(next) => {
            setUnusable(undefined);
            draft.choose(next);
          }}
          options={[
            // First, since it is out of sight under a list this long.
            { value: customTest, label: "Other test…" },
            ...draft.tests.map((t) => ({
              value: testKey(t),
              label: t.name,
              note: t.unit || undefined,
            })),
          ]}
        />
      )}
      {own && (
        <Field
          autoFocus
          accessibilityLabel="Name"
          placeholder="Test name"
          maxLength={60}
          value={test.name}
          onChangeText={(name) => change({ name })}
        />
      )}
      {ready && (
        <>
          <ResultValue
            // Another test has another scale.
            key={draft.choice}
            test={test}
            value={value}
            onChange={draft.setValue}
            last={draft.last}
            autoFocus={!own}
          />
          <View>
            <Row label="Date">
              <DatePicker
                label="Date"
                max={today}
                value={draft.day}
                onChange={draft.setDay}
              />
            </Row>
            {own && (
              <Row label="Group">
                <Select
                  label="Group"
                  value={test.group}
                  onChange={(group) => change({ group })}
                  options={clinicalGroups.map((group) => ({
                    value: group,
                    label: group,
                  }))}
                />
              </Row>
            )}
            <ReportRange
              // Another test has another range.
              key={draft.choice}
              test={test}
              open={own}
              onChange={change}
              onProblem={setUnusable}
            />
          </View>
        </>
      )}
    </Editor>
  );
}

/** The result as a figure to type, over a slider along the test's range. */
function ResultValue({
  test,
  value,
  onChange,
  last,
  autoFocus,
}: {
  test: TestDefinition;
  value: number | undefined;
  onChange: (value: number | undefined) => void;
  /** The latest other result of the same test. */
  last: Result | undefined;
  autoFocus: boolean;
}) {
  const [problem, setProblem] = useState<string>();
  return (
    <View style={styles.result}>
      <View style={styles.figure}>
        <FigureInput
          label="Result"
          value={value}
          onChange={onChange}
          onProblem={setProblem}
          min={-1000000}
          max={1000000}
          placeholder={last ? resultAmount(last.content.value) : "0"}
          autoFocus={autoFocus}
          style={styles.large}
        />
        {!!test.unit && (
          <Text size="section" tone="muted">
            {test.unit}
          </Text>
        )}
      </View>
      <View style={styles.note}>
        {value !== undefined ? (
          <Status content={{ ...test, value }} />
        ) : problem ? (
          <Text size="mini" tone="danger">
            {problem}
          </Text>
        ) : (
          last && (
            <Text size="mini" tone="muted">
              {`Last ${resultAmount(last.content.value, last.content.unit)} on ${shortDate.format(dayDate(last.day))}`}
            </Text>
          )
        )}
      </View>
      <RangeSlider
        test={test}
        value={value}
        guide={last?.content.value}
        onChange={onChange}
      />
    </View>
  );
}

/** The unit and range as the laboratory reported them. */
function ReportRange({
  test,
  open: always,
  onChange,
  onProblem,
}: {
  test: TestDefinition;
  /** Shown from the start, for a test that has none yet. */
  open: boolean;
  onChange: (part: Partial<TestDefinition>) => void;
  onProblem: (problem: string | undefined) => void;
}) {
  const theme = useTheme();
  const [open, setOpen] = useState(always);
  const [problems, setProblems] = useState<{ low?: string; high?: string }>({});
  return (
    <>
      {!always && (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ expanded: open }}
          onPress={() => {
            // Text that couldn’t be used goes away with its field.
            setProblems({});
            onProblem(undefined);
            setOpen(!open);
          }}
          style={styles.disclosure}
        >
          <Text style={styles.fill}>Range on your report</Text>
          <Text tone="muted" numberOfLines={1}>
            {rangeText(test)}
          </Text>
          <View style={open && styles.turned}>
            <Icon of={ChevronDownIcon} size={16} color={theme.muted} />
          </View>
        </Pressable>
      )}
      {open && (
        <>
          <Row label="Unit">
            <Field
              accessibilityLabel="Unit"
              placeholder="None"
              autoCapitalize="none"
              autoCorrect={false}
              maxLength={20}
              value={test.unit}
              onChangeText={(unit) => onChange({ unit })}
              style={styles.unit}
            />
          </Row>
          {(["low", "high"] as const).map((bound) => {
            const label = bound === "low" ? "Range from" : "Range to";
            return (
              <Row key={bound} label={label}>
                <View style={styles.bound}>
                  <FigureInput
                    label={label}
                    placeholder="None"
                    min={-1000000}
                    max={1000000}
                    value={test[bound] ?? undefined}
                    onProblem={(problem) => {
                      const next = { ...problems, [bound]: problem };
                      setProblems(next);
                      onProblem(next.low ?? next.high);
                    }}
                    onChange={(next) => onChange({ [bound]: next ?? null })}
                  />
                  {!!test.unit && <Text tone="muted">{test.unit}</Text>}
                </View>
              </Row>
            );
          })}
        </>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  result: { gap: 4 },
  figure: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "center",
    gap: 6,
  },
  large: {
    minWidth: 60,
    paddingHorizontal: 4,
    backgroundColor: "transparent",
    fontSize: 40,
    fontFamily: fonts.semibold,
    textAlign: "center",
  },
  note: { alignItems: "center", minHeight: 18 },
  disclosure: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minHeight: 44,
  },
  turned: { transform: [{ rotate: "180deg" }] },
  unit: {
    minWidth: 110,
    minHeight: 40,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 13,
    textAlign: "right",
  },
  bound: { flexDirection: "row", alignItems: "center", gap: 8 },
});
