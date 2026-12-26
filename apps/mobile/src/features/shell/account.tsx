import { initials } from "@newfront/data/people";
import {
  ConnectionsIcon,
  LogOutIcon,
  PreferencesIcon,
} from "@newfront/ui/components/icons";
import { useState } from "react";
import { StyleSheet, View } from "react-native";
import { Problem } from "../../components/controls";
import { Press } from "../../components/press";
import { OptionRow, Sheet } from "../../components/sheet";
import { Text } from "../../components/text";
import { useRoutes, type Destination } from "../../lib/navigation";
import { authClient } from "../../lib/server";
import { useTheme } from "../../lib/theme";
import {
  NotificationList,
  useNotifications,
} from "../notifications/notifications";

/** Everything about the person rather than their days: news, settings, signing out. */
export function AccountButton() {
  const theme = useTheme();
  const { actions } = useRoutes();
  const [open, setOpen] = useState(false);
  const go = (...where: Parameters<typeof actions.open>) => {
    setOpen(false);
    actions.open(...where);
  };
  const notifications = useNotifications(go);
  const count = notifications.unread.length;
  const user = authClient.useSession().data?.user;
  const email = user?.email ?? "Account";
  return (
    <View>
      <Press
        depth={0.9}
        accessibilityRole="button"
        accessibilityLabel={
          count ? `Account, ${count} new notifications` : "Account"
        }
        hitSlop={6}
        onPress={() => setOpen(true)}
        style={(pressed) => [
          styles.avatar,
          { backgroundColor: pressed ? theme.pressed : theme.control },
        ]}
      >
        <Text size="mini" weight="semibold" maxFontSizeMultiplier={1.15}>
          {initials(user?.name || email)}
        </Text>
      </Press>
      {count > 0 && (
        <View
          pointerEvents="none"
          importantForAccessibility="no-hide-descendants"
          style={[
            styles.count,
            // The edge separates the count from the button behind it.
            { backgroundColor: theme.primary, borderColor: theme.background },
          ]}
        >
          <Text
            weight="semibold"
            tone="onPrimary"
            maxFontSizeMultiplier={1}
            style={styles.number}
          >
            {count > 9 ? "9+" : count}
          </Text>
        </View>
      )}
      {open && (
        <Sheet title={email} onClose={() => setOpen(false)}>
          <NotificationList {...notifications} />
          <Settings onOpen={go} />
        </Sheet>
      )}
    </View>
  );
}

function Settings({ onOpen }: { onOpen: (to: Destination) => void }) {
  const theme = useTheme();
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  async function signOut() {
    setPending(true);
    setFailed(false);
    try {
      const { error } = await authClient.signOut();
      setFailed(!!error);
    } catch {
      setFailed(true);
    } finally {
      setPending(false);
    }
  }
  return (
    <View style={[styles.settings, { borderTopColor: theme.border }]}>
      <OptionRow
        icon={ConnectionsIcon}
        label="Connections"
        onPress={() => onOpen("/connections")}
      />
      <OptionRow
        icon={PreferencesIcon}
        label="Preferences"
        onPress={() => onOpen("/preferences")}
      />
      <OptionRow
        icon={LogOutIcon}
        label={pending ? "Signing out…" : "Sign out"}
        disabled={pending}
        onPress={() => void signOut()}
      />
      {failed && (
        <View style={styles.problem}>
          <Problem>Couldn’t confirm sign out. Please try again.</Problem>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    width: 34,
    height: 34,
    marginLeft: 4,
    borderRadius: 17,
    alignItems: "center",
    justifyContent: "center",
  },
  count: {
    position: "absolute",
    top: -6,
    right: -6,
    minWidth: 20,
    height: 20,
    paddingHorizontal: 3,
    borderWidth: 2,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  number: { fontSize: 10, lineHeight: 14 },
  settings: {
    marginHorizontal: -20,
    paddingTop: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  problem: { paddingHorizontal: 20 },
});
