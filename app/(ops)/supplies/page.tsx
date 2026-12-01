"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { AlertTriangle, CalendarClock, Database, LogIn, PackageOpen, PackagePlus, Plus, Search, ShoppingCart, Trash2, Truck } from "lucide-react";
import { toast } from "sonner";
import type { SupabaseClient } from "@supabase/supabase-js";
import { supabaseBrowser } from "@/lib/supabase/client";
import { supabaseConfigured } from "@/lib/supabase/config";
import { useOps } from "@/lib/client/ops";
import { Card, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Dialog } from "@/components/ui/dialog";
import { Field, Input, Select, Textarea, Segmented } from "@/components/ui/fields";
import { EmptyState, Skeleton } from "@/components/ui/misc";
import { timeAgo } from "@/lib/format";
import { cn } from "@/lib/utils";
import { burst } from "@/lib/client/burst";

interface Category { id: string; name: string }
interface Location { id: string; name: string; kind: string; area: string | null }
interface Product { id: string; sku: string; name: string; unit: string; category_id: string }
interface Summary { product_id: string; sku: string; name: string; unit: string; min_stock: number; tracks_expiry: boolean; category_id: string; category: string; usable_qty: number; expired_qty: number; expiring_30d_qty: number; next_expiry: string | null; locations: number }
interface Batch { id: string; quantity: number; expiry_date: string | null; batch_code: string | null; products: { name: string; unit: string } | null; stock_locations: { name: string } | null }
interface Order { id: string; ref: string; status: string; priority: string; incident_ref: string | null; deliver_to: string | null; notes: string | null; requested_by: string; created_at: string; supply_order_items: { quantity: number; products: { name: string; unit: string } | null }[] }
interface Data { categories: Category[]; locations: Location[]; products: Product[]; summary: Summary[]; batches: Batch[]; orders: Order[]; inventoryHidden: boolean }

const daysLeft = (d: string) => Math.round((new Date(d + "T00:00:00").getTime() - new Date(new Date().toDateString()).getTime()) / 86400000);
const ORDER_TONE: Record<string, "neutral" | "blue" | "amber" | "green" | "red"> = { requested: "amber", approved: "blue", dispatched: "blue", delivered: "green", cancelled: "neutral" };

