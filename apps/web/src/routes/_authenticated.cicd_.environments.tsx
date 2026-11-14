import { createFileRoute } from "@tanstack/react-router";
import { CiCdPage } from "@/features/cicd/page";
export const Route = createFileRoute("/_authenticated/cicd_/environments")({
  component: () => <CiCdPage kind="environment" />,
});
