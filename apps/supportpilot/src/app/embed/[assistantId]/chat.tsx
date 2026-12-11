"use client";
import { useEffect, useRef, useState } from "react";

type Msg = { role: "visitor" | "assistant"; text: string };

function visitorId() {
  const k = "sp_visitor";
  let v = "";
  try { v = localStorage.getItem(k) ?? ""; } catch {}
  if (!/^[A-Za-z0-9_-]{8,64}$/.test(v)) {
    v = crypto.randomUUID().replace(/-/g, "");
    try { localStorage.setItem(k, v); } catch {}
  }
  return v;
}

/** Black or white, whichever is easier to read on the customer's brand colour (WCAG contrast). */
function readableOn(hex: string) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  const lum = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return 1.05 / (lum + 0.05) >= (lum + 0.05) / 0.05 ? "#ffffff" : "#000000";
}

export function Chat({ assistantId, name, business, welcome, color }: { assistantId: string; name: string; business: string; welcome: string; color: string }) {
  const [msgs, setMsgs] = useState<Msg[]>([{ role: "assistant", text: welcome }]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [showLead, setShowLead] = useState(false);
  const [leadSent, setLeadSent] = useState(false);
  const [leadError, setLeadError] = useState("");
  const endRef = useRef<HTMLDivElement>(null);
  const fg = readableOn(color);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [msgs, showLead]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const text = input.trim();
    if (!text || busy) return;
    setInput("");
    setMsgs((m) => [...m, { role: "visitor", text }]);
    setBusy(true);
    try {
      const res = await fetch(`/api/chat/${assistantId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId, visitorId: visitorId(), message: text }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      if (data.conversationId) setConversationId(data.conversationId);
      setMsgs((m) => [...m, { role: "assistant", text: data.reply }]);
      if (data.handover) setShowLead(true);
    } catch {
      setMsgs((m) => [...m, { role: "assistant", text: "Sorry, something went wrong. Please try again." }]);
    } finally {
      setBusy(false);
    }
  }

  async function sendLead(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setLeadError("");
    const fd = new FormData(e.currentTarget);
    const lastQuestion = [...msgs].reverse().find((m) => m.role === "visitor")?.text ?? "";
    const res = await fetch(`/api/lead/${assistantId}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ conversationId, visitorId: visitorId(), name: fd.get("name"), email: fd.get("email"), consent: fd.get("consent") === "on", question: String(fd.get("question") || lastQuestion) }),
    });
    if (res.ok) { setLeadSent(true); setShowLead(false); }
    else setLeadError((await res.json().catch(() => ({}))).error ?? "Please check your details.");
  }

  return (
    <main id="main" className="h-screen flex flex-col bg-white text-[15px]">
      <header className="px-4 py-3" style={{ background: color, color: fg }}>
        <h1 className="font-semibold leading-tight">{name}</h1>
        <p className="text-xs opacity-80">{business} · AI assistant, answers from our help articles</p>
      </header>
      <div className="flex-1 overflow-y-auto px-3 py-4 space-y-2.5 bg-paper" aria-live="polite">
        {msgs.map((m, i) => (
          <div key={i} className={`flex ${m.role === "visitor" ? "justify-end" : "justify-start"}`}>
            <p className={`max-w-[85%] rounded-2xl px-3.5 py-2 whitespace-pre-wrap ${m.role === "visitor" ? "rounded-br-sm" : "bg-white border border-line rounded-bl-sm"}`} style={m.role === "visitor" ? { background: color, color: fg } : undefined}>
              {m.text}
            </p>
          </div>
        ))}
        {busy && <p className="text-xs text-ink-3 px-2">Typing…</p>}
        {showLead && !leadSent && (
          <form onSubmit={sendLead} className="bg-white border border-line rounded-xl p-3 space-y-2">
            <p className="text-sm font-medium">Talk to the team</p>
            <label className="block text-xs font-medium">Your name<input name="name" required maxLength={100} autoComplete="name" className="mt-1 w-full h-9 rounded-md border border-line-2 px-2.5 text-sm font-normal" /></label>
            <label className="block text-xs font-medium">Your email<input name="email" type="email" required maxLength={200} autoComplete="email" className="mt-1 w-full h-9 rounded-md border border-line-2 px-2.5 text-sm font-normal" /></label>
            <label className="block text-xs font-medium">Your question (optional)<textarea name="question" maxLength={2000} className="mt-1 w-full rounded-md border border-line-2 px-2.5 py-1.5 text-sm font-normal" rows={2} /></label>
            <label className="flex items-start gap-2 text-xs text-ink-2">
              <input type="checkbox" name="consent" required className="mt-0.5 h-4 w-4" />
              <span>I agree that {business} may use my name, email and question to reply to me. <a href="/privacy" target="_blank" rel="noopener" className="underline">Privacy policy</a></span>
            </label>
            {leadError && <p role="alert" className="text-xs text-down">{leadError}</p>}
            <button className="w-full h-9 rounded-md text-sm font-medium" style={{ background: color, color: fg }}>Send to the team</button>
          </form>
        )}
        {leadSent && <p className="text-sm text-center text-up">Thanks! The team will reply by email.</p>}
        <div ref={endRef} />
      </div>
      <form onSubmit={send} className="border-t border-line p-2.5 flex gap-2">
        <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={1000} placeholder="Type your question…" aria-label="Message" className="flex-1 h-10 rounded-full border border-line-2 px-4 text-sm" />
        <button disabled={busy || !input.trim()} className="h-10 px-4 rounded-full text-sm font-medium disabled:opacity-50" style={{ background: color, color: fg }}>Send</button>
      </form>
      {!showLead && !leadSent && (
        <button onClick={() => setShowLead(true)} className="text-xs text-ink-2 pb-1 hover:text-ink underline">Prefer a human? Leave your email</button>
      )}
      <p className="text-[11px] text-ink-2 text-center px-3 pb-2">You are chatting with an AI. Your messages are stored by {business} and processed by an AI provider. <a href="/privacy" target="_blank" rel="noopener" className="underline">Privacy policy</a></p>
    </main>
  );
}
