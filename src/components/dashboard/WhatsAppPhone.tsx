"use client";
import { useEffect, useRef } from "react";
import type { Brief } from "@/lib/brief";
import type { LiveRule } from "@/lib/offerConfig";

export interface Message {
  from: "ray" | "merchant";
  title?: string;
  text: string;
  alert?: boolean;
  undo?: boolean;
}

export function WhatsAppPhone({ brief, rule, messages, canApprove, isLive, busy, onApprove, onReject, onUndo }: {
  brief: Brief; rule: LiveRule; messages: Message[]; canApprove: boolean; isLive: boolean;
  /** A sale is running, so the rule can't be changed. */
  busy: boolean;
  onApprove: () => void; onReject: () => void; onUndo: () => void;
}) {
  const thread = useRef<HTMLDivElement>(null);
  const count = messages.length;
  // Scrolls inside the phone only, so the page itself stays put.
  useEffect(() => {
    if (thread.current) thread.current.scrollTo({ top: count ? thread.current.scrollHeight : 0, behavior: "smooth" });
  }, [count]);

  const reply = "w-full border-t border-[#e3e8ea] py-2.5 text-center text-sm font-medium text-[#00759c] hover:bg-[#f3f7f8] disabled:text-[#6b7a81] disabled:hover:bg-transparent";
  const bubble = "max-w-[92%] overflow-hidden rounded-lg rounded-tl-none bg-white text-sm";

  return (
    <section aria-label="RAY on WhatsApp" className="mx-auto w-full max-w-[22rem] rounded-[2.25rem] bg-[#111b21] p-2.5" data-testid="whatsapp">
      <div className="flex h-[35rem] flex-col overflow-hidden rounded-[1.75rem] bg-[#efe7de]">
        <div className="flex items-center gap-3 bg-[#075e54] px-4 py-3 text-white">
          <span className="flex size-9 items-center justify-center rounded-full bg-white text-sm font-bold text-[#075e54]">R</span>
          <div><h2 className="font-semibold leading-tight">RAY on WhatsApp</h2><p className="text-xs text-white/85">Razorpay business account</p></div>
        </div>
        <div ref={thread} tabIndex={0} aria-label="Messages" className="flex-1 space-y-3 overflow-y-auto p-3">
          <div className={bubble}>
            <div className="space-y-2 p-3">
              <p>Hi Stryde Athletics, here is your weekly offer check for {rule.experimentId}.</p>
              <p className="font-semibold">{brief.headline}</p>
              {brief.lines.map((l) => <p key={l}>{l}</p>)}
            </div>
            <button className={reply} disabled={!canApprove || isLive || busy} onClick={onApprove}>{isLive ? "Approved" : canApprove ? "Approve" : "Approve (locked)"}</button>
            <button className={reply} onClick={onReject} disabled={rule.status === "rejected" || busy}>Keep as is</button>
          </div>
          <div aria-live="polite" className="space-y-3">
            {messages.map((m, i) => m.from === "merchant" ? (
              <p key={i} className="unlock ml-auto w-fit rounded-lg rounded-tr-none bg-[#d9fdd3] px-3 py-2 text-sm">{m.text}</p>
            ) : (
              <div key={i} className={`unlock ${bubble} ${m.alert ? "border-l-4 border-bad" : ""}`} data-testid={m.alert ? "wa-alert" : undefined}>
                <div className="p-3">
                  {m.title && <p className={`font-semibold ${m.alert ? "text-bad" : ""}`}>{m.title}</p>}
                  <p>{m.text}</p>
                </div>
                {m.undo && <button className={reply} disabled={busy} onClick={onUndo}>Undo</button>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
