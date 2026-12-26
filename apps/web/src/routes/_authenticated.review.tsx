import { createFileRoute } from "@tanstack/react-router";
import { ReviewPage } from "@/features/review/review-page";
import { daySearch } from "@/features/day/use-day";
export const Route = createFileRoute("/_authenticated/review")({
  validateSearch: daySearch,
  component: ReviewPage,
});
