import { createFileRoute } from "@tanstack/react-router";
import { ClinicalPage } from "@/features/wellness/clinical-page";
export const Route = createFileRoute("/_authenticated/clinical")({
  component: ClinicalPage,
});
