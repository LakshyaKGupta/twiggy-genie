"use client";

import Link from "next/link";
import { use, useEffect, useRef, useState } from "react";
import { commerce, errorText } from "../../client-api";

type Order = { order_id: string; status: string; eta_min: number; timeline: { status: string; at: string }[] };
const statuses: Record<string, string> = {
  PLACED: "Placed", ACCEPTED: "Accepted", PREPARING: "Preparing", OUT_FOR_DELIVERY: "Out for delivery",
  DELIVERED: "Delivered", CANCELLED: "Cancelled",
};

export default function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [order, setOrder] = useState<Order | null>(null);
  const [error, setError] = useState("");
  const [cancelError, setCancelError] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const revision = useRef(0);

  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      const started = revision.current;
      try {
        const current = await commerce<Order>("track_order", {order_id: id});
        if (!active || started !== revision.current) return;
        setOrder(current); setError("");
        if (current.status === "CANCELLED" || current.status === "DELIVERED") return;
      } catch (err) { if (!active || started !== revision.current) return; setError(errorText(err)); }
      if (active) timer = setTimeout(poll, 5000);
    }
    void poll();
    return () => { active = false; clearTimeout(timer); };
  }, [id, refresh]);

  async function cancelOrder() {
    revision.current++;
    setBusy(true); setCancelError("");
    try { setOrder(await commerce<Order>("cancel_order", {order_id:id})); }
    catch (err) { setCancelError(errorText(err)); }
    finally { setBusy(false); setRefresh(value => value+1); }
  }
  return <main className="account-page"><Link href="/orders">All orders</Link><h1>Order tracking</h1>
    {!order && !error && <p role="status">Loading order…</p>}
    {error && <p role="alert">{error} <button onClick={() => setRefresh(value => value + 1)}>Refresh</button></p>}
    {order && <>
      <p>Order <code>{order.order_id}</code></p>
      <h2>{statuses[order.status]}</h2>
      {order.status !== "CANCELLED" && order.status !== "DELIVERED" && <p>Estimated arrival in {order.eta_min} min</p>}
      <ol className="timeline">{order.timeline.map(event => <li key={event.status} aria-current={event.status === order.status ? "step" : undefined}>
        <span>{statuses[event.status]}</span>{" "}
        <time dateTime={event.at}>{new Date(event.at).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"})}</time>
      </li>)}</ol>
      {["PLACED","ACCEPTED"].includes(order.status) && <button className="secondary" disabled={busy} onClick={cancelOrder}>{busy ? "Cancelling…" : "Cancel order"}</button>}
      {cancelError && <p role="alert">{cancelError}</p>}
    </>}
  </main>;
}
