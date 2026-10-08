import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, ArrowUpRight, CircleDot, Columns3, GitPullRequest, Layers3, Sparkles } from "lucide-react";
import { api } from "@/api/client";
import { Skeleton } from "@/components/ui/skeleton";
import { PageState, QueryFailure } from "@/components/page-state";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  const repositories = useQuery({
    queryKey: ["repositories"],
    queryFn: async ({ signal }) => {
      const { data, error, response } = await api.GET("/user/repos", {
        params: { query: { limit: 50, order_by: "recentupdate" } }, signal,
      });
      if (!response.ok || error || !data) throw new Error("Could not load your projects.");
      return data;
    },
    retry: 1,
  });
  const demo = repositories.data?.find(repository => repository.owner?.login === "demo" && repository.name === "hello-forgejo");

  return <section className="space-y-8 pb-10">
    <header className="grid gap-6 border-b pb-7 lg:grid-cols-[minmax(0,1fr)_16rem] lg:items-end">
      <div><p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-orange-700 dark:text-orange-300"><Sparkles className="size-4" />Workspace</p><h1 className="mt-3 max-w-3xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">Keep the plan in sight.<br /><span className="text-muted-foreground">Keep the work moving.</span></h1><p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground">Projects start with clear work, shared context, and a path to delivery. Code and reviews are one step away when it is time to build.</p></div>
      <div className="rounded-xl border bg-muted/30 p-4"><p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Today’s focus</p><p className="mt-2 text-sm font-medium">One item in review. One item in build.</p><p className="mt-2 text-xs leading-relaxed text-muted-foreground">The sample workspace shows how planning and implementation connect.</p></div>
    </header>

    {repositories.isPending ? <Skeleton className="h-72 w-full" role="status" aria-label="Loading projects" />
      : repositories.isError ? <QueryFailure error={repositories.error} onRetry={() => void repositories.refetch()} />
      : repositories.data.length === 0 ? <PageState kind="empty" title="No projects yet" description="Repositories available to the demo user will appear here." />
      : <>
        {demo && <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_19rem]">
          <Link to="/$owner/$repo/plan" params={{ owner: "demo", repo: "hello-forgejo" }} className="group relative overflow-hidden rounded-2xl border bg-[#f3f1e8] p-6 text-slate-900 transition-colors hover:border-orange-400 dark:bg-slate-900 dark:text-slate-100 sm:p-8">
            <div className="pointer-events-none absolute -right-8 -top-10 size-52 rounded-full border border-orange-400/25" /><div className="pointer-events-none absolute -right-5 top-12 size-40 rounded-full border border-orange-400/25" />
            <div className="relative"><div className="flex flex-wrap items-center gap-2"><span className="inline-flex size-9 items-center justify-center rounded-xl bg-orange-500 text-white"><Columns3 className="size-5" /></span><span className="text-xs font-semibold uppercase tracking-[0.17em] text-orange-700 dark:text-orange-300">Featured project</span><span className="rounded-full border border-slate-300 px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:border-slate-700 dark:text-slate-300">Sample plan</span></div><h2 className="mt-7 text-2xl font-semibold tracking-tight sm:text-3xl">Hello Forgejo</h2><p className="mt-2 max-w-lg text-sm leading-relaxed text-slate-600 dark:text-slate-300">A small place to shape the starter experience, follow work in progress, and see changes move into review.</p><div className="mt-8 flex flex-wrap items-end justify-between gap-5"><div><p className="text-xs font-medium uppercase tracking-widest text-slate-500 dark:text-slate-400">Delivery</p><p className="mt-1 text-2xl font-semibold">1 of 5 <span className="text-sm font-normal text-slate-500">shipped</span></p></div><span className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white group-hover:bg-orange-700 dark:bg-orange-500 dark:text-slate-950">Open project space <ArrowRight className="size-4" /></span></div><div className="mt-6 h-1.5 overflow-hidden rounded-full bg-slate-300/80 dark:bg-slate-700"><div className="h-full w-1/5 rounded-full bg-orange-500" /></div></div>
          </Link>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-1"><Link to="/$owner/$repo/plan" params={{ owner: "demo", repo: "hello-forgejo" }} className="group rounded-2xl border bg-card p-5 hover:border-violet-400"><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-violet-700 dark:text-violet-300"><GitPullRequest className="size-4" />In review</p><h3 className="mt-4 font-semibold">Welcome banner</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">A planned interface change has reached its code review handoff.</p><span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-violet-700 group-hover:underline dark:text-violet-300">Open project board <ArrowUpRight className="size-3.5" /></span></Link><Link to="/$owner/$repo/plan" params={{ owner: "demo", repo: "hello-forgejo" }} className="group rounded-2xl border bg-card p-5 hover:border-sky-400"><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-sky-700 dark:text-sky-300"><CircleDot className="size-4" />Up next</p><h3 className="mt-4 font-semibold">French greetings</h3><p className="mt-1 text-xs leading-relaxed text-muted-foreground">A scoped idea with a clear issue and the relevant source close by.</p><span className="mt-4 inline-flex items-center gap-1 text-xs font-semibold text-sky-700 group-hover:underline dark:text-sky-300">Open project board <ArrowUpRight className="size-3.5" /></span></Link></div>
        </div>}
        <div><div className="mb-4 flex items-center gap-2"><Layers3 className="size-4 text-orange-600" /><h2 className="text-sm font-semibold uppercase tracking-widest">All projects</h2><span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">{repositories.data.length}</span></div><div className="grid gap-3 md:grid-cols-2">{repositories.data.map(repository => {
          const owner = repository.owner?.login;
          const repo = repository.name;
          if (!owner || !repo) return null;
          const hasPlan = owner === "demo" && repo === "hello-forgejo";
          return <Link key={repository.id ?? `${owner}/${repo}`} to={hasPlan ? "/$owner/$repo/plan" : "/$owner/$repo"} params={{ owner, repo }} className="group flex items-center justify-between gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-orange-400"><span className="min-w-0"><span className="block truncate font-semibold">{owner} / {repo}</span><span className="mt-1 block truncate text-xs text-muted-foreground">{repository.description || "Explore this repository"}</span></span><ArrowUpRight className="size-4 shrink-0 text-muted-foreground group-hover:text-orange-600" /></Link>;
        })}</div></div>
      </>}
  </section>;
}
