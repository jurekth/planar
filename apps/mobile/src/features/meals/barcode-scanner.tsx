import { barcode } from "@newfront/domain";
import { BarcodeIcon, SunIcon } from "@newfront/ui/components/icons";
import { CameraView, useCameraPermissions } from "expo-camera";
import { useEffect, useState } from "react";
import { AppState, Linking, StyleSheet, View } from "react-native";
import { Button, IconButton, Loading } from "../../components/controls";
import { Icon } from "../../components/icon";
import { Text } from "../../components/text";
import { faded, useTheme } from "../../lib/theme";

/** Shows the camera until it sees a product barcode. */
export function BarcodeScanner({
  onFound,
}: {
  onFound: (code: string) => void;
}) {
  const theme = useTheme();
  const [permission, request, check] = useCameraPermissions();
  const [broken, setBroken] = useState(false);
  const [light, setLight] = useState(false);
  const asking = permission?.status === "undetermined";
  useEffect(() => {
    if (asking) void request();
  }, [asking, request]);
  // Access may have been allowed in the settings meanwhile.
  useEffect(() => {
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "active") void check();
    });
    return () => listener.remove();
  }, [check]);

  if (broken || (permission && !permission.granted && !asking))
    return (
      <View
        accessibilityLiveRegion="polite"
        style={[styles.problem, { backgroundColor: theme.control }]}
      >
        <Icon of={BarcodeIcon} size={24} color={theme.muted} />
        <Text align="center">
          {broken
            ? "The camera isn’t available. Type the number under the barcode."
            : "Allow the camera to scan, or type the number under the barcode."}
        </Text>
        {!broken && (
          <Button
            size="small"
            label={permission?.canAskAgain ? "Allow camera" : "Open settings"}
            onPress={() =>
              void (permission?.canAskAgain
                ? request()
                : Linking.openSettings())
            }
          />
        )}
      </View>
    );
  return (
    <View style={styles.view}>
      {permission?.granted ? (
        <>
          <CameraView
            accessibilityLabel="Camera"
            style={StyleSheet.absoluteFill}
            enableTorch={light}
            barcodeScannerSettings={{
              barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e"],
            }}
            onBarcodeScanned={({ data }) => {
              if (barcode.safeParse(data).success) onFound(data);
            }}
            onMountError={() => setBroken(true)}
          />
          <View pointerEvents="none" style={styles.aim} />
          <View
            style={[
              styles.light,
              { backgroundColor: faded(theme.popover, 0.85) },
            ]}
          >
            <IconButton
              label={light ? "Turn light off" : "Turn light on"}
              icon={SunIcon}
              filled={light}
              onPress={() => setLight(!light)}
            />
          </View>
        </>
      ) : (
        <Loading label="Starting the camera" />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  problem: {
    alignItems: "center",
    gap: 12,
    padding: 20,
    borderRadius: 22,
  },
  view: {
    aspectRatio: 1.5,
    borderRadius: 22,
    overflow: "hidden",
    backgroundColor: "#000000",
  },
  aim: {
    position: "absolute",
    top: "24%",
    bottom: "24%",
    left: "12%",
    right: "12%",
    borderWidth: 2,
    borderRadius: 16,
    borderColor: "#ffffffb3",
  },
  light: { position: "absolute", right: 10, bottom: 10, borderRadius: 20 },
});
