import { createFileRoute } from "@tanstack/react-router";
import { ExternalLink } from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export const Route = createFileRoute("/")({
  component: Home,
});

function Home() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-16">
      <Card className="max-w-xl">
        <CardHeader>
          <CardTitle>
            <h1 className="text-2xl font-semibold tracking-tight">Forgejo demo</h1>
          </CardTitle>
          <CardDescription>Your workspace for code and collaboration.</CardDescription>
        </CardHeader>
        <CardContent>
          <p>Explore repositories, follow issues, and review changes.</p>
        </CardContent>
        <CardFooter>
          <a href="http://localhost:3000" className={buttonVariants({ variant: "outline" })}>
            Open Forgejo
            <ExternalLink aria-hidden="true" />
          </a>
        </CardFooter>
      </Card>
    </main>
  );
}
