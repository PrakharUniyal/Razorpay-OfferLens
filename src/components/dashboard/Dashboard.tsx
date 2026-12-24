"use client";
import { useEffect, useMemo, useState } from "react";
import {
  EXPERIMENTS, EXPERIMENT_IDS, checkGates, decide, describeSegment, evaluateRule, isEveryone, optionResult, runExperiment, simulateSale,
  type Analysis, type ExperimentId, type OptionId, type SaleMode, type Segment,
} from "@/lib/offerEngine";
import { EVERYONE, type Actor } from "@/lib/offerConfig";
import { buildBrief } from "@/lib/brief";
import { changeRule, rollBack, setGuardrails, undoRule, useMounted, useSharedState } from "@/lib/sharedState";
import { cost, inr, lakh } from "@/lib/format";
import { ArchitectureDrawer } from "./ArchitectureDrawer";
import { Evidence } from "./Evidence";
import { LiveStream } from "./LiveStream";
import { OptionCards } from "./OptionCards";
import { RuleEditor } from "./RuleEditor";
import { SaleStep, rollbackText, type SaleRun } from "./SaleStep";
import { Slider } from "./Slider";
import { WhatsAppPhone, type Message } from "./WhatsAppPhone";
import { Card, Status, btn, type Tone } from "./ui";

const NAV = [
  ["#step-1", "1. Set your limits"], ["#step-2", "2. Compare and approve"], ["#step-3", "3. Watch the live sale"],
  ["#evidence", "Evidence"], ["#live", "Store orders"],
];
/** How long a full sale takes on screen. */
const SALE_MS = 10_000;

/** Starts over, in every open tab, whenever the demo is reset. */
export function Dashboard() {
  return <DashboardView key={useSharedState().resetAt} />;
}

function DashboardView() {
  const mounted = useMounted();
  const [id, setId] = useState<ExperimentId>("SAVE150");
  const state = useSharedState();
  const hasEvents = state.events.length > 0;
  // Runs in the browser only, so the server never renders numbers that could differ.
  const analysis = useMemo(() => (mounted ? runExperiment(id) : null), [mounted, id]);

  return (
    <div className="bg-canvas lg:grid lg:grid-cols-[14rem_1fr]">
      <aside className="hidden bg-navy text-white lg:block">
        <div className="sticky top-12 p-5">
          <p className="text-lg font-bold">Razorpay</p>
          <p className="text-sm text-white/75">Stryde Athletics</p>
          <nav aria-label="Dashboard sections" className="mt-6 space-y-1">
            {NAV.filter(([href]) => href !== "#live" || hasEvents).map(([href, label]) => <a key={href} href={href} className="block rounded px-3 py-2 text-sm text-white/85 hover:bg-white/10 hover:text-white">{label}</a>)}
          </nav>
        </div>
      </aside>

      <main className="min-w-0 space-y-5 p-4 pb-20 sm:p-6">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Offer tests</h1>
          <p className="mt-1 text-sm text-muted">Tests unadvertised checkout offers against a 30% random holdout. Public flash-sale banners are never held back.</p>
        </div>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div role="group" aria-label="Offer" className="flex flex-wrap gap-2">
            {EXPERIMENT_IDS.map((e) => (
              <button key={e} aria-pressed={e === id} onClick={() => setId(e)}
                className={`rounded-lg border px-4 py-2 text-left ${e === id ? "border-blue bg-white ring-1 ring-blue" : "border-line bg-white hover:border-blue"}`}>
                <span className="block text-sm font-semibold">{e}</span>
                <span className="text-sm text-muted">{EXPERIMENTS[e].name}</span>
              </button>
            ))}
          </div>
        </div>

        {analysis
          ? <ExperimentView key={id} analysis={analysis} />
          : <div className="rounded-lg border border-line bg-white p-10 text-center text-muted" role="status">Running the simulation…</div>}
      </main>
    </div>
  );
}

