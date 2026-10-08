import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { ArrowDownRight, ArrowRight, ArrowUpRight, CalendarDays, Check, ChevronRight, CircleDot, Code2, GitBranch, GitCommitHorizontal, GitPullRequest, Layers3, Link2, PanelRightClose, Sparkles } from "lucide-react";
import { PageState } from "@/components/page-state";

export const Route = createFileRoute("/$owner/$repo/plan")({ component: ProjectSpace });

type Stage = "Explore" | "Queued" | "Building" | "Review" | "Done";
type Artifact = { type: "issue" | "pull" | "file" | "commits"; label: string; number?: number; file?: string; branch?: string };
type WorkItem = {
  id: string;
  title: string;
  summary: string;
  stage: Stage;
  category: string;
  owner: string;
  initials: string;
  tone: string;
  effort: string;
  milestone: string;
  artifacts: Artifact[];
  note: string;
  acceptance: string[];
};

const stages: { name: Stage; caption: string; tint: string; dot: string }[] = [
  { name: "Explore", caption: "Make sense of it", tint: "bg-slate-50 dark:bg-slate-900/40", dot: "bg-slate-400" },
  { name: "Queued", caption: "Ready when we are", tint: "bg-sky-50 dark:bg-sky-950/20", dot: "bg-sky-500" },
  { name: "Building", caption: "In the code", tint: "bg-orange-50 dark:bg-orange-950/20", dot: "bg-orange-500" },
  { name: "Review", caption: "Waiting for eyes", tint: "bg-violet-50 dark:bg-violet-950/20", dot: "bg-violet-500" },
  { name: "Done", caption: "Out in the world", tint: "bg-emerald-50 dark:bg-emerald-950/20", dot: "bg-emerald-500" },
];

const items: WorkItem[] = [
  {
    id: "HF-05", title: "Shape the first-run journey", summary: "Help a new contributor find the right starting point without a tour.",
    stage: "Explore", category: "Experience", owner: "Maya", initials: "MA", tone: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200", effort: "Small", milestone: "Starter experience",
    artifacts: [{ type: "file", label: "README.md", file: "README.md" }],
    note: "The README is the entry point. This work item starts with its current content and asks what a first-time visitor still needs.",
    acceptance: ["The first action is obvious to a new contributor", "The guide points to a real next step"],
  },
  {
    id: "HF-02", title: "Make greetings speak French", summary: "Extend the tiny greeting helper with one more language.",
    stage: "Queued", category: "Feature", owner: "Noah", initials: "NO", tone: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200", effort: "Medium", milestone: "Language expansion",
    artifacts: [{ type: "issue", label: "Issue #2", number: 2 }, { type: "file", label: "greeting.ts", file: "src/lib/greeting.ts" }],
    note: "The issue carries the discussion. The source link takes a contributor straight to the helper they will change.",
    acceptance: ["French appears alongside the existing languages", "The greeting has a readable fallback"],
  },
  {
    id: "HF-01", title: "A friendly fallback for empty names", summary: "Make the greeting feel intentional when no name is supplied.",
    stage: "Building", category: "Bug fix", owner: "Ari", initials: "AR", tone: "bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-200", effort: "Small", milestone: "Starter experience",
    artifacts: [{ type: "issue", label: "Issue #1", number: 1 }, { type: "file", label: "greeting.ts", file: "src/lib/greeting.ts" }],
    note: "A work item can stay in planning while its issue remains the place for implementation notes and discussion.",
    acceptance: ["An empty name produces a friendly greeting", "Existing names still render as before"],
  },
  {
    id: "HF-04", title: "Give the preview a welcome banner", summary: "A small visual cue that makes the sample page feel alive.",
    stage: "Review", category: "Interface", owner: "Maya", initials: "MA", tone: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200", effort: "Small", milestone: "Interface polish",
    artifacts: [{ type: "pull", label: "Pull request #4", number: 4 }, { type: "file", label: "feature/welcome-banner", file: "web/banner.ts", branch: "feature/welcome-banner" }],
    note: "Review is a planning stage with a real code handoff: the pull request shows the proposed change and its diff.",
    acceptance: ["The banner reads clearly in the preview", "The proposed change passes review"],
  },
  {
    id: "HF-03", title: "A clearer getting-started guide", summary: "Put branches, commits, and pull requests into one short walkthrough.",
    stage: "Done", category: "Documentation", owner: "Noah", initials: "NO", tone: "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200", effort: "Small", milestone: "Starter experience",
    artifacts: [{ type: "issue", label: "Issue #3", number: 3 }, { type: "file", label: "getting-started.md", file: "docs/getting-started.md" }, { type: "commits", label: "Commit history" }],
    note: "The finished item keeps a trail back to the conversation, the document, and the repository history.",
    acceptance: ["The guide covers branches, commits, and pull requests", "A reader can follow the linked example"],
  },
];