/** Supplies & inventory — loaded live from Supabase as the signed-in user, so Row Level Security decides what is visible. */
export default function SuppliesPage() {
  const { isDispatcher, user } = useOps();
  const sb = supabaseBrowser();
  const [session, setSession] = useState<"checking" | "none" | "ok">("checking");
  const [uid, setUid] = useState<string | null>(null);
  const [data, setData] = useState<Data | null>(null); const [err, setErr] = useState("");
  const [tab, setTab] = useState<"stock" | "expiry" | "orders">("stock");
  const [cat, setCat] = useState("all"); const [q, setQ] = useState("");
  const [orderOpen, setOrderOpen] = useState(false); const [stockOpen, setStockOpen] = useState(false);

  const load = useCallback(async (c: SupabaseClient) => {
    const [cats, locs, prods, sum, batches, orders] = await Promise.all([
      c.from("supply_categories").select("id, name").order("name"),
      c.from("stock_locations").select("id, name, kind, area").order("name"),
      c.from("products").select("id, sku, name, unit, category_id").eq("active", true).order("name"),
      c.from("inventory_summary").select("*").order("name"),
      c.from("inventory_batches").select("id, quantity, expiry_date, batch_code, products(name, unit), stock_locations(name)").gt("quantity", 0).not("expiry_date", "is", null).order("expiry_date").limit(200),
      c.from("supply_orders").select("id, ref, status, priority, incident_ref, deliver_to, notes, requested_by, created_at, supply_order_items(quantity, products(name, unit))").order("created_at", { ascending: false }).limit(100),
    ]);
    const first = [cats, locs, prods, sum, orders].find((r) => r.error);
    if (first?.error) { setErr(first.error.message); return; }
    setErr("");
    setData({ categories: cats.data ?? [], locations: locs.data ?? [], products: prods.data ?? [], summary: (sum.data ?? []) as Summary[],
      batches: (batches.data ?? []) as unknown as Batch[], orders: (orders.data ?? []) as unknown as Order[], inventoryHidden: Boolean(batches.error) });
  }, []);

  useEffect(() => {
    if (!sb) return;
    let alive = true;
    void sb.auth.getUser().then(({ data: { user: u } }) => { if (!alive) return; setUid(u?.id ?? null); setSession(u ? "ok" : "none"); if (u) void load(sb); });
    // Realtime: stock and order changes stream in (each subscriber still only receives rows RLS allows).
    const ch = sb.channel("supplies").on("postgres_changes", { event: "*", schema: "public", table: "inventory_batches" }, () => void load(sb))
      .on("postgres_changes", { event: "*", schema: "public", table: "supply_orders" }, () => void load(sb)).subscribe();
    return () => { alive = false; void sb.removeChannel(ch); };
  }, [sb, load]);

  const rows = useMemo(() => (data?.summary ?? []).filter((s) => (cat === "all" || s.category_id === cat) && (!q.trim() || `${s.name} ${s.sku}`.toLowerCase().includes(q.trim().toLowerCase()))), [data, cat, q]);
  const stats = useMemo(() => data && ({
    products: data.summary.length,
    low: data.summary.filter((s) => s.usable_qty < s.min_stock).length,
    expiring: data.summary.reduce((n, s) => n + s.expiring_30d_qty, 0),
    expired: data.summary.reduce((n, s) => n + s.expired_qty, 0),
    openOrders: data.orders.filter((o) => ["requested", "approved", "dispatched"].includes(o.status)).length,
  }), [data]);

  const orderAction = async (o: Order, status: string) => {
    if (!sb) return;
    const res = status === "dispatched" ? await sb.rpc("dispatch_supply_order", { p_order: o.id }) : await sb.from("supply_orders").update({ status }).eq("id", o.id);
    if (res.error) toast.error(res.error.message); else { toast.success(`${o.ref} ${status}`); if (status === "delivered") burst({ x: innerWidth / 2, y: innerHeight / 2 }); void load(sb); }
  };

  /* ── States before data ── */
  if (!supabaseConfigured) return (
    <Shell><Card className="p-6"><EmptyState icon={<Database className="h-5 w-5" />} title="Connect Supabase to manage supplies"
      body="Add NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY to .env.local, run the SQL in supabase/migrations and supabase/seed_supplies.sql, then restart the app." /></Card></Shell>);
  if (session === "checking") return <Shell><Skeleton className="h-28" /><Skeleton className="mt-4 h-96" /></Shell>;
  if (session === "none") return (
    <Shell><Card className="p-6"><EmptyState icon={<LogIn className="h-5 w-5" />} title="Sign in with your Sentinel account to see live inventory"
      body={`You're using a demo account (${user.name}). Supplies are stored in Supabase and protected per user, so they need a real Supabase sign-in.`}
      action={<Link href="/login" className="inline-flex h-10 items-center rounded-lg bg-brand px-4 text-sm font-medium text-white">Go to sign in</Link>} /></Card></Shell>);
  if (err && !data) return <Shell><Card className="p-6"><EmptyState icon={<AlertTriangle className="h-5 w-5" />} title="Could not load supplies" body={err} action={<Button onClick={() => sb && load(sb)}>Retry</Button>} /></Card></Shell>;
  if (!data || !stats) return <Shell><Skeleton className="h-28" /><Skeleton className="mt-4 h-96" /></Shell>;

  return (
    <Shell actions={<div className="flex gap-2">
      {isDispatcher && <Button variant="secondary" onClick={() => setStockOpen(true)}><PackagePlus className="h-4 w-4" />Receive stock</Button>}
      {user.role !== "volunteer" && <Button onClick={() => setOrderOpen(true)}><ShoppingCart className="h-4 w-4" />Request supplies</Button>}</div>}>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[[stats.products, "Products tracked", PackageOpen, "text-brand bg-brand/12"], [stats.low, "Below reorder level", AlertTriangle, stats.low ? "text-crit bg-crit/12" : "text-ok bg-ok/12"],
          [stats.expiring, "Units expiring ≤ 30 days", CalendarClock, stats.expiring ? "text-warn bg-warn/12" : "text-ok bg-ok/12"], [stats.openOrders, "Open supply orders", Truck, "text-brand bg-brand/12"]].map(([v, l, I, c], i) => {
          const Icon = I as typeof Truck;
          return (
            <motion.div key={l as string} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.06 }} className="rounded-xl border border-line bg-card p-4">
              <div className="flex items-center justify-between"><span className="text-xs text-muted">{l as string}</span><span className={cn("grid h-8 w-8 place-items-center rounded-lg", c as string)}><Icon className="h-4 w-4" /></span></div>
              <p className="mt-3 font-mono text-3xl font-bold">{v as number}</p>
            </motion.div>);
        })}
      </div>
      {stats.expired > 0 && <p role="alert" className="mt-3 flex items-center gap-2 rounded-lg border border-crit/30 bg-crit/8 px-4 py-2.5 text-sm"><AlertTriangle className="h-4 w-4 text-crit" />{stats.expired} expired units are still on the shelves. They are excluded from usable stock and never dispatched.</p>}

      <Card className="mt-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line p-3">
          <Segmented value={tab} onChange={setTab} options={[{ value: "stock", label: "Inventory", count: data.summary.length }, { value: "expiry", label: "Expiry dates", count: data.batches.length }, { value: "orders", label: "Orders", count: data.orders.length }]} />
          {tab === "stock" && <div className="flex flex-wrap items-center gap-2">
            <div className="relative"><Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" /><Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search products" aria-label="Search products" className="h-9 w-48 pl-9" /></div>
            <Select value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Category" className="h-9 w-44"><option value="all">All categories</option>{data.categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select>
          </div>}
        </div>

        {tab === "stock" && (rows.length === 0 ? <EmptyState icon={<PackageOpen className="h-5 w-5" />} title="No products" body="Add products in Supabase or run supabase/seed_supplies.sql." /> : (
          <div className="overflow-x-auto"><table className="w-full min-w-[720px] text-sm">
            <thead><tr className="border-b border-line text-left text-[11px] uppercase tracking-wider text-muted"><th className="px-4 py-2.5">Product</th><th className="px-2">Category</th><th className="px-2">Usable stock</th><th className="px-2">Next expiry</th><th className="px-2">Locations</th></tr></thead>
            <tbody>{rows.map((s, i) => {
              const pct = Math.min(100, s.min_stock ? (s.usable_qty / (s.min_stock * 2)) * 100 : 100); const low = s.usable_qty < s.min_stock; const d = s.next_expiry ? daysLeft(s.next_expiry) : null;
              return (
                <motion.tr key={s.product_id} initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: Math.min(i, 12) * 0.02 }} className="border-b border-line/60 last:border-0 hover:bg-fg/3">
                  <td className="px-4 py-3"><p className="font-medium">{s.name}</p><p className="font-mono text-[11px] text-muted">{s.sku}</p></td>
                  <td className="px-2 text-muted">{s.category}</td>
                  <td className="w-64 px-2"><div className="flex items-center justify-between text-xs"><span className="font-mono font-semibold">{s.usable_qty} {s.unit}</span>{low ? <Badge tone="red">Below {s.min_stock}</Badge> : <span className="text-muted">min {s.min_stock}</span>}</div>
                    <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-elev"><motion.div className={cn("h-full rounded-full", low ? "bg-crit" : "bg-ok")} initial={{ width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.6 }} /></div></td>
                  <td className="px-2">{!s.tracks_expiry ? <span className="text-xs text-muted">Doesn&apos;t expire</span> : d === null ? <span className="text-xs text-muted">—</span> : <span className={cn("text-xs font-medium", d <= 14 ? "text-crit" : d <= 30 ? "text-warn" : "text-muted")}>{s.next_expiry} · {d} days</span>}
                    {s.expired_qty > 0 && <p className="text-[11px] text-crit">{s.expired_qty} expired</p>}</td>
                  <td className="px-2 text-muted">{s.locations}</td>
                </motion.tr>);
            })}</tbody></table></div>))}

        {tab === "expiry" && (data.inventoryHidden ? <EmptyState icon={<CalendarClock className="h-5 w-5" />} title="Batch details are restricted" body="Expiry dates per batch are visible to responders, dispatchers and admins." />
          : data.batches.length === 0 ? <EmptyState icon={<CalendarClock className="h-5 w-5" />} title="No dated stock" /> : (
          <ul className="divide-y divide-line">{data.batches.map((b) => { const d = daysLeft(b.expiry_date!); return (
            <li key={b.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
              <span className={cn("grid h-12 w-14 shrink-0 place-items-center rounded-lg text-center font-mono text-sm font-bold leading-tight", d < 0 ? "bg-crit text-white" : d <= 14 ? "bg-crit/15 text-crit" : d <= 30 ? "bg-warn/15 text-warn" : "bg-elev text-muted")}>{d < 0 ? "EXP" : d}<span className="block text-[9px] font-normal">{d < 0 ? `${-d}d ago` : "days"}</span></span>
              <span className="min-w-0 flex-1"><span className="block font-medium">{b.products?.name}</span><span className="block text-xs text-muted">{b.quantity} {b.products?.unit} · {b.stock_locations?.name}{b.batch_code ? ` · batch ${b.batch_code}` : ""}</span></span>
              <span className="text-xs text-muted">{b.expiry_date}</span>
            </li>); })}</ul>))}

        {tab === "orders" && (data.orders.length === 0 ? <EmptyState icon={<ShoppingCart className="h-5 w-5" />} title="No supply orders yet" body={user.role !== "volunteer" ? "Use “Request supplies” to raise one." : undefined} /> : (
          <ul className="divide-y divide-line">{data.orders.map((o) => (
            <li key={o.id} className="flex flex-wrap items-start gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="flex flex-wrap items-center gap-2"><span className="font-mono text-sm font-semibold">{o.ref}</span><Badge tone={ORDER_TONE[o.status]}>{o.status}</Badge>{o.priority === "urgent" && <Badge tone="red">Urgent</Badge>}{o.incident_ref && <Link href={`/incidents/${o.incident_ref}`} className="font-mono text-xs text-brand">{o.incident_ref}</Link>}<span className="text-[11px] text-muted">{timeAgo(o.created_at)}{o.requested_by === uid ? " · yours" : ""}</span></p>
                <p className="mt-1 text-sm">{o.supply_order_items.map((it) => `${it.quantity} ${it.products?.unit ?? ""} ${it.products?.name ?? ""}`).join(" · ")}</p>
                {(o.deliver_to || o.notes) && <p className="text-xs text-muted">{o.deliver_to ? `To: ${o.deliver_to}` : ""}{o.deliver_to && o.notes ? " · " : ""}{o.notes ?? ""}</p>}
              </div>
              <div className="flex flex-wrap gap-2">
                {isDispatcher && o.status === "requested" && <Button size="sm" onClick={() => orderAction(o, "approved")}>Approve</Button>}
                {isDispatcher && o.status === "approved" && <Button size="sm" onClick={() => orderAction(o, "dispatched")}><Truck className="h-3.5 w-3.5" />Dispatch</Button>}
                {isDispatcher && o.status === "dispatched" && <Button size="sm" variant="success" onClick={() => orderAction(o, "delivered")}>Mark delivered</Button>}
                {o.status === "requested" && (isDispatcher || o.requested_by === uid) && <Button size="sm" variant="ghost" onClick={() => orderAction(o, "cancelled")}>Cancel</Button>}
              </div>
            </li>))}</ul>))}
      </Card>
      <p className="mt-3 text-[11px] text-muted">Live from Supabase · dispatch uses the earliest-expiring usable stock first and never sends expired items.</p>

      {orderOpen && sb && <OrderDialog sb={sb} products={data.products} onClose={() => setOrderOpen(false)} onDone={() => load(sb)} />}
      {stockOpen && sb && <StockDialog sb={sb} products={data.products} locations={data.locations} onClose={() => setStockOpen(false)} onDone={() => load(sb)} />}
    </Shell>
  );
}