function ExperimentView({ analysis }: { analysis: Analysis }) {
  const state = useSharedState();
  const [draft, setDraft] = useState<Segment | null>(null);
  const [editing, setEditing] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const [run, setRun] = useState<SaleRun | null>(null);
  const [frame, setFrame] = useState(0);

  const id = analysis.experiment.id;
  const g = state.guardrails;
  const rule = state.rules[id];
  const verdict = decide(analysis, g);
  const optimal: OptionId | null = verdict.kind === "suggest" ? verdict.option : verdict.kind === "keep_all" ? "all" : null;

  const edited = useMemo(() => (draft ? evaluateRule(analysis, draft) : null), [analysis, draft]);
  const liveResult = useMemo(() => evaluateRule(analysis, rule.segment), [analysis, rule.segment]);
  const candidate = edited ?? optionResult(analysis, verdict.kind === "suggest" ? verdict.option : "new_cart_bc");
  const canApprove = checkGates(candidate, g).pass && !isEveryone(candidate.segment) && (edited !== null || verdict.kind === "suggest");
  const approved = rule.status === "approved";
  const isLive = approved && describeSegment(rule.segment) === describeSegment(candidate.segment);
  const brief = buildBrief(analysis, g, verdict, candidate, edited !== null);
  const running = run !== null && frame < run.result.frames.length - 1;

  // Plays the sale by elapsed time, so it keeps pace even while this tab is in the background.
  useEffect(() => {
    if (!run) return;
    const { frames, outcome } = run.result;
    const last = frames.length - 1;
    const timer = setInterval(() => {
      const next = Math.min(last, Math.floor(((Date.now() - run.startedAt) / SALE_MS) * 400));
      setFrame(next);
      if (next < last) return;
      clearInterval(timer);
      if (outcome === "rolled_back") rollBack(id, rollbackText(run.result, run.guardrails));
    }, 50);
    return () => clearInterval(timer);
  }, [run, id]);

  // Keeps the sale, its result banner and WhatsApp on screen together.
  useEffect(() => {
    if (run) document.getElementById(window.innerWidth >= 1280 ? "approve-and-sale" : "step-3")?.scrollIntoView();
  }, [run]);

  const clearRun = () => { setRun(null); setFrame(0); };

  function startSale(mode: SaleMode) {
    const result = simulateSale({
      experimentId: id, segment: rule.segment, mode, guardrails: g,
      rateWithoutOffer: liveResult.inside.rateControl, seed: analysis.seed,
    });
    setFrame(0);
    setRun({ result, guardrails: g, startedAt: Date.now() });
  }
  function resetSale() {
    clearRun();
    if (rule.status === "rolled_back") changeRule(id, "baseline", EVERYONE, "Dashboard", "Reset the sale. Offer stays on for everyone.");
  }
  function approve(actor: Actor) {
    if (!canApprove || running) return;
    clearRun();
    changeRule(id, "approved", candidate.segment, actor, `Approved: ${describeSegment(candidate.segment)}`);
  }
  function reject(actor: Actor) {
    clearRun();
    setDraft(null);
    changeRule(id, "rejected", EVERYONE, actor, "Rejected the suggestion. Offer stays on for everyone.");
  }
  function undo(actor: Actor) {
    clearRun();
    undoRule(id, actor);
  }

  const canUndo = Boolean(state.previous[id]);
  const savedReason = rule.status === "rolled_back" && !run
    ? state.audit.find((a) => a.experimentId === id && a.actor === "Circuit breaker")?.text ?? "Rule automatically rolled back"
    : null;
  const messages = buildMessages();

  function buildMessages(): Message[] {
    if (rule.status === "baseline") return [];
    if (rule.status === "rejected") return [
      { from: "merchant", text: "Keep as is" },
      { from: "ray", text: `OK. ${id} stays on for everyone.`, undo: canUndo },
    ];
    const list: Message[] = [
      { from: "merchant", text: "Approve" },
      { from: "ray", text: approved ? `Done. ${id} now goes to: ${describeSegment(rule.segment)}.` : `Done. The new ${id} rule is live.`, undo: approved && canUndo && !run },
    ];
    if (run) list.push({ from: "ray", text: "The sale has started. I'm comparing orders with the 30% holdout." });
    if (run && !running && run.result.outcome !== "rolled_back") {
      const { final, outcome } = run.result;
      const safe = outcome === "within_limits";
      list.push({
        from: "ray",
        title: safe ? "Sale completed safely" : "Sale finished outside your limits",
        text: `${final.checkouts.toLocaleString("en-IN")} checkouts. ${final.cost === null ? "" : `Each extra order cost ${cost(final.cost)}. `}Orders were down ${(final.lost ?? 0).toFixed(1)}%.${safe ? ` You're on track to save ${lakh(liveResult.monthlySaving)} a month.` : ""}`,
      });
    }
    if (rule.status === "rolled_back") {
      list.push({
        from: "ray", alert: true, title: "Rollback alert",
        text: `${run ? rollbackText(run.result, run.guardrails) : savedReason}. Everyone gets ${id} again.`,
      });
    }
    return list;
  }

  const [tone, label]: [Tone, string] =
    approved ? ["good", `Live: ${describeSegment(rule.segment)}`]
    : rule.status === "rolled_back" ? ["bad", "Rolled back to everyone"]
    : rule.status === "rejected" ? ["neutral", "Rejected, on for everyone"]
    : ["neutral", "On for everyone"];

  const lockedReason = canApprove || isLive ? null
    : !edited && verdict.kind === "need_data" ? "Approval is locked until there are enough checkouts."
    : !edited && verdict.kind === "keep_all" ? "Nothing to approve. The offer stays on for everyone."
    : isEveryone(candidate.segment) ? "This is the same as keeping the offer for everyone."
    : edited ? "Approval is locked because your edited rule fails a check."
    : "Approval is locked because no option fits both limits. Try raising one in Step 1.";

  return (
    <>
      <Card id="step-1" title="Step 1: Set your limits">
        <div className="grid gap-x-10 gap-y-6 md:grid-cols-2">
          <Slider label="Max amount you want to spend per extra order" value={g.maxCost} display={inr(g.maxCost)} min={500} max={3000} step={50} ends={["₹500", "₹3,000"]} disabled={running} onChange={(maxCost) => setGuardrails({ maxCost })} />
          <Slider label="Max orders you can lose per 100 checkouts" value={g.maxLoss} display={g.maxLoss.toFixed(1)} min={0.5} max={5} step={0.1} ends={["0.5", "5.0"]} disabled={running} onChange={(maxLoss) => setGuardrails({ maxLoss })} />
        </div>
      </Card>

      <Card id="step-2" title="Step 2: Compare options and approve"
        aside={<button onClick={() => setDrawer(true)} className="text-sm font-medium text-blue-ink underline-offset-4 hover:underline">System and architecture</button>}>
        <OptionCards analysis={analysis} guardrails={g} optimal={optimal} edited={edited} />
      </Card>

      <div id="approve-and-sale" className="grid scroll-mt-16 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="min-w-0 space-y-5">
          <section aria-label="Approve" className="rounded-lg border border-line bg-white p-5">
            <Status tone={tone}>{label}</Status>
            <h2 className="mt-3 text-2xl font-bold tracking-tight" data-testid="headline">{brief.headline}</h2>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button className={`${btn.primary} !px-6 !py-3 !text-base`} disabled={!canApprove || isLive || running} onClick={() => approve("Dashboard")} data-testid="approve">
                {isLive ? "Approved" : edited ? "Approve Edited Rule" : "Approve Suggested Rule"}
              </button>
              <button className={btn.plain} disabled={running} onClick={() => setEditing(true)}>Edit rule</button>
              <button className={btn.plain} disabled={running || rule.status === "rejected" || (!canApprove && !approved)} onClick={() => reject("Dashboard")}>Reject</button>
              <button className={btn.plain} disabled={running || !canUndo} onClick={() => undo("Dashboard")}>Undo last change</button>
            </div>
            {lockedReason && <p className="mt-3 text-sm text-muted">{lockedReason}</p>}
            {approved && !checkGates(liveResult, g).pass && (
              <p className="mt-3 w-fit rounded bg-warn-soft px-3 py-2 text-sm text-warn">The live rule no longer passes every check. Consider undoing it.</p>
            )}
            {id !== "SAVE150" && <p className="mt-2 text-sm text-muted">The demo store only applies SAVE150, so changes here will not show at checkout.</p>}
          </section>

          <SaleStep run={run} frameIndex={frame} running={running} approved={approved} savedReason={savedReason}
            guardrails={g} saving={liveResult.monthlySaving} onRun={startSale} onReset={resetSale} />
        </div>
        <div className="xl:sticky xl:top-16">
          <WhatsAppPhone brief={brief} rule={rule} messages={messages} canApprove={canApprove} isLive={isLive} busy={running}
            onApprove={() => approve("WhatsApp")} onReject={() => reject("WhatsApp")} onUndo={() => undo("WhatsApp")} />
        </div>
      </div>

      <Evidence analysis={analysis} maxCost={g.maxCost} edited={edited} />
      {state.events.length > 0 && <LiveStream state={state} />}

      {editing && (
        <RuleEditor analysis={analysis} guardrails={g} initial={candidate.segment.categories.length ? candidate.segment : EVERYONE} edited={edited !== null}
          onUse={setDraft} onRestore={() => setDraft(null)} onClose={() => setEditing(false)} />
      )}
      {drawer && <ArchitectureDrawer onClose={() => setDrawer(false)} analysis={analysis} guardrails={g} candidate={candidate} rule={rule} />}
    </>
  );
}
