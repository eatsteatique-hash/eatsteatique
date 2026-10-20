import { useEffect, useState } from "react";
import { Scanner } from "@yudiel/react-qr-scanner";
import { api } from "../lib/api";

const tokenKey = "coffee-admin-token";
const money = (amount) => new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(Number(amount || 0));

function CameraScanner({ onScan }) {
    const [paused, setPaused] = useState(false);
    return <div className="mt-4 max-w-md"><Scanner paused={paused} onScan={(codes) => { if (codes?.[0]?.rawValue) { setPaused(true); onScan(codes[0].rawValue); } }} onError={() => {}} constraints={{ facingMode: "environment" }} /></div>;
}

export default function Admin() {
    const [token, setToken] = useState(() => localStorage.getItem(tokenKey) || "");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [orders, setOrders] = useState([]);
    const [order, setOrder] = useState(null);
    const [scanText, setScanText] = useState("");
    const [scanResult, setScanResult] = useState("");
    const [error, setError] = useState("");
    const [camera, setCamera] = useState(false);
    const [screen, setScreen] = useState("orders");
    const [announcements, setAnnouncements] = useState([]);
    const [products, setProducts] = useState([]);
    const [discounts, setDiscounts] = useState([]);
    const [priceDrafts, setPriceDrafts] = useState({});
    const auth = token ? { Authorization: `Bearer ${token}` } : {};

    async function loadOrders() {
        const result = await api("/admin/orders", { headers: auth });
        setOrders(result.data || []);
        const d = await api("/admin/discounts", { headers: auth }); setDiscounts(d.data || []);
    }
    useEffect(() => {
        if (!token) return;
        api("/admin/auth/me", { headers: auth }).then(loadOrders).catch(() => {
            localStorage.removeItem(tokenKey); setToken(""); setError("Your admin session expired. Please sign in again.");
        });
    }, [token]);

    async function login(event) {
        event.preventDefault(); setError("");
        try { const r = await api("/admin/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }); localStorage.setItem(tokenKey, r.token); setToken(r.token); setPassword(""); }
        catch (e) { setError(e.message); }
    }
    function logout() {
        api("/admin/auth/logout", { method: "POST", headers: auth }).catch(() => {});
        localStorage.removeItem(tokenKey); setToken(""); setOrders([]); setOrder(null);
    }
    async function scan(value = scanText) {
        setError(""); setScanResult(""); setScanText(value);
        try {
            if (/^\d{8}-\d{4}$/.test(value.trim())) {
                const found = await api(`/admin/orders?search=${encodeURIComponent(value.trim())}`, { headers: auth });
                const match = (found.data || []).find((item) => item.order_number === value.trim());
                if (!match) { setOrder(null); setScanResult("not_found"); return; }
                const full = await api(`/admin/orders/${match.id}`, { headers: auth }); setOrder(full.data); setScanResult(match.status === "pending" ? "valid" : match.status === "cancelled" ? "cancelled" : match.status === "expired" ? "expired" : "already_validated"); return;
            }
            const r = await api("/admin/orders/scan", { method: "POST", headers: auth, body: JSON.stringify({ token: value.trim() }) });
            setOrder(r.order); setScanResult(r.scan_result);
        } catch (e) { setError(e.message); }
    }
    async function validate() {
        if (!order) return;
        try { const r = await api(`/admin/orders/${order.id}/validate`, { method: "POST", headers: auth }); setOrder(r.data); setScanResult("validated"); await loadOrders(); }
        catch (e) { setError(e.message); setScanResult(e.reason || "already_validated"); }
    }
    async function changeStatus(status) {
        try { const r = await api(`/admin/orders/${order.id}/status`, { method: "PATCH", headers: auth, body: JSON.stringify({ status }) }); setOrder(r.data); await loadOrders(); }
        catch (e) { setError(e.message); }
    }
    async function openManager(which) {
        setScreen(which); setError("");
        try {
            if (which === "announcements") { const r = await api("/admin/announcements", { headers: auth }); setAnnouncements(r.data?.data || []); }
            if (which === "menu") { const r = await api("/admin/products", { headers: auth }); setProducts(r.data?.data || []); }
        } catch (e) { setError(e.message); }
    }
    async function announcementAction(item, action) {
        try { if (action === "delete") await api(`/admin/announcements/${item.id}`, { method: "DELETE", headers: auth }); else await api(`/admin/announcements/${item.id}/${action}`, { method: "POST", headers: auth }); await openManager("announcements"); }
        catch (e) { setError(e.message); }
    }
    async function createAnnouncement(event) {
        event.preventDefault(); const form = new FormData(event.currentTarget);
        try { await api("/admin/announcements", { method: "POST", headers: auth, body: JSON.stringify({ title: form.get("title"), body: form.get("body"), type: form.get("type") }) }); event.currentTarget.reset(); await openManager("announcements"); }
        catch (e) { setError(e.message); }
    }
    async function saveVariant(variant, toggleAvailability = false) {
        try { await api(`/admin/variants/${variant.id}`, { method: "PATCH", headers: auth, body: JSON.stringify({ price: priceDrafts[variant.id] ?? variant.price, is_available: toggleAvailability ? !variant.is_available : variant.is_available }) }); await openManager("menu"); }
        catch (e) { setError(e.message); }
    }
    async function applyDiscount(discountId) {
        try { const r = await api(`/admin/orders/${order.id}/discount`, { method: "POST", headers: auth, body: JSON.stringify({ discount_id: discountId || null }) }); setOrder(r.data); }
        catch (e) { setError(e.message); }
    }
    async function recordCashPayment() {
        try { await api(`/admin/orders/${order.id}/payments`, { method: "POST", headers: auth, body: JSON.stringify({ method: "cash", amount: order.total, amount_tendered: order.total, change_given: 0 }) }); }
        catch (e) { setError(e.message); }
    }

    if (!token) return <main className="min-h-screen bg-[#f5eddf] px-5 py-12 text-[#201a15]"><form onSubmit={login} className="mx-auto max-w-md border border-[#b9aa94] bg-[#fbf6ec] p-8"><p className="text-xs uppercase tracking-widest text-[#667650]">Eats Teatique</p><h1 className="mt-2 font-serif text-3xl">Admin sign in</h1><label className="mt-6 block text-sm">Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="mt-2 block w-full border p-3" /></label><label className="mt-4 block text-sm">Password<input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="mt-2 block w-full border p-3" /></label>{error && <p role="alert" className="mt-4 text-sm text-red-800">{error}</p>}<button className="mt-6 w-full bg-[#35442d] px-5 py-3 text-sm font-semibold text-white">Sign in</button></form></main>;

    return <main className="min-h-screen bg-[#f5eddf] px-5 py-8 text-[#201a15] sm:px-8"><div className="mx-auto max-w-6xl"><header className="flex items-center justify-between border-b border-[#8b7d69]/35 pb-5"><div><p className="text-xs uppercase tracking-widest text-[#667650]">Eats Teatique</p><h1 className="font-serif text-3xl">Order desk</h1></div><button onClick={logout} className="border border-[#35442d] px-4 py-2 text-sm">Sign out</button></header>
        {error && <p role="alert" className="mt-4 border border-red-300 bg-white p-3 text-sm text-red-800">{error}</p>}
        <nav className="mt-6 flex flex-wrap gap-2">{[["orders","Orders"],["announcements","Announcements"],["menu","Menu & prices"]].map(([id,label]) => <button key={id} onClick={() => id === "orders" ? setScreen(id) : openManager(id)} className={`border px-4 py-2 text-sm ${screen === id ? "bg-[#35442d] text-white" : "border-[#35442d]"}`}>{label}</button>)}</nav>
        {screen === "orders" && <section className="mt-7 grid gap-7 lg:grid-cols-[1fr_1fr]"><div className="border border-[#b9aa94] bg-[#fbf6ec] p-5"><h2 className="font-serif text-2xl">Scan or find an order</h2><p className="mt-2 text-sm text-[#756557]">Scan the QR token, paste it, or enter the order number.</p><form onSubmit={(e) => { e.preventDefault(); scan(); }} className="mt-4 flex gap-2"><input value={scanText} onChange={(e) => setScanText(e.target.value)} className="min-w-0 flex-1 border p-3" placeholder="Token or YYYYMMDD-0001" /><button className="bg-[#35442d] px-4 text-sm font-semibold text-white">Find</button></form><button onClick={() => setCamera((v) => !v)} className="mt-4 border border-[#35442d] px-4 py-2 text-sm">{camera ? "Close camera" : "Use camera"}</button>{camera && <CameraScanner onScan={(value) => scan(value)} />}{scanResult && <p className="mt-4 text-sm font-semibold">Scan result: {scanResult.replaceAll("_", " ")}</p>}
          {order && <article className="mt-5 border-t border-[#b9aa94] pt-4"><p className="text-xs uppercase text-[#667650]">{order.order_number} · {order.status}</p><h3 className="mt-1 font-serif text-xl">{order.customer_name}</h3><p className="text-sm">{order.customer_phone || "No phone provided"} · {order.order_type.replaceAll("_", " ")}</p><ul className="mt-3 space-y-2 text-sm">{order.items?.map((item, i) => <li key={i}>{item.quantity} × {item.product_name} {item.size_label} — {money(item.line_total)}{item.addons?.map((addon, j) => <span key={j} className="block pl-4 text-xs">+ {addon.quantity} × {addon.addon_name}</span>)}</li>)}</ul><p className="mt-3 border-t pt-3 text-right font-semibold">Total {money(order.total)}</p>{!["completed","cancelled","expired"].includes(order.status) && <div className="mt-3 flex flex-wrap gap-2"><select aria-label="Counter discount" defaultValue="" onChange={(e) => applyDiscount(e.target.value)} className="border p-2 text-sm"><option value="">No discount</option>{discounts.map((d) => <option key={d.id} value={d.id}>{d.name}{d.requires_id ? " (ID required)" : ""}</option>)}</select><button onClick={recordCashPayment} className="border border-[#35442d] px-3 py-2 text-sm">Record exact cash payment</button></div>}{scanResult === "valid" && <button onClick={validate} className="mt-4 w-full bg-[#35442d] px-5 py-3 text-sm font-semibold text-white">Validate order</button>}{order.status === "validated" && <div className="mt-4 flex flex-wrap gap-2">{[["preparing","Start preparing"],["cancelled","Cancel"]].map(([s,label]) => <button key={s} onClick={() => changeStatus(s)} className="border border-[#35442d] px-3 py-2 text-sm">{label}</button>)}</div>}{order.status === "preparing" && <div className="mt-4 flex gap-2">{[["ready","Mark ready"],["cancelled","Cancel"]].map(([s,label]) => <button key={s} onClick={() => changeStatus(s)} className="border border-[#35442d] px-3 py-2 text-sm">{label}</button>)}</div>}{order.status === "ready" && <button onClick={() => changeStatus("completed")} className="mt-4 border border-[#35442d] px-3 py-2 text-sm">Complete order</button>}</article>}</div>
        <div className="border border-[#b9aa94] bg-[#fbf6ec] p-5"><div className="flex items-center justify-between"><h2 className="font-serif text-2xl">Recent orders</h2><button onClick={() => loadOrders().catch((e) => setError(e.message))} className="text-sm underline">Refresh</button></div><div className="mt-4 space-y-2">{orders.map((item) => <button key={item.id} onClick={() => api(`/admin/orders/${item.id}`, { headers: auth }).then((r) => setOrder(r.data)).catch((e) => setError(e.message))} className="flex w-full justify-between border-b border-[#8b7d69]/30 py-3 text-left"><span><strong>{item.order_number}</strong><span className="block text-xs text-[#756557]">{item.customer_name}</span></span><span className="text-right text-sm">{item.status}<span className="block">{money(item.total)}</span></span></button>)}</div></div></section>}
        {screen === "announcements" && <section className="mt-7 grid gap-6 lg:grid-cols-[1fr_1.2fr]"><form onSubmit={createAnnouncement} className="h-fit border border-[#b9aa94] bg-[#fbf6ec] p-5"><h2 className="font-serif text-2xl">New announcement</h2><input name="title" required maxLength="150" placeholder="Title" className="mt-4 w-full border p-3"/><select name="type" className="mt-3 w-full border p-3"><option value="news">News</option><option value="promo">Promo</option><option value="menu_update">Menu update</option><option value="closure">Closure</option></select><textarea name="body" required placeholder="Announcement text" className="mt-3 min-h-32 w-full border p-3"/><button className="mt-3 bg-[#35442d] px-4 py-3 text-sm text-white">Save draft</button></form><div className="border border-[#b9aa94] bg-[#fbf6ec] p-5"><h2 className="font-serif text-2xl">Announcements</h2>{announcements.map((item) => <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 border-b py-4"><span><strong>{item.title}</strong><small className="block">{item.is_published ? "Published" : "Draft"}</small></span><span className="flex gap-2"><button onClick={() => announcementAction(item,item.is_published?"unpublish":"publish")} className="border px-3 py-2 text-xs">{item.is_published?"Unpublish":"Publish"}</button><button onClick={() => announcementAction(item,"delete")} className="border px-3 py-2 text-xs">Delete</button></span></article>)}</div></section>}
        {screen === "menu" && <section className="mt-7 border border-[#b9aa94] bg-[#fbf6ec] p-5"><h2 className="font-serif text-2xl">Menu availability and prices</h2><div className="mt-4 grid gap-4 md:grid-cols-2">{products.map((product) => <article key={product.id} className="border p-4"><p className="text-xs text-[#667650]">{product.category?.name}</p><h3 className="font-serif text-xl">{product.name}</h3>{product.variants?.map((variant) => <div key={variant.id} className="mt-3 flex items-center gap-2 border-t pt-3 text-sm"><span className="min-w-0 flex-1">{variant.size?.name} · {variant.temperature}</span><input aria-label={`${product.name} price`} type="number" min="0" step="0.01" defaultValue={variant.price} onChange={(e) => setPriceDrafts((v) => ({...v,[variant.id]:e.target.value}))} className="w-24 border p-2"/><button onClick={() => saveVariant(variant)} className="border border-[#35442d] px-3 py-2 text-xs">Save price</button><button onClick={() => saveVariant(variant,true)} className="border border-[#35442d] px-3 py-2 text-xs">{variant.is_available?"Sell out":"Restore"}</button></div>)}</article>)}</div></section>}
        </div></main>;
}