function Shell({ children, actions }: { children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div><h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Supplies &amp; inventory</h1><p className="mt-1 text-sm text-muted">Relief stock, expiry dates and supply orders — shared live across the team.</p></div>
        {actions}
      </div>
      {children}
    </div>
  );
}

function OrderDialog({ sb, products, onClose, onDone }: { sb: SupabaseClient; products: Product[]; onClose: () => void; onDone: () => void }) {
  const [lines, setLines] = useState([{ product: products[0]?.id ?? "", qty: 1 }]);
  const [priority, setPriority] = useState("normal"); const [incident, setIncident] = useState(""); const [to, setTo] = useState(""); const [notes, setNotes] = useState(""); const [busy, setBusy] = useState(false);
  const valid = lines.every((l) => l.product && l.qty > 0) && new Set(lines.map((l) => l.product)).size === lines.length && (!incident || /^RQ-\d{3,6}$/i.test(incident.trim()));
  const submit = async () => {
    setBusy(true);
    // requested_by defaults to auth.uid() in the database; RLS only lets you create orders for yourself.
    const { data: o, error } = await sb.from("supply_orders").insert({ priority, incident_ref: incident.trim().toUpperCase() || null, deliver_to: to.trim() || null, notes: notes.trim() || null }).select("id, ref").single();
    if (error || !o) { toast.error(error?.message ?? "Could not create order"); setBusy(false); return; }
    const { error: e2 } = await sb.from("supply_order_items").insert(lines.map((l) => ({ order_id: o.id, product_id: l.product, quantity: l.qty })));
    setBusy(false);
    if (e2) { toast.error(e2.message); return; }
    toast.success(`${o.ref} requested`); onDone(); onClose();
  };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()} title="Request supplies" description="A coordinator approves and dispatches it from the nearest stock.">
      <div className="space-y-3">
        {lines.map((l, i) => (
          <div key={i} className="flex items-end gap-2">
            <Field label={i === 0 ? "Product" : ""} className="flex-1"><Select value={l.product} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, product: e.target.value } : x)))}>{products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}</Select></Field>
            <Field label={i === 0 ? "Qty" : ""} className="w-24"><Input type="number" min={1} value={l.qty} onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, qty: Math.max(0, Number(e.target.value) || 0) } : x)))} /></Field>
            {lines.length > 1 && <Button variant="ghost" size="icon" aria-label="Remove line" onClick={() => setLines(lines.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>}
          </div>))}
        <Button variant="outline" size="sm" onClick={() => setLines([...lines, { product: products.find((p) => !lines.some((l) => l.product === p.id))?.id ?? "", qty: 1 }])}><Plus className="h-3.5 w-3.5" />Add item</Button>
        <div className="grid grid-cols-2 gap-3"><Field label="Priority"><Select value={priority} onChange={(e) => setPriority(e.target.value)}><option value="normal">Normal</option><option value="urgent">Urgent</option></Select></Field>
          <Field label="Incident (optional)" hint="e.g. RQ-1032"><Input value={incident} onChange={(e) => setIncident(e.target.value)} className="font-mono" /></Field></div>
        <Field label="Deliver to (optional)"><Input value={to} onChange={(e) => setTo(e.target.value)} placeholder="e.g. Bellandur relief point" /></Field>
        <Field label="Notes (optional)"><Textarea value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={500} /></Field>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!valid} loading={busy} onClick={submit}>Submit request</Button></div>
      </div>
    </Dialog>
  );
}