function ArtifactLink({ artifact, owner, repo, ref, compact = false }: { artifact: Artifact; owner: string; repo: string; ref?: string; compact?: boolean }) {
  const content = <><span className="inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-white/70 dark:bg-white/10">{artifact.type === "issue" ? <CircleDot className="size-3.5" /> : artifact.type === "pull" ? <GitPullRequest className="size-3.5" /> : artifact.type === "commits" ? <GitCommitHorizontal className="size-3.5" /> : <Code2 className="size-3.5" />}</span><span className="truncate">{artifact.label}</span>{!compact && <ArrowUpRight className="ml-auto size-3.5 shrink-0 opacity-60" />}</>;
  const className = `inline-flex min-w-0 items-center gap-2 rounded-lg border border-current/10 bg-white/60 px-2 py-1.5 text-xs font-medium transition-colors hover:bg-white dark:bg-white/5 dark:hover:bg-white/10 ${compact ? "max-w-full" : "w-full"}`;
  if (artifact.type === "issue") return <Link to="/$owner/$repo/issues/$number" params={{ owner, repo, number: String(artifact.number) }} search={{ ref }} className={className}>{content}</Link>;
  if (artifact.type === "pull") return <Link to="/$owner/$repo/pulls/$number" params={{ owner, repo, number: String(artifact.number) }} search={{ ref }} className={className}>{content}</Link>;
  if (artifact.type === "commits") return <Link to="/$owner/$repo/commits" params={{ owner, repo }} search={{ ref }} className={className}>{content}</Link>;
  return <Link to="/$owner/$repo/tree/$" params={{ owner, repo, _splat: artifact.file || "" }} search={{ ref: artifact.branch || ref }} className={className}>{content}</Link>;
}

function WorkCard({ item, onOpen }: { item: WorkItem; onOpen: () => void }) {
  return <button type="button" onClick={onOpen} className="group flex w-full flex-col rounded-xl border border-slate-200/90 bg-white p-4 text-left shadow-[0_4px_16px_-10px_rgba(15,23,42,.28)] transition-all hover:-translate-y-0.5 hover:border-slate-400 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-orange-500 dark:border-slate-700 dark:bg-slate-900">
    <span className="flex w-full items-center justify-between gap-2 text-[11px] font-semibold uppercase tracking-[0.13em] text-slate-500 dark:text-slate-400"><span>{item.id}</span><span className="rounded-full bg-slate-100 px-2 py-0.5 tracking-normal text-slate-600 dark:bg-slate-800 dark:text-slate-300">{item.category}</span></span>
    <span className="mt-4 text-[15px] font-semibold leading-snug text-slate-900 group-hover:text-orange-700 dark:text-slate-100 dark:group-hover:text-orange-300">{item.title}</span>
    <span className="mt-2 line-clamp-2 text-xs leading-relaxed text-slate-500 dark:text-slate-400">{item.summary}</span>
    <span className="mt-5 flex w-full items-center justify-between border-t border-slate-100 pt-3 dark:border-slate-800"><span className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300"><span className={`inline-flex size-6 items-center justify-center rounded-full text-[9px] font-bold ${item.tone}`}>{item.initials}</span>{item.owner}</span><span className="inline-flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400"><Link2 className="size-3" />{item.artifacts.length}</span></span>
  </button>;
}

