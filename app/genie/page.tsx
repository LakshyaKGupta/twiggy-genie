"use client";

import Link from "next/link";
import {useRouter} from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import type { Preview, Trace } from "@/lib/agent/turn";
import { checkResponse, commerce, errorText, rupees } from "../client-api";
import { readTurn, type Turn } from "../reply";
import VoiceControls from "./voice";

type Cart = Preview["snapshot"] & { restaurant_name?: string };
type Message = { id: string; role: "user"; text: string } | { id: string; role: "assistant"; turn: Turn };
const examples = [
  "Find me a spicy vegetarian dinner under ₹350.",
  "What Jain dishes can arrive within 30 minutes?",
  "Find a biryani under ₹300, no peanuts.",
  "Suggest a mild dosa for lunch.",
];
function traceSummary(trace: Trace) {
  if (trace.failed) return String(trace.result.message ?? "Request declined");
  if (Array.isArray(trace.result.dishes)) return trace.result.dishes.length + " matching dishes";
  if (Array.isArray(trace.result.restaurants)) return trace.result.restaurants.length + " restaurants";
  if (typeof trace.result.total_paise === "number") return "Cart total " + rupees(trace.result.total_paise);
  if (trace.result.confirmation_id) return "Preview created";
  return String(trace.result.status ?? "Completed");
}
function TraceRows({ traces }: { traces: Trace[] }) {
  return traces.map((trace, index) => <details key={index} className="tool-row">
    <summary>{trace.name} · {traceSummary(trace)} · {trace.ms} ms</summary>
    <pre>{JSON.stringify(trace.args, null, 2)}</pre>
  </details>);
}

