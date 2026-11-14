import { createFileRoute } from "@tanstack/react-router";
import { SettingsSection } from "@/features/automation/settings";
export const Route = createFileRoute("/_authenticated/settings_/$section")({
  component: Page,
});
function Page() {
  return <SettingsSection section={Route.useParams().section} />;
}
