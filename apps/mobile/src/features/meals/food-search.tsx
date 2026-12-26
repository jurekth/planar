import {
  describeChoice,
  helpingNutrients,
  searchParts,
  type Choice,
  type FoodSearch,
} from "@newfront/data/foods";
import type { Food } from "@newfront/domain";
import {
  BarcodeIcon,
  CloseIcon,
  SearchIcon,
} from "@newfront/ui/components/icons";
import type { ReactNode } from "react";
import { Linking, StyleSheet, View } from "react-native";
import { Button, Field, IconButton } from "../../components/controls";
import { Icon } from "../../components/icon";
import { Text } from "../../components/text";
import { useTheme } from "../../lib/theme";
import { FoodLine } from "./food-line";
import { AddButton, FoodGroup } from "./food-list";

/** Where to type what to eat, or start scanning it. */
export function FoodQuery({
  text,
  onText,
  scanning,
  onScan,
}: {
  text: string;
  onText: (text: string) => void;
  scanning: boolean;
  onScan: () => void;
}) {
  const theme = useTheme();
  return (
    <View style={styles.query}>
      <View style={styles.fill}>
        <Field
          accessibilityLabel="Search foods"
          placeholder="Food, brand or barcode"
          maxLength={80}
          autoCorrect={false}
          autoComplete="off"
          returnKeyType="search"
          value={text}
          onChangeText={onText}
          style={styles.text}
        />
        <View pointerEvents="none" style={styles.glass}>
          <Icon of={SearchIcon} size={18} color={theme.muted} />
        </View>
        {!!text && (
          <View style={styles.clear}>
            <IconButton
              label="Clear search"
              icon={CloseIcon}
              size={16}
              color={theme.muted}
              onPress={() => onText("")}
            />
          </View>
        )}
      </View>
      <IconButton
        filled
        label={scanning ? "Stop scanning" : "Scan barcode"}
        icon={scanning ? CloseIcon : BarcodeIcon}
        onPress={onScan}
      />
    </View>
  );
}

/** How many of each source's results show before asking for the rest. */
const brief = 6;
/** What was found, or what was eaten before while nothing is typed. */
export function FoodResults({
  found,
  past,
  saved,
  dishesFailed,
  added,
  pending,
  onOpen,
  onAdd,
}: {
  found: FoodSearch;
  past: Choice[];
  /** Saved meals and recipes that match the text, if there are any. */
  saved: (text: string) => ReactNode;
  /** Loads the saved ones again after that failed. */
  dishesFailed: false | (() => void);
  added: Food | undefined;
  pending: boolean;
  onOpen: (choice: Choice) => void;
  onAdd: (choice: Choice) => void;
}) {
  const dishes = found.scanned ? null : dishesFailed ? (
    <SearchFailure what="saved meals and recipes" onRetry={dishesFailed} />
  ) : (
    saved(found.text)
  );
  return (
    <View
      accessibilityState={{ busy: found.settling }}
      style={[styles.results, found.settling && styles.settling]}
    >
      {dishes}
      {searchParts(found, past, !!dishes).map((part) => {
        switch (part.show) {
          case "foods":
            return (
              <FoodGroup
                // Another search starts from the short list again.
                key={part.title + found.text}
                title={part.title}
                brief={part.title === "Recent" ? part.choices.length : brief}
                aside={part.source && <Source name={part.source} />}
              >
                {part.choices.map((choice, i) => (
                  <FoodLine
                    key={choice.food.food ?? i}
                    name={choice.food.name}
                    detail={describeChoice(choice)}
                    amounts={helpingNutrients(choice.food, choice.helping)}
                    onOpen={() => onOpen(choice)}
                  >
                    <AddButton
                      name={choice.food.name}
                      added={choice.food === added}
                      pending={pending}
                      onAdd={() => onAdd(choice)}
                    />
                  </FoodLine>
                ))}
              </FoodGroup>
            );
          case "failure":
            return (
              <SearchFailure
                key={part.what}
                what={part.what}
                onRetry={part.retry}
              />
            );
          case "loading":
            return <Searching key={part.of} />;
          case "note":
            return (
              <Text key="note" tone="muted" align="center" style={styles.note}>
                {part.text}
              </Text>
            );
        }
      })}
    </View>
  );
}

function Source({ name }: { name: "USDA" | "Open Food Facts" }) {
  const link = name === "Open Food Facts";
  return (
    <Text
      accessibilityRole={link ? "link" : undefined}
      size="micro"
      tone="muted"
      style={link && styles.link}
      onPress={
        link
          ? () => void Linking.openURL("https://openfoodfacts.org")
          : undefined
      }
    >
      {name}
    </Text>
  );
}

function SearchFailure({
  what,
  onRetry,
}: {
  what: string;
  onRetry: () => void;
}) {
  return (
    <View accessibilityLiveRegion="polite" style={styles.failure}>
      <Text size="mini" tone="muted" style={styles.fill}>
        Couldn’t search {what}.
      </Text>
      <Button
        size="small"
        variant="secondary"
        label="Try again"
        onPress={onRetry}
      />
    </View>
  );
}

/** Holds the places the foods will take. */
function Searching() {
  const { control } = useTheme();
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel="Searching"
      style={styles.searching}
    >
      {[0, 1, 2].map((i) => (
        <View key={i} style={[styles.bone, { backgroundColor: control }]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  query: { flexDirection: "row", alignItems: "center", gap: 8 },
  text: { paddingHorizontal: 44 },
  glass: { position: "absolute", left: 15, top: 15 },
  clear: { position: "absolute", right: 4, top: 4 },
  results: { gap: 20 },
  settling: { opacity: 0.6 },
  note: { paddingVertical: 32 },
  link: { paddingVertical: 10, textDecorationLine: "underline" },
  failure: { flexDirection: "row", alignItems: "center", gap: 12 },
  searching: { gap: 12 },
  bone: { height: 44, borderRadius: 14 },
});