export default function Genie() {
  const router = useRouter();
  const [cart, setCart] = useState<Cart | null>(null);
  const [diet, setDiet] = useState("");
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [messages, setMessages] = useState<Message[]>([]);
  const [draft, setDraft] = useState("");
  const [stream, setStream] = useState("");
  const [error, setError] = useState("");
  const [checkOrders, setCheckOrders] = useState(false);
  const [cartError, setCartError] = useState("");
  const [working, setWorking] = useState(false);
  const [voiceBusy, setVoiceBusy] = useState(false);
  const [voiceDraft, setVoiceDraft] = useState(false);
  const [now, setNow] = useState(0);
  const thread = useRef<string | undefined>(undefined);
  const lock = useRef(false);
  const sheet = useRef<HTMLDialogElement>(null);
  const latest = messages.at(-1);
  const pending = latest?.role === "assistant" ? latest.turn.preview : null;
  const refreshCart = useCallback(async () => {
    try {
      const result = await commerce<Cart>("view_cart");
      setCart(previous => previous && previous.cart_id === result.cart_id && previous.version > result.version ? previous : result);
      setCartError("");
    }
    catch (err) { setCartError(errorText(err)); }
  }, []);
  useEffect(() => {
    const suggested = new URLSearchParams(window.location.search).get("prompt");
    if (suggested) sessionStorage.setItem("twiggy:draft", suggested.slice(0, 2000));
    fetch("/api/profile").then(async r => {
      await checkResponse(r);
      const profile = await r.json();
      if (!profile) { router.push("/onboarding"); return; }
      const saved = sessionStorage.getItem("twiggy:draft");
      if (saved) setDraft(previous => previous || saved);
      setDiet(profile.diet);
      await refreshCart();
    }).catch(err => setCartError(errorText(err)));
  }, [refreshCart, loadAttempt, router]);
  useEffect(() => {
    function refreshVisibleCart() {
      if (!document.hidden && diet && !lock.current) void refreshCart();
    }
    document.addEventListener("visibilitychange", refreshVisibleCart);
    return () => document.removeEventListener("visibilitychange", refreshVisibleCart);
  }, [diet, refreshCart]);
  useEffect(() => {
    if (!pending) return;
    const timeout = window.setTimeout(() => setNow(Date.now()), Math.max(0, Date.parse(pending.expires_at) - Date.now()));
    return () => window.clearTimeout(timeout);
  }, [pending]);

  async function send(message: string, action?: "confirm" | "dismiss", replyTo?: string) {
    const text = message.trim();
    if (!text || lock.current || voiceBusy) return;
    lock.current = true; setWorking(true); setError(""); setCheckOrders(false); setStream(""); setDraft(""); setVoiceDraft(false);
    setMessages(previous => [...previous, { id: crypto.randomUUID(), role: "user", text }]);
    try {
      const response = await fetch("/api/chat", {
        method: "POST", headers: { "Content-Type": "application/json", Accept: action ? "application/json" : "application/x-ndjson" },
        body: JSON.stringify({ message: text, thread: thread.current, action, replyTo }),
      });
      const turn = await readTurn(response, delta => setStream(previous => previous + delta));
      thread.current = turn.thread;
      setMessages(previous => [...previous, { id: turn.id, role: "assistant", turn }]);
    } catch (err) {
      setCheckOrders(action === "confirm");
      setError(action === "confirm" ? "The confirmation response was interrupted. Check Orders before trying again." : errorText(err));
    }
    finally { await refreshCart(); setStream(""); lock.current = false; setWorking(false); }
  }
  async function changeItem(id: string, quantity: number) {
    if (lock.current) return;
    lock.current = true; setWorking(true); setCartError("");
    try { setCart(await commerce<Cart>("add_to_cart", { dish_id: id, quantity })); }
    catch (err) { setCartError(errorText(err)); }
    finally { lock.current = false; setWorking(false); }
  }
  function submit(event: FormEvent) {
    event.preventDefault();
    if (voiceDraft && /^(yes|confirm|haan)[.!]?$/i.test(draft.trim())) {
      setError("Use the Confirm button on the order preview.");
      return;
    }
    sessionStorage.removeItem("twiggy:draft");
    void send(draft);
  }
  const cartContents = <>
    {cartError && <div role="alert"><p>{cartError}</p><button onClick={() => setLoadAttempt(value => value + 1)}>Reload cart</button></div>}
    {!cart && !cartError && <p>Loading cart…</p>}
    {cart && <>
      {cart.restaurant_id && <p><strong>{cart.restaurant_name ?? "Restaurant " + cart.restaurant_id}</strong></p>}
      {cart.items.length === 0 ? <p>Your cart is empty.</p> :
        <ul className="cart-list">{cart.items.map(item => <li key={item.dish_id}>
          <strong>{item.name}</strong><span>{rupees(item.price_paise)} each</span>
          <div className="quantity">
            <button disabled={working} aria-label={"Decrease " + item.name} onClick={() => changeItem(item.dish_id, item.quantity - 1)}>−</button>
            <span>{item.quantity}</span>
            <button disabled={working || item.quantity >= 999} aria-label={"Increase " + item.name} onClick={() => changeItem(item.dish_id, item.quantity + 1)}>+</button>
          </div>
        </li>)}</ul>}
      <p className="cart-total">Total <strong>{rupees(cart.total_paise)}</strong></p>
      {cart.items.length > 0 && <p>Estimated arrival in {cart.eta_min} min</p>}
      <div className="tags">{diet && <span>{diet} profile</span>}{cart.exclude_allergens.map(a => <span key={a}>{a.replaceAll("_", " ")} filter on</span>)}</div>
      {cart.warnings.map(w => <p key={w} role="alert">{w.replaceAll("_", " ").toLowerCase()}</p>)}
    </>}
  </>;

  return <main className="genie-layout">
    <section className="conversation"><header className="genie-heading"><span className="eyebrow">YOUR FOOD ASSISTANT</span><h1>Order with Genie</h1></header>
      {!messages.length && <><p>What would you like to eat?</p>
        <div className="examples">{examples.map(text => <button key={text} disabled={working || voiceBusy || !diet} onClick={() => send(text)}>{text}</button>)}</div></>}
      {messages.map(message => {
        if (message.role === "user") return <article key={message.id} className="bubble user"><b>You</b><p>{message.text}</p></article>;
        const { turn } = message;
        const preview = turn.preview;
        const expired = preview && now >= Date.parse(preview.expires_at);
        const stale = preview && (latest?.id !== message.id || cart && cart.version !== preview.snapshot.version);
        const active = !expired && !stale && !working && !voiceBusy && Boolean(cart);
        return <article key={message.id} className="bubble"><b>Genie</b><p>{turn.text}</p>
          <TraceRows traces={turn.traces}/>
          {preview && <section className="preview"><h2>{preview.second ? "Confirm high-value order" : "Review order"}</h2>
            <ul>{preview.snapshot.items.map(item => <li key={item.dish_id}>{item.quantity} × {item.name} ({rupees(item.price_paise)} each)</li>)}</ul>
            <p><strong>{rupees(preview.snapshot.total_paise)}</strong> · {preview.snapshot.eta_min} min</p>
            {expired ? <p>Preview expired. Ask Genie for a new preview.</p> : stale ? <p>This preview is closed.</p> : <>
              <p>Expires at {new Date(preview.expires_at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</p>
              <button disabled={!active} onClick={() => send("Confirm", "confirm", turn.id)}>Confirm{preview.second ? " again" : ""}</button>{" "}
              <button className="secondary" disabled={!active} onClick={() => send("Cancel", "dismiss", turn.id)}>Cancel</button>
            </>}
          </section>}
          {turn.orderId && <Link href={"/orders/" + turn.orderId}>Track order</Link>}
        </article>;
      })}
      {working && <p role="status">{stream || "Working…"}</p>}
      {error && <p role="alert">{error}{checkOrders && <> <Link href="/orders">View orders</Link></>}</p>}
      <form onSubmit={submit} className="composer">
        <label htmlFor="request">Message Genie</label>
        <textarea id="request" placeholder="Something spicy under ₹300…" value={draft} maxLength={2000}
          onChange={event => setDraft(event.target.value)} required />
        <button disabled={working || voiceBusy || !diet || !draft.trim()}>Send</button>
        <VoiceControls disabled={working || !diet} reply={latest?.role === "assistant" ? latest.turn : undefined}
          onBusy={setVoiceBusy} onTranscript={text => {
            setDraft(text);
            setVoiceDraft(true);
            setError("");
          }} />
      </form>
    </section>
    <aside className="desktop-cart"><h2>Your cart</h2>{cartContents}</aside>
    <button className="mobile-cart" onClick={() => sheet.current?.showModal()}>View cart{cart ? " · " + rupees(cart.total_paise) : ""}</button>
    <dialog ref={sheet} aria-labelledby="cart-heading" className="cart-sheet"><div className="sheet-heading"><h2 id="cart-heading">Your cart</h2>
      <button className="secondary" onClick={() => sheet.current?.close()}>Close</button></div>{cartContents}</dialog>
  </main>;
}
