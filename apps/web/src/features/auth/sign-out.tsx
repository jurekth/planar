import { Button } from "@newfront/ui/components/button";
import { Menu } from "@newfront/ui/components/primitives";
import { LogOutIcon } from "@newfront/ui/components/icons";
import { useState } from "react";
import { useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { authClient } from "@/lib/auth-client";
import { clearAccountData, sessionQueryKey } from "@/lib/session-cache";
import { clearPaidTheme } from "@/lib/theme";
import { notifyAccountChange } from "./session";

export function SignOutButton({ menu = false }: { menu?: boolean }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  const router = useRouter();
  const navigate = useNavigate();
  async function signOut() {
    setPending(true);
    setError("");
    try {
      const result = await authClient.signOut();
      if (result.error) throw new Error("Sign out failed");
      await clearAccountData(queryClient);
      clearPaidTheme();
      queryClient.setQueryData(sessionQueryKey, null);
      notifyAccountChange();
      await navigate({
        to: "/login",
      });
      await router.invalidate();
    } catch {
      await clearAccountData(queryClient);
      await queryClient.invalidateQueries({ queryKey: sessionQueryKey });
      setError("Couldn't confirm sign out. Please try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <>
      {menu ? (
        <Menu.Item
          className="menu-item"
          closeOnClick={false}
          disabled={pending}
          onClick={() => void signOut()}
        >
          <LogOutIcon />
          {pending ? "Signing out…" : "Sign out"}
        </Menu.Item>
      ) : (
        <Button
          variant="plain"
          disabled={pending}
          onClick={() => void signOut()}
        >
          {pending ? "Signing out…" : "Sign out"}
        </Button>
      )}
      {error && (
        <p role="alert" className="form-error">
          {error}
        </p>
      )}
    </>
  );
}