function StockDialog({ sb, products, locations, onClose, onDone }: { sb: SupabaseClient; products: Product[]; locations: Location[]; onClose: () => void; onDone: () => void }) {
  const [product, setProduct] = useState(products[0]?.id ?? ""); const [loc, setLoc] = useState(locations[0]?.id ?? "");
  const [qty, setQty] = useState(1); const [batch, setBatch] = useState(""); const [expiry, setExpiry] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async () => {
    setBusy(true);
    const { error } = await sb.from("inventory_batches").insert({ product_id: product, location_id: loc, quantity: qty, batch_code: batch.trim() || null, expiry_date: expiry || null });
    setBusy(false);
    if (error) { toast.error(error.message); return; }
    toast.success("Stock received"); onDone(); onClose();
  };
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()} title="Receive stock" description="Adds a new batch. Each batch keeps its own expiry date.">
      <div className="space-y-3">
        <Field label="Product"><Select value={product} onChange={(e) => setProduct(e.target.value)}>{products.map((p) => <option key={p.id} value={p.id}>{p.name} ({p.unit})</option>)}</Select></Field>
        <Field label="Location"><Select value={loc} onChange={(e) => setLoc(e.target.value)}>{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</Select></Field>
        <div className="grid grid-cols-3 gap-3"><Field label="Quantity"><Input type="number" min={1} value={qty} onChange={(e) => setQty(Math.max(0, Number(e.target.value) || 0))} /></Field>
          <Field label="Batch code"><Input value={batch} onChange={(e) => setBatch(e.target.value)} /></Field>
          <Field label="Expiry date"><Input type="date" value={expiry} onChange={(e) => setExpiry(e.target.value)} /></Field></div>
        <div className="flex justify-end gap-2"><Button variant="ghost" onClick={onClose}>Cancel</Button><Button disabled={!product || !loc || qty < 1} loading={busy} onClick={submit}>Add batch</Button></div>
      </div>
    </Dialog>
  );
}
