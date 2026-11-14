import { createFileRoute } from "@tanstack/react-router";
import { AttentionPage } from "@/features/work/attention-page";
export const Route = createFileRoute("/_authenticated/attention")({
  component: Page,
});
function Page() {
  return <AttentionPage />;
}
