import { Inter_400Regular } from "@expo-google-fonts/inter/400Regular";
import { Inter_500Medium } from "@expo-google-fonts/inter/500Medium";
import { Inter_600SemiBold } from "@expo-google-fonts/inter/600SemiBold";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";
import { View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Failure, Loading } from "./components/controls";
import { fonts } from "./components/text";
import { planReminders } from "./features/notifications/reminders";
import { SignIn } from "./features/sign-in";
import { Workspace } from "./features/workspace";
import { authClient } from "./lib/server";
import { applyTheme, clearPaidTheme, useTheme } from "./lib/theme";

// Before anything is drawn, so that the other theme never shows.
applyTheme();

export function App() {
  const { background } = useTheme();
  const [loaded, failed] = useFonts({
    [fonts.normal]: Inter_400Regular,
    [fonts.medium]: Inter_500Medium,
    [fonts.semibold]: Inter_600SemiBold,
  });
  return (
    <SafeAreaProvider>
      <StatusBar style="auto" />
      <View style={{ flex: 1, backgroundColor: background }}>
        {/* Without them the system's typeface stands in. */}
        {(loaded || failed) && <Account />}
      </View>
    </SafeAreaProvider>
  );
}

function Account() {
  const session = authClient.useSession();
  // The key keeps one account's data from being shown to the next.
  if (session.data) return <Workspace key={session.data.user.id} />;
  if (session.isPending) return <Loading label="Checking your session" />;
  if (session.error)
    return (
      <Failure
        title="Couldn’t reach Planar"
        onRetry={() => void session.refetch()}
      />
    );
  return <SignedOut />;
}

function SignedOut() {
  // What was planned for the account that left isn't shown to anyone.
  useEffect(() => {
    clearPaidTheme();
    return planReminders([], []);
  }, []);
  return <SignIn />;
}
