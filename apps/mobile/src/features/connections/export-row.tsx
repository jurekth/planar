import { useDataExport, type ExportFile } from "@newfront/data/data-export";
import { Directory, File, Paths } from "expo-file-system";
import { shareAsync } from "expo-sharing";
import { StyleSheet, View } from "react-native";
import { Button } from "../../components/controls";
import { Setting } from "../preferences/settings";

/** Hands a file to whichever app the user picks, which can also save it. */
async function share({ name, type, text }: ExportFile) {
  const folder = new Directory(Paths.cache, "export");
  // The app picked reads the file later, so it stays until the next export.
  if (folder.exists) folder.delete();
  folder.create();
  const file = new File(folder, name);
  file.write(text);
  await shareAsync(file.uri, { mimeType: type.split(";")[0] });
}

export function ExportRow() {
  const { pending, failed, status, run } = useDataExport(share);
  return (
    <Setting label="Export" note={status} failed={failed}>
      <View style={styles.formats}>
        {(["csv", "json"] as const).map((format) => (
          <Button
            key={format}
            size="small"
            variant="secondary"
            label={format.toUpperCase()}
            accessibilityLabel={`Export as ${format.toUpperCase()}`}
            disabled={pending}
            onPress={() => void run(format)}
          />
        ))}
      </View>
    </Setting>
  );
}

const styles = StyleSheet.create({
  formats: { flexDirection: "row", gap: 8 },
});
