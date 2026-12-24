"use client";
/** State shared by the storefront and dashboard through localStorage, live across tabs. */
import { useSyncExternalStore } from "react";
import { DEFAULT_GUARDRAILS, EXPERIMENT_IDS, type ExperimentId, type Guardrails, type Segment } from "./offerEngine";
import { EVERYONE, OffersConfigService, baselineRule, type Actor, type LiveRule, type RuleStatus } from "./offerConfig";

const KEY = "ray-offerlens:v2";
const LOCAL_EVENT = "ray-offerlens:change";

export interface CheckoutEvent {
  id: string;
  ts: number;
  shopper: string;
  phoneHash: string;
  isNew: boolean;
  product: string;
  qty: number;
  cartValue: number;
  discount: number;
  paid: number;
  source: "auto" | "code" | "none";
  code: string | null;
  bucket: "live" | "holdout";
  ruleVersion: number;
  method: string;
}

export interface AuditEntry {
  id: string;
  ts: number;
  experimentId: ExperimentId;
  actor: Actor;
  text: string;
}

export interface SharedState {
  rules: Record<ExperimentId, LiveRule>;
  /** The rule before the last change, for undo. */
  previous: Partial<Record<ExperimentId, LiveRule>>;
  guardrails: Guardrails;
  events: CheckoutEvent[];
  audit: AuditEntry[];
  /** When the demo was last reset. */
  resetAt: number;
}

const INITIAL: SharedState = {
  rules: Object.fromEntries(EXPERIMENT_IDS.map((id) => [id, baselineRule(id)])) as SharedState["rules"],
  previous: {},
  guardrails: DEFAULT_GUARDRAILS,
  events: [],
  audit: [],
  resetAt: 0,
};

let cachedRaw: string | null = null;
let cached: SharedState = INITIAL;

function read(): SharedState {
  let raw: string | null = null;
  try {
    raw = localStorage.getItem(KEY);
  } catch {
    return cached;
  }
  if (raw === cachedRaw) return cached;
  cachedRaw = raw;
  try {
    const p = raw ? (JSON.parse(raw) as Partial<SharedState>) : {};
    cached = { ...INITIAL, ...p, rules: { ...INITIAL.rules, ...p.rules } };
  } catch {
    cached = INITIAL;
  }
  return cached;
}

/** Always starts from what is in localStorage, so another tab's change is not lost. */
function update(change: (s: SharedState) => SharedState) {
  const next = change(read());
  const raw = JSON.stringify(next);
  cached = next;
  cachedRaw = raw;
  try {
    localStorage.setItem(KEY, raw);
  } catch {
    // Storage blocked or full: this tab still works, but other tabs will not see the change.
  }
  window.dispatchEvent(new Event(LOCAL_EVENT));
}

function subscribe(onChange: () => void) {
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY || e.key === null) onChange();
  };
  window.addEventListener("storage", onStorage);
  window.addEventListener(LOCAL_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onStorage);
    window.removeEventListener(LOCAL_EVENT, onChange);
  };
}

export function useSharedState(): SharedState {
  return useSyncExternalStore(subscribe, read, () => INITIAL);
}

const noop = () => () => {};
/** False on the server and first paint, true afterwards. */
export function useMounted(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}

function uid() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function audit(s: SharedState, experimentId: ExperimentId, actor: Actor, text: string): AuditEntry[] {
  return [{ id: uid(), ts: Date.now(), experimentId, actor, text }, ...s.audit].slice(0, 50);
}

export function changeRule(
  experimentId: ExperimentId, status: RuleStatus, segment: Segment, actor: Actor, text: string,
) {
  update((s) => {
    const current = s.rules[experimentId];
    const next = OffersConfigService.cloneAndSwap(current, { status, segment, actor }, Date.now());
    return {
      ...s,
      rules: { ...s.rules, [experimentId]: next },
      previous: { ...s.previous, [experimentId]: current },
      audit: audit(s, experimentId, actor, text),
    };
  });
}

export function undoRule(experimentId: ExperimentId, actor: Actor) {
  update((s) => {
    const prev = s.previous[experimentId];
    if (!prev) return s;
    const next = OffersConfigService.cloneAndSwap(
      s.rules[experimentId], { status: prev.status, segment: prev.segment, actor }, Date.now(),
    );
    const previous = { ...s.previous };
    delete previous[experimentId];
    return {
      ...s,
      rules: { ...s.rules, [experimentId]: next },
      previous,
      audit: audit(s, experimentId, actor, "Undid the last change"),
    };
  });
}

export function rollBack(experimentId: ExperimentId, text: string) {
  changeRule(experimentId, "rolled_back", EVERYONE, "Circuit breaker", text);
}

export function setGuardrails(g: Partial<Guardrails>) {
  update((s) => ({ ...s, guardrails: { ...s.guardrails, ...g } }));
}

export function logCheckout(event: Omit<CheckoutEvent, "id" | "ts">): string {
  const id = `pay_demo_${uid()}`;
  update((s) => ({ ...s, events: [{ ...event, id, ts: Date.now() }, ...s.events].slice(0, 100) }));
  return id;
}

export function resetDemo() {
  update(() => ({ ...INITIAL, resetAt: Date.now() }));
}