function WorkDrawer({ item, owner, repo, ref, onClose }: { item: WorkItem; owner: string; repo: string; ref?: string; onClose: () => void }) {
  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
    window.addEventListener("keydown", closeOnEscape);
    return () => window.removeEventListener("keydown", closeOnEscape);
  }, [onClose]);

  const stage = stages.find(stage => stage.name === item.stage)!;
  return <div className="fixed inset-0 z-50 flex justify-end bg-slate-950/45 backdrop-blur-[2px]" onMouseDown={event => { if (event.target === event.currentTarget) onClose(); }}>
    <aside role="dialog" aria-modal="true" aria-labelledby="work-item-title" className="flex h-full w-full max-w-lg flex-col overflow-y-auto bg-[#f8f7f3] shadow-2xl dark:bg-slate-950">
      <div className="flex items-center justify-between border-b border-slate-200 px-6 py-5 dark:border-slate-800"><span className="text-xs font-semibold uppercase tracking-[0.2em] text-slate-500">Work item / {item.id}</span><button type="button" onClick={onClose} aria-label="Close work item" className="rounded-lg p-2 hover:bg-slate-200 dark:hover:bg-slate-800"><PanelRightClose className="size-5" /></button></div>
      <div className="space-y-8 px-6 py-8 sm:px-8">
        <div><span className={`inline-flex items-center gap-2 rounded-full px-3 py-1.5 text-xs font-semibold ${stage.tint}`}><span className={`size-2 rounded-full ${stage.dot}`} />{item.stage}</span><h2 id="work-item-title" className="mt-5 text-3xl font-semibold leading-tight tracking-tight text-slate-950 dark:text-white">{item.title}</h2><p className="mt-3 leading-relaxed text-slate-600 dark:text-slate-300">{item.summary}</p></div>
        <div className="grid grid-cols-2 gap-3 text-sm"><div className="rounded-xl border bg-white p-4 dark:bg-slate-900"><p className="text-xs text-slate-500">Owner</p><p className="mt-2 flex items-center gap-2 font-medium"><span className={`inline-flex size-7 items-center justify-center rounded-full text-[10px] font-bold ${item.tone}`}>{item.initials}</span>{item.owner}</p></div><div className="rounded-xl border bg-white p-4 dark:bg-slate-900"><p className="text-xs text-slate-500">Effort</p><p className="mt-3 font-medium">{item.effort}</p></div></div>
        <div className="rounded-xl border bg-white p-5 dark:bg-slate-900"><p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">Brief</p><p className="mt-3 text-sm leading-relaxed text-slate-700 dark:text-slate-300">{item.note}</p></div>
        <div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">Definition of done</p><ul className="mt-3 space-y-2">{item.acceptance.map(check => <li key={check} className="flex items-start gap-2 text-sm text-slate-700 dark:text-slate-300"><span className="mt-0.5 flex size-4 shrink-0 items-center justify-center rounded-full border border-slate-300"><Check className="size-2.5" /></span>{check}</li>)}</ul></div>
        <div><p className="text-xs font-semibold uppercase tracking-[0.15em] text-slate-500">Milestone</p><p className="mt-2 inline-flex items-center gap-2 text-sm font-medium"><Layers3 className="size-4 text-orange-600" />{item.milestone}</p></div>
        <div><div className="mb-3 flex items-center gap-2"><GitBranch className="size-4 text-orange-600" /><h3 className="text-sm font-semibold">Implementation context</h3></div><div className="space-y-2">{item.artifacts.map(artifact => <ArtifactLink key={artifact.label} artifact={artifact} owner={owner} repo={repo} ref={ref} />)}</div><p className="mt-3 text-xs leading-relaxed text-slate-500">The plan is sample content. These links open live repository content in Ayumi.</p></div>
        <div className="rounded-xl border border-dashed border-orange-300 bg-orange-50/70 p-4 dark:border-orange-900 dark:bg-orange-950/20"><p className="text-xs font-semibold uppercase tracking-[0.15em] text-orange-800 dark:text-orange-300">Future agent handoff</p><p className="mt-2 text-sm text-slate-700 dark:text-slate-300">The brief, definition of done, owner, and implementation links form the context an agent could receive later.</p></div>
      </div>
    </aside>
  </div>;
}

