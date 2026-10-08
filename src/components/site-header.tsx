import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Layers3, RefreshCw } from "lucide-react";
import { api } from "@/api/client";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

function CurrentUser() {
  const user = useQuery({
    queryKey: ["current-user"],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/user", { signal });
      if (!response.ok || error || !data) throw new Error("Couldn't load your profile.");
      return data;
    },
    staleTime: 60_000,
    retry: 1,
  });

  if (user.isPending) {
    return (
      <div role="status" aria-label="Loading your profile" className="flex items-center gap-2">
        <Skeleton className="size-8 rounded-full" />
        <Skeleton className="h-4 w-16" />
      </div>
    );
  }

  if (user.isError) {
    return (
      <div role="status" className="flex items-center gap-2 text-sm text-muted-foreground">
        <span>Profile unavailable</span>
        <Button variant="ghost" size="icon-sm" aria-label="Retry loading your profile" onClick={() => void user.refetch()}>
          <RefreshCw aria-hidden="true" />
        </Button>
      </div>
    );
  }

  const username = user.data.login || "User";
  return (
    <div className="flex items-center gap-2" title={user.data.full_name || username}>
      <Avatar>
        <AvatarImage src={user.data.avatar_url} alt={`${username}'s avatar`} />
        <AvatarFallback>{username.slice(0, 2).toUpperCase()}</AvatarFallback>
      </Avatar>
      <span className="max-w-32 truncate text-sm font-medium">{username}</span>
    </div>
  );
}

export function SiteHeader() {
  return (
    <header className="border-b bg-muted/50">
      <a href="#main-content" className="sr-only focus:not-sr-only focus:absolute focus:z-10 focus:rounded-md focus:bg-background focus:p-3">
        Skip to content
      </a>
      <div className="mx-auto flex max-w-7xl items-center gap-6 px-4 py-4 sm:px-6">
        <Link to="/" className="flex items-center gap-2 font-semibold tracking-tight" aria-label="Ayumi workspace home">
          <span className="inline-flex size-8 items-center justify-center rounded-lg bg-orange-500 text-white"><Layers3 className="size-5" aria-hidden="true" /></span>
          <span>Ayumi</span>
        </Link>
        <nav aria-label="Main navigation" className="hidden items-center gap-5 sm:flex">
          <Link to="/" activeOptions={{ exact: true }} className="text-sm font-medium text-muted-foreground hover:text-foreground [&.active]:text-foreground">Projects</Link>
          <Link to="/$owner/$repo/plan" params={{ owner: "demo", repo: "hello-forgejo" }} className="text-sm font-medium text-muted-foreground hover:text-foreground [&.active]:text-foreground">Project space</Link>
        </nav>
        <div className="ml-auto">
          <CurrentUser />
        </div>
      </div>
    </header>
  );
}