function ProjectSpace() {
  const { owner, repo } = Route.useParams();
  const { ref } = Route.useSearch();
  const [activeItem, setActiveItem] = useState<WorkItem | null>(null);

  if (owner !== "demo" || repo !== "hello-forgejo") return <PageState kind="empty" title="Project space preview" description="The sample plan is available in demo/hello-forgejo." />;

  return <section className="space-y-8 pb-12">
    <header className="relative overflow-hidden rounded-[1.7rem] bg-[#172126] px-6 py-7 text-white sm:px-9 sm:py-9">
      <div className="pointer-events-none absolute -right-12 -top-20 size-72 rounded-full border border-white/10" /><div className="pointer-events-none absolute -right-4 -top-10 size-52 rounded-full border border-white/10" /><div className="pointer-events-none absolute -right-20 top-28 size-52 rounded-full bg-orange-500/15 blur-3xl" />
      <div className="relative grid gap-8 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-end">
        <div><p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.22em] text-orange-300"><Sparkles className="size-4" />Project space <span className="ml-2 rounded-full border border-white/20 px-2 py-0.5 text-[10px] normal-case tracking-normal text-white/70">Sample plan</span></p><h2 className="mt-5 max-w-2xl text-3xl font-semibold leading-tight tracking-tight sm:text-4xl">A clear plan for the work <span className="text-orange-300">ahead.</span></h2><p className="mt-4 max-w-xl text-sm leading-relaxed text-slate-300">Give every piece of work a brief, an owner, and a path to done. Issues, code, and reviews stay close when it is time to build.</p><div className="mt-7 flex flex-wrap gap-2"><a href="#flow-board" className="inline-flex items-center gap-2 rounded-lg bg-orange-400 px-4 py-2.5 text-sm font-semibold text-slate-950 hover:bg-orange-300">Explore the board <ArrowDownRight className="size-4" /></a><a href="#roadmap" className="inline-flex items-center gap-2 rounded-lg border border-white/25 px-4 py-2.5 text-sm font-medium hover:bg-white/10">View milestones</a></div></div>
        <div className="rounded-2xl border border-white/15 bg-white/10 p-5 backdrop-blur-sm"><p className="text-xs font-medium uppercase tracking-[0.15em] text-slate-300">Delivery pulse</p><div className="mt-5 flex items-end gap-3"><span className="text-5xl font-semibold leading-none">1<span className="text-2xl text-slate-400">/5</span></span><span className="pb-1 text-sm text-slate-300">items shipped</span></div><div className="mt-5 h-2 overflow-hidden rounded-full bg-white/15"><div className="h-full w-1/5 rounded-full bg-orange-400" /></div><p className="mt-3 text-xs text-slate-300">One more change is already in review.</p></div>
      </div>
    </header>

    <div className="grid gap-3 sm:grid-cols-3"><div className="rounded-2xl border bg-card px-5 py-4"><p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">In motion</p><p className="mt-2 text-2xl font-semibold">2 <span className="text-sm font-normal text-muted-foreground">building or reviewing</span></p></div><div className="rounded-2xl border bg-card px-5 py-4"><p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Code connections</p><p className="mt-2 text-2xl font-semibold">5 <span className="text-sm font-normal text-muted-foreground">work items with Git links</span></p></div><div className="rounded-2xl border bg-card px-5 py-4"><p className="text-xs font-medium uppercase tracking-widest text-muted-foreground">Next checkpoint</p><p className="mt-2 text-base font-semibold">Starter experience <ChevronRight className="inline size-4 text-orange-600" /></p></div></div>

    <div id="flow-board" className="scroll-mt-6 space-y-4"><div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.17em] text-orange-700 dark:text-orange-300">The flow</p><h3 className="mt-1 text-2xl font-semibold tracking-tight">Work in context</h3><p className="mt-1 text-sm text-muted-foreground">Open a card to follow the path from plan to repository.</p></div><span className="rounded-full border px-3 py-1.5 text-xs text-muted-foreground">5 sample work items</span></div>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-5">{stages.map(stage => {
        const stageItems = items.filter(item => item.stage === stage.name);
        return <section key={stage.name} aria-label={`${stage.name} work items`} className={`min-h-64 rounded-2xl border border-slate-200/80 p-3 dark:border-slate-800 ${stage.tint}`}><div className="mb-4 flex items-start justify-between gap-2 px-1 pt-1"><div><h4 className="flex items-center gap-2 text-sm font-semibold"><span className={`size-2.5 rounded-full ${stage.dot}`} />{stage.name}</h4><p className="mt-1 pl-[18px] text-[11px] text-muted-foreground">{stage.caption}</p></div><span className="rounded-md bg-white/70 px-2 py-0.5 text-xs font-semibold text-slate-500 dark:bg-slate-900/60 dark:text-slate-300">{stageItems.length}</span></div><div className="space-y-3">{stageItems.map(item => <WorkCard key={item.id} item={item} onOpen={() => setActiveItem(item)} />)}</div></section>;
      })}</div>
    </div>

    <div id="roadmap" className="grid scroll-mt-6 gap-6 lg:grid-cols-[minmax(0,1fr)_19rem]"><section className="rounded-2xl border bg-card p-5 sm:p-6"><div className="flex items-center gap-3"><span className="flex size-9 items-center justify-center rounded-lg bg-orange-100 text-orange-700 dark:bg-orange-950/40 dark:text-orange-300"><Layers3 className="size-5" /></span><div><p className="text-xs font-semibold uppercase tracking-[0.17em] text-muted-foreground">Roadmap</p><h3 className="text-lg font-semibold">Three meaningful checkpoints</h3></div></div><div className="mt-7 space-y-0">{[
      { name: "Starter experience", note: "A smoother first contribution", fraction: "1 of 3 complete", width: "33%", active: true },
      { name: "Interface polish", note: "A warmer preview surface", fraction: "In review", width: "65%", active: true },
      { name: "Language expansion", note: "More ways to say hello", fraction: "Up next", width: "0%", active: false },
    ].map((milestone, index) => <div key={milestone.name} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-3"><div className="flex flex-col items-center"><span className={`flex size-6 items-center justify-center rounded-full border-2 ${index === 0 ? "border-emerald-500 bg-emerald-500 text-white" : milestone.active ? "border-orange-400 bg-orange-50 dark:bg-orange-950" : "border-slate-300 bg-background"}`}>{index === 0 ? <Check className="size-3.5" /> : <span className={`size-1.5 rounded-full ${milestone.active ? "bg-orange-500" : "bg-slate-300"}`} />}</span>{index < 2 && <span className="min-h-16 w-px flex-1 bg-border" />}</div><div className="pb-7"><div className="flex flex-wrap items-baseline justify-between gap-2"><h4 className="font-semibold">{milestone.name}</h4><span className="text-xs text-muted-foreground">{milestone.fraction}</span></div><p className="mt-1 text-sm text-muted-foreground">{milestone.note}</p><div className="mt-3 h-1.5 max-w-md overflow-hidden rounded-full bg-muted"><div className={`h-full rounded-full ${index === 0 ? "bg-emerald-500" : "bg-orange-400"}`} style={{ width: milestone.width }} /></div></div></div>)}</div></section>
      <aside className="rounded-2xl bg-[#eae9df] p-6 text-slate-900 dark:bg-slate-800 dark:text-slate-100"><p className="text-xs font-semibold uppercase tracking-[0.17em] text-orange-700 dark:text-orange-300">Code handoff</p><GitPullRequest className="mt-6 size-8 text-violet-600 dark:text-violet-300" /><h3 className="mt-4 text-xl font-semibold leading-snug">The welcome banner is ready for review.</h3><p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">The Review card opens a live pull request with its changed file and diff. Planning stays in the same journey as the code.</p><Link to="/$owner/$repo/pulls/$number" params={{ owner, repo, number: "4" }} search={{ ref }} className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-violet-800 hover:underline dark:text-violet-300">Open pull request #4 <ArrowRight className="size-4" /></Link><div className="mt-6 border-t border-slate-400/20 pt-4"><Link to="/$owner/$repo/commits" params={{ owner, repo }} search={{ ref }} className="inline-flex items-center gap-2 text-xs font-medium text-slate-600 hover:underline dark:text-slate-300"><CalendarDays className="size-3.5" />See the commit trail <ArrowUpRight className="size-3.5" /></Link></div></aside>
    </div>
    {activeItem && <WorkDrawer item={activeItem} owner={owner} repo={repo} ref={ref} onClose={() => setActiveItem(null)} />}
  </section>;
}
