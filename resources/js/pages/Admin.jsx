import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Scanner } from "@yudiel/react-qr-scanner";
import { api } from "../lib/api";

const tokenKey = "coffee-admin-token";
const money = (amount) => new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(Number(amount || 0));
const field = "mt-1 w-full rounded border border-[#b9aa94] bg-white px-3 py-2.5 text-sm text-[#201a15] outline-none focus:border-[#667650] focus:ring-2 focus:ring-[#667650]/30";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded bg-[#35442d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#526344] focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";
const secondary = "inline-flex min-h-10 items-center justify-center gap-2 rounded border border-[#35442d] px-3 py-2 text-sm text-[#35442d] transition hover:bg-[#35442d]/5 focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2 disabled:opacity-60";

function Spinner() { return <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />; }
function ImagePreview({ url, alt }) { const [failed, setFailed] = useState(false); useEffect(() => setFailed(false), [url]); return url ? <div className="mt-3">{failed ? <p role="alert" className="text-xs text-red-800">Image preview failed to load. Check the URL.</p> : <img src={url} alt={alt} className="max-h-44 w-full rounded object-cover" onError={() => setFailed(true)} />}</div> : null; }
function ActionButton({ busy, busyText = "Workingâ€¦", children, className = primary, ...props }) {
    return <button {...props} disabled={busy || props.disabled} className={className}>{busy && <Spinner />}{busy ? busyText : children}</button>;
}
function StatusBadge({ status }) {
    const colors = { pending: "bg-amber-100 text-amber-900", validated: "bg-blue-100 text-blue-900", preparing: "bg-indigo-100 text-indigo-900", ready: "bg-emerald-100 text-emerald-900", completed: "bg-green-100 text-green-900", cancelled: "bg-red-100 text-red-900", expired: "bg-stone-200 text-stone-800" };
    return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${colors[status] || "bg-stone-100 text-stone-700"}`}>{status}</span>;
}
function CameraScanner({ onScan, onCameraError, paused }) {
    return <div className="mt-4 overflow-hidden rounded-lg border border-[#b9aa94] bg-black"><Scanner paused={paused} onScan={(codes) => { if (codes?.[0]?.rawValue) onScan(codes[0].rawValue); }} onError={() => onCameraError?.("Camera unavailable. Enter the order number or paste the QR token instead.")} constraints={{ facingMode: "environment" }} /></div>;
}
const blankProduct = (categoryId = "") => ({ id: null, category_id: categoryId, name: "", description: "", image_url: "", is_available: true, is_featured: false, variants: [{ size_id: "", temperature: "none", price: "", is_available: true }] });

export default function Admin() {
    const [token, setToken] = useState(() => localStorage.getItem(tokenKey) || "");
    const [admin, setAdmin] = useState(null);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [orders, setOrders] = useState([]);
    const [order, setOrder] = useState(null);
    const [scanText, setScanText] = useState("");
    const [scanResult, setScanResult] = useState("");
    const [camera, setCamera] = useState(false);
    const [screen, setScreen] = useState("orders");
    const [announcements, setAnnouncements] = useState([]);
    const [announcementDraft, setAnnouncementDraft] = useState(null);
    const [announcementImageUrl, setAnnouncementImageUrl] = useState("");
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [sizes, setSizes] = useState([]);
    const [discounts, setDiscounts] = useState([]);
    const [productDraft, setProductDraft] = useState(null);
    const [categoryFilter, setCategoryFilter] = useState("all");
    const [busy, setBusy] = useState({});
    const [loading, setLoading] = useState({});
    const [error, setError] = useState("");
    const [toast, setToast] = useState("");
    const announcementForm = useRef(null);
    const busyRef = useRef(new Set());
    const auth = token ? { Authorization: `Bearer ${token}` } : {};

    const runAction = useCallback(async (key, action, successMessage = "") => {
        if (busyRef.current.has(key)) return;
        busyRef.current.add(key);
        setBusy((state) => ({ ...state, [key]: true })); setError(""); setToast("");
        try { const result = await action(); if (successMessage) setToast(successMessage); return result; }
        catch (e) { setError(e.message || "The request could not be completed."); }
        finally { busyRef.current.delete(key); setBusy((state) => ({ ...state, [key]: false })); }
    }, [busy]);

    const loadOrders = useCallback(async () => {
        const [result, discountResult] = await Promise.all([api("/admin/orders", { headers: auth }), api("/admin/discounts", { headers: auth })]);
        setOrders(result.data?.data || result.data || []); setDiscounts(discountResult.data || []);
    }, [token]);

    const loadManager = useCallback(async (which) => {
        setLoading((state) => ({ ...state, [which]: true }));
        try {
            if (which === "announcements") { const r = await api("/admin/announcements", { headers: auth }); setAnnouncements(r.data?.data || []); }
            if (which === "menu") {
                const [p, c, s] = await Promise.all([api("/admin/products", { headers: auth }), api("/admin/categories", { headers: auth }), api("/admin/sizes", { headers: auth })]);
                setProducts(p.data?.data || []); setCategories(c.data || []); setSizes(s.data || []);
            }
        } finally { setLoading((state) => ({ ...state, [which]: false })); }
    }, [token]);

    useEffect(() => {
        if (!token) return;
        setLoading((state) => ({ ...state, session: true }));
        api("/admin/auth/me", { headers: auth }).then((r) => { setAdmin(r.data); return loadOrders(); }).catch(() => {
            localStorage.removeItem(tokenKey); setToken(""); setAdmin(null); setError("Your admin session expired. Please sign in again.");
        }).finally(() => setLoading((state) => ({ ...state, session: false })));
    }, [token]);

    useEffect(() => { if (toast) { const timer = setTimeout(() => setToast(""), 3500); return () => clearTimeout(timer); } }, [toast]);

    async function login(event) {
        event.preventDefault();
        const credentials = { email, password };
        await runAction("login", async () => { const response = await api("/admin/auth/login", { method: "POST", body: JSON.stringify(credentials) }); localStorage.setItem(tokenKey, response.token); setAdmin(response.admin); setToken(response.token); setPassword(""); }, "Signed in successfully.");
    }
    async function logout() {
        await runAction("logout", () => api("/admin/auth/logout", { method: "POST", headers: auth }), "Signed out.");
        localStorage.removeItem(tokenKey); setToken(""); setAdmin(null); setOrders([]); setOrder(null);
    }
    async function scan(value = scanText) {
        setScanText(value); setScanResult(""); setOrder(null);
        await runAction("scan", async () => {
            const search = value.trim();
            if (/^\d{8}-\d{4}$/.test(search)) {
                const found = await api(`/admin/orders?search=${encodeURIComponent(search)}`, { headers: auth });
                const match = (found.data?.data || []).find((item) => item.order_number === search);
                if (!match) { setScanResult("not_found"); return; }
                const full = await api(`/admin/orders/${match.id}`, { headers: auth }); setOrder(full.data);
                setScanResult(match.status === "pending" ? "valid" : match.status === "cancelled" ? "cancelled" : match.status === "expired" ? "expired" : "already_validated"); return;
            }
            const response = await api("/admin/orders/scan", { method: "POST", headers: auth, body: JSON.stringify({ token: search }) });
            setOrder(response.order); setScanResult(response.scan_result);
        });
    }
    async function validateOrder() {
        if (!order) return;
        await runAction("validate", async () => { const response = await api(`/admin/orders/${order.id}/validate`, { method: "POST", headers: auth }); setOrder(response.data); setScanResult("validated"); await loadOrders(); }, "Order validated.");
    }
    async function changeStatus(status) {
        await runAction(`status-${status}`, async () => { const response = await api(`/admin/orders/${order.id}/status`, { method: "PATCH", headers: auth, body: JSON.stringify({ status }) }); setOrder(response.data); await loadOrders(); }, `Order marked ${status}.`);
    }
    async function updateDiscount(discountId) {
        await runAction("discount", async () => { const response = await api(`/admin/orders/${order.id}/discount`, { method: "POST", headers: auth, body: JSON.stringify({ discount_id: discountId || null }) }); setOrder(response.data); }, "Discount updated.");
    }
    async function recordCashPayment() {
        await runAction("payment", () => api(`/admin/orders/${order.id}/payments`, { method: "POST", headers: auth, body: JSON.stringify({ method: "cash", amount: order.total, amount_tendered: order.total, change_given: 0 }) }), "Payment recorded.");
    }
    async function switchScreen(next) {
        setScreen(next); setError("");
        if (next === "announcements" || next === "menu") await runAction(`load-${next}`, () => loadManager(next));
    }
    async function announcementAction(item, action) {
        if (action === "delete" && !window.confirm(`Delete â€œ${item.title}â€? This cannot be undone.`)) return;
        await runAction(`announcement-${action}-${item.id}`, async () => {
            if (action === "delete") await api(`/admin/announcements/${item.id}`, { method: "DELETE", headers: auth });
            else await api(`/admin/announcements/${item.id}/${action}`, { method: "POST", headers: auth });
            await loadManager("announcements");
        }, action === "delete" ? "Announcement deleted." : action === "publish" ? "Announcement published." : "Announcement unpublished.");
    }
    async function saveAnnouncement(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const values = new FormData(form);
        const payload = { title: values.get("title"), body: values.get("body"), type: values.get("type"), image_url: values.get("image_url") || null };
        const editId = announcementDraft?.id;
        await runAction("announcement-save", async () => {
            if (editId) await api(`/admin/announcements/${editId}`, { method: "PATCH", headers: auth, body: JSON.stringify(payload) });
            else await api("/admin/announcements", { method: "POST", headers: auth, body: JSON.stringify(payload) });
            await loadManager("announcements");
            announcementForm.current?.reset(); setAnnouncementDraft(null); setAnnouncementImageUrl("");
        }, editId ? "Announcement saved." : "Draft saved.");
    }
    async function saveProduct(event) {
        event.preventDefault();
        const data = { ...productDraft, category_id: Number(productDraft.category_id), variants: productDraft.variants.map((v) => ({ ...v, size_id: Number(v.size_id), price: String(v.price), is_available: Boolean(v.is_available) })) };
        const editId = data.id; delete data.id;
        await runAction("product-save", async () => {
            if (editId) await api(`/admin/products/${editId}`, { method: "PATCH", headers: auth, body: JSON.stringify(data) });
            else await api("/admin/products", { method: "POST", headers: auth, body: JSON.stringify(data) });
            await loadManager("menu"); setProductDraft(null);
        }, editId ? "Product updated." : "Product added.");
    }
    async function deleteProduct(product) {
        if (!window.confirm(`Delete ${product.name} and its variants? Historical order lines retain copied names and prices. Use Hide to keep the product in the catalog while making it unavailable.`)) return;
        await runAction(`product-delete-${product.id}`, async () => { await api(`/admin/products/${product.id}`, { method: "DELETE", headers: auth }); await loadManager("menu"); }, "Product deleted.");
    }
    async function toggleProduct(product) {
        await runAction(`product-toggle-${product.id}`, async () => { await api(`/admin/products/${product.id}`, { method: "PATCH", headers: auth, body: JSON.stringify({ is_available: !product.is_available }) }); await loadManager("menu"); }, `Product ${product.is_available ? "hidden" : "shown"}.`);
    }

    const visibleProducts = useMemo(() => products.filter((product) => categoryFilter === "all" || String(product.category_id) === categoryFilter), [products, categoryFilter]);
    const previewUrl = productDraft?.image_url || "";
    const previewValid = !previewUrl || (() => { try { return new URL(previewUrl).protocol === "https:"; } catch { return false; } })();
    if (!token) return <main className="grid min-h-screen place-items-center bg-[#f4ead8] px-4 py-12 text-[#201a15]"><form onSubmit={login} className="w-full max-w-md rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-7 shadow-xl sm:p-9"><p className="text-xs font-semibold uppercase tracking-[2.5px] text-[#667650]">Eats Teatique</p><h1 className="mt-2 font-serif text-3xl">Admin sign in</h1><label className="mt-6 block text-sm font-medium">Email<input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={field} /></label><label className="mt-4 block text-sm font-medium">Password<input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className={field} /></label>{error && <p role="alert" className="mt-4 rounded bg-red-50 p-3 text-sm text-red-800">{error}</p>}<ActionButton type="submit" busy={busy.login} busyText="Signing inâ€¦" className={`${primary} mt-6 w-full`}>Sign in</ActionButton></form></main>;

    return <main className="min-h-screen bg-[#f4ead8] text-[#201a15]"><header className="border-b border-[#8b7d69]/30 bg-[#35442d] text-white"><div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-7"><div><p className="text-[10px] uppercase tracking-[2.5px] text-[#e1d5b8]">Eats Teatique Cafe</p><h1 className="font-serif text-2xl sm:text-3xl">Order desk</h1></div><div className="flex items-center gap-4"><span className="hidden text-sm sm:inline">{admin?.name || "Admin"}</span><ActionButton className="rounded border border-white/60 px-4 py-2 text-sm hover:bg-white/10 disabled:opacity-60" onClick={logout} busy={busy.logout} busyText="Signing outâ€¦">Sign out</ActionButton></div></div></header>
        <div className="mx-auto max-w-7xl px-4 py-5 sm:px-7"><nav aria-label="Admin pages" className="flex flex-wrap gap-2 rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-2 shadow-sm">{[["orders","Orders"],["announcements","Announcements"],["menu","Products & menu"]].map(([id,label]) => <button key={id} disabled={busy[`load-${id}`]} onClick={() => switchScreen(id)} className={`min-h-11 rounded px-4 text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-[#71815a] ${screen === id ? "bg-[#35442d] text-white" : "text-[#35442d] hover:bg-[#e9decc]"}`}>{busy[`load-${id}`] && <Spinner />}{label}</button>)}</nav>
            {toast && <p role="status" className="mt-4 rounded border border-green-300 bg-green-50 p-3 text-sm text-green-900">{toast}</p>}{error && <p role="alert" className="mt-4 rounded border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}

            {screen === "orders" && <section className="mt-6 grid items-start gap-5 lg:grid-cols-[1.1fr_0.9fr]"><div className="space-y-5"><article className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#667650]">Counter validation</p><h2 className="mt-1 font-serif text-2xl sm:text-3xl">Scan or find an order</h2><p className="mt-2 text-sm text-[#756557]">Scan a QR token or enter the order number / token.</p></div><span className="rounded-full bg-[#e9decc] px-3 py-1 text-xs text-[#35442d]">Scan desk</span></div><form onSubmit={(e) => { e.preventDefault(); scan(); }} className="mt-5 flex flex-col gap-2 sm:flex-row"><input value={scanText} onChange={(e) => setScanText(e.target.value)} className={`${field} mt-0 min-w-0 flex-1`} placeholder="Token or YYYYMMDD-0001" aria-label="Order number or QR token" /><ActionButton type="submit" busy={busy.scan} busyText="Lookingâ€¦">Find order</ActionButton></form><ActionButton className={`${secondary} mt-3`} onClick={() => setCamera((value) => !value)}>{camera ? "Close camera" : "Open camera scanner"}</ActionButton>{camera && <CameraScanner paused={busy.scan} onCameraError={setError} onScan={(value) => { setScanText(value); scan(value); }} />}
                    {scanResult && <p role="status" className={`mt-4 rounded-lg p-3 text-sm font-semibold ${["valid","validated"].includes(scanResult) ? "bg-green-100 text-green-900" : "bg-amber-100 text-amber-950"}`}>Scan result: {scanResult.replaceAll("_", " ")}</p>}
                    {order && <article className="mt-5 rounded-xl border border-[#b9aa94] bg-white/80 p-4 sm:p-5"><div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs uppercase tracking-wide text-[#667650]">{order.order_number}</p><h3 className="mt-1 font-serif text-2xl">{order.customer_name}</h3></div><StatusBadge status={order.status} /></div><p className="mt-2 text-sm text-[#756557]">{order.customer_phone || "No phone provided"} Â· {order.order_type.replaceAll("_", " ")}</p><ul className="mt-4 divide-y divide-[#b9aa94]/50">{order.items?.map((item,i) => <li key={i} className="py-3 text-sm"><div className="flex justify-between gap-3"><span>{item.quantity} Ã— {item.product_name} {item.size_label} {item.temperature !== "none" ? `Â· ${item.temperature}` : ""}</span><strong>{money(item.line_total)}</strong></div>{item.addons?.map((addon,j) => <span key={j} className="mt-1 block pl-4 text-xs text-[#756557]">+ {addon.quantity} Ã— {addon.addon_name}</span>)}</li>)}</ul><div className="mt-3 border-t border-[#b9aa94] pt-3 text-right"><p className="text-xs text-[#756557]">Subtotal {money(order.subtotal)} Â· Discount {money(order.discount_amount)}</p><p className="mt-1 text-xl font-semibold">Total {money(order.total)}</p></div>
                        {!['completed','cancelled','expired'].includes(order.status) && <div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-xs font-medium">Counter discount<select disabled={busy.discount} className={field} defaultValue="" onChange={(e) => updateDiscount(e.target.value)}><option value="">No discount</option>{discounts.map((d) => <option key={d.id} value={d.id}>{d.name}{d.requires_id ? " (ID required)" : ""}</option>)}</select></label><ActionButton className={`${secondary} self-end`} onClick={recordCashPayment} busy={busy.payment} busyText="Recordingâ€¦">Record exact cash payment</ActionButton></div>}
                        {scanResult === "valid" && <ActionButton className={`${primary} mt-4 min-h-14 w-full text-base`} onClick={validateOrder} busy={busy.validate} busyText="Validatingâ€¦">Validate this order</ActionButton>}
                        {order.status === "validated" && <div className="mt-4 flex flex-wrap gap-2"><ActionButton className={secondary} onClick={() => changeStatus("preparing")} busy={busy["status-preparing"]} busyText="Updatingâ€¦">Start preparing</ActionButton><ActionButton className={secondary} onClick={() => changeStatus("cancelled")} busy={busy["status-cancelled"]}>Cancel</ActionButton></div>}
                        {order.status === "preparing" && <div className="mt-4 flex flex-wrap gap-2"><ActionButton className={secondary} onClick={() => changeStatus("ready")} busy={busy["status-ready"]}>Mark ready</ActionButton><ActionButton className={secondary} onClick={() => changeStatus("cancelled")} busy={busy["status-cancelled"]}>Cancel</ActionButton></div>}
                        {order.status === "ready" && <ActionButton className={`${primary} mt-4 w-full`} onClick={() => changeStatus("completed")} busy={busy["status-completed"]}>Complete order</ActionButton>}
                    </article>}</article>
                <article className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-6"><div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#667650]">Order queue</p><h2 className="font-serif text-2xl">Recent orders</h2></div><ActionButton className={secondary} onClick={() => runAction("orders-refresh", loadOrders)} busy={busy["orders-refresh"]}>Refresh</ActionButton></div>{loading.session ? <p className="mt-4 animate-pulse text-sm text-[#756557]">Loading ordersâ€¦</p> : orders.length === 0 ? <p className="mt-5 rounded bg-white/60 p-5 text-center text-sm text-[#756557]">There are no orders yet.</p> : <div className="mt-3 divide-y divide-[#b9aa94]/50">{orders.map((item) => <button key={item.id} disabled={busy[`open-${item.id}`]} onClick={() => runAction(`open-${item.id}`, async () => { const r = await api(`/admin/orders/${item.id}`, { headers: auth }); setOrder(r.data); setScanResult(""); }, "Order loaded.")} className="flex w-full items-center justify-between gap-3 rounded px-2 py-3 text-left hover:bg-white/70 focus:outline-none focus:ring-2 focus:ring-[#71815a]"><span><strong>{item.order_number}</strong>{busy[`open-${item.id}`] && <Spinner />}<span className="block text-xs text-[#756557]">{item.customer_name}</span></span><span className="flex flex-col items-end gap-1"><StatusBadge status={item.status} /><span className="text-sm">{money(item.total)}</span></span></button>)}</div>}</article></div></section>

            }
            {screen === "announcements" && <section className="mt-6 grid items-start gap-5 lg:grid-cols-[0.8fr_1.2fr]"><form ref={announcementForm} onSubmit={saveAnnouncement} key={announcementDraft?.id || "new-announcement"} className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-5 shadow-sm"><p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#667650]">Content manager</p><h2 className="mt-1 font-serif text-2xl">{announcementDraft ? "Edit announcement" : "New announcement"}</h2><label className="mt-4 block text-sm font-medium">Title<input name="title" required maxLength="150" defaultValue={announcementDraft?.title || ""} className={field} /></label><label className="mt-3 block text-sm font-medium">Type<select name="type" defaultValue={announcementDraft?.type || "news"} className={field}><option value="news">News</option><option value="promo">Promo</option><option value="menu_update">Menu update</option><option value="closure">Closure</option></select></label><label className="mt-3 block text-sm font-medium">Announcement text<textarea name="body" required maxLength="5000" defaultValue={announcementDraft?.body || ""} className={`${field} min-h-32`} /></label><label className="mt-3 block text-sm font-medium">Image URL<input name="image_url" type="url" value={announcementImageUrl} onChange={(e) => setAnnouncementImageUrl(e.target.value)} placeholder="https://res.cloudinary.com/..." className={field} /></label><ImagePreview url={announcementImageUrl} alt="Announcement preview" />{announcementImageUrl && <ActionButton type="button" className={`${secondary} mt-2`} onClick={() => setAnnouncementImageUrl("")}>Clear image</ActionButton>}<div className="mt-4 flex flex-wrap gap-2"><ActionButton type="submit" busy={busy["announcement-save"]} busyText="Savingâ€¦">{announcementDraft ? "Save changes" : "Save draft"}</ActionButton>{announcementDraft && <ActionButton type="button" className={secondary} onClick={() => { setAnnouncementDraft(null); setAnnouncementImageUrl(""); }}>Cancel edit</ActionButton>}</div></form><article className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-5 shadow-sm"><div className="flex items-center justify-between gap-3"><div><p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#667650]">Publishing</p><h2 className="font-serif text-2xl">Announcements</h2></div><ActionButton className={secondary} onClick={() => runAction("announcements-refresh", () => loadManager("announcements"))} busy={busy["announcements-refresh"]}>Refresh</ActionButton></div>{loading.announcements || busy["load-announcements"] ? <p className="mt-5 animate-pulse text-sm text-[#756557]">Loading announcementsâ€¦</p> : announcements.length === 0 ? <p className="mt-5 rounded bg-white/60 p-5 text-center text-sm text-[#756557]">No announcements yet.</p> : <div className="mt-3 divide-y divide-[#b9aa94]/50">{announcements.map((item) => <article key={item.id} className="flex flex-wrap items-center justify-between gap-3 py-4"><span><strong>{item.title}</strong><span className="ml-2 rounded-full bg-[#e9decc] px-2 py-1 text-xs">{item.is_published ? "Published" : "Draft"}</span></span><span className="flex flex-wrap gap-2"><ActionButton className={secondary} onClick={() => { setAnnouncementDraft(item); setAnnouncementImageUrl(item.image_url || ""); }}>Edit</ActionButton><ActionButton className={secondary} onClick={() => announcementAction(item,item.is_published?"unpublish":"publish")} busy={busy[`announcement-${item.is_published?"unpublish":"publish"}-${item.id}`]}>{item.is_published?"Unpublish":"Publish"}</ActionButton><ActionButton className="min-h-10 rounded border border-red-300 px-3 py-2 text-sm text-red-800 hover:bg-red-50 disabled:opacity-60" onClick={() => announcementAction(item,"delete")} busy={busy[`announcement-delete-${item.id}`]}>Delete</ActionButton></span></article>)}</div>}</article></section>}

            {screen === "menu" && <section className="mt-6 space-y-5"><article className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-6"><div className="flex flex-wrap items-end justify-between gap-4"><div><p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#667650]">Catalog manager</p><h2 className="font-serif text-2xl sm:text-3xl">Products & menu</h2></div><label className="min-w-52 text-sm font-medium">Category<select className={field} value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}><option value="all">All categories</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><ActionButton onClick={() => setProductDraft(blankProduct(categoryFilter === "all" ? categories[0]?.id || "" : categoryFilter))}>Add product</ActionButton></div></article>
                {productDraft && <ProductEditor draft={productDraft} setDraft={setProductDraft} categories={categories} sizes={sizes} previewUrl={previewUrl} previewValid={previewValid} saveProduct={saveProduct} busy={busy["product-save"]} />}
                {loading.menu || busy["load-menu"] ? <div className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-8 text-center text-sm text-[#756557]"><span className="mx-auto mb-2 block h-6 w-6 animate-spin rounded-full border-2 border-[#667650] border-r-transparent" />Loading menuâ€¦</div> : visibleProducts.length === 0 ? <p className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-8 text-center text-sm text-[#756557]">No products in this category yet.</p> : <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">{visibleProducts.map((product) => { const prices = (product.variants || []).map((v) => Number(v.price)); return <article key={product.id} className="overflow-hidden rounded-xl border border-[#b9aa94] bg-[#fbf6ec] shadow-sm"><div className="relative h-40 bg-[#e9decc]">{product.image_url ? <img src={product.image_url} alt={product.name} className="h-full w-full object-cover" onError={(e) => { e.currentTarget.style.display = "none"; }} /> : <div className="grid h-full place-items-center text-sm text-[#756557]">No product image</div>}<span className="absolute left-3 top-3 rounded-full bg-white/90 px-2.5 py-1 text-xs">{product.category?.name}</span></div><div className="p-4"><div className="flex items-start justify-between gap-3"><div><h3 className="font-serif text-xl">{product.name}</h3><p className="mt-1 text-xs text-[#756557]">{prices.length ? `${money(Math.min(...prices))} â€“ ${money(Math.max(...prices))}` : "No variants"}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${product.is_available ? "bg-green-100 text-green-900" : "bg-stone-200 text-stone-800"}`}>{product.is_available ? "Available" : "Hidden"}</span></div><div className="mt-3 space-y-2">{product.variants?.map((v) => <div key={v.id} className="flex justify-between border-t border-[#b9aa94]/50 pt-2 text-xs"><span>{v.size?.name} Â· {v.temperature}</span><span>{money(v.price)}{!v.is_available && " Â· unavailable"}</span></div>)}</div><div className="mt-4 flex flex-wrap gap-2"><ActionButton className={secondary} onClick={() => setProductDraft({ ...product, category_id: String(product.category_id), variants: product.variants.map((v) => ({ size_id: String(v.size_id), temperature: v.temperature, price: String(v.price), is_available: Boolean(v.is_available) })) })}>Edit</ActionButton><ActionButton className={secondary} onClick={() => toggleProduct(product)} busy={busy[`product-toggle-${product.id}`]}>{product.is_available ? "Hide" : "Show"}</ActionButton><ActionButton className="min-h-10 rounded border border-red-300 px-3 py-2 text-sm text-red-800 hover:bg-red-50 disabled:opacity-60" onClick={() => deleteProduct(product)} busy={busy[`product-delete-${product.id}`]}>Delete</ActionButton></div></div></article>; })}</div>}</section>}
        </div>
    </main>;
}

function ProductEditor({ draft, setDraft, categories, sizes, previewUrl, previewValid, saveProduct, busy }) {
    const update = (key, value) => setDraft((current) => ({ ...current, [key]: value }));
    const variantUpdate = (index, key, value) => setDraft((current) => ({ ...current, variants: current.variants.map((variant, i) => i === index ? { ...variant, [key]: value } : variant) }));
    return <form onSubmit={saveProduct} className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-5 shadow-sm"><div className="flex items-center justify-between gap-3"><h3 className="font-serif text-2xl">{draft.id ? "Edit product" : "Add product"}</h3><ActionButton type="button" className={secondary} onClick={() => setDraft(null)}>Close</ActionButton></div><div className="mt-4 grid gap-4 md:grid-cols-2"><label className="text-sm font-medium">Category<select required className={field} value={draft.category_id} onChange={(e) => update("category_id", e.target.value)}><option value="">Choose category</option>{categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</select></label><label className="text-sm font-medium">Product name<input required maxLength="120" className={field} value={draft.name} onChange={(e) => update("name", e.target.value)} /></label><label className="text-sm font-medium md:col-span-2">Description<textarea className={`${field} min-h-20`} value={draft.description || ""} onChange={(e) => update("description", e.target.value)} /></label><label className="text-sm font-medium md:col-span-2">Image URL<input type="url" className={field} value={draft.image_url || ""} onChange={(e) => update("image_url", e.target.value)} placeholder="https://res.cloudinary.com/..." />{!previewValid && <span className="mt-1 block text-xs text-red-800">Enter a valid HTTPS URL.</span>}<ImagePreview url={previewUrl && previewValid ? previewUrl : ""} alt="Product preview" /></label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(draft.is_available)} onChange={(e) => update("is_available", e.target.checked)} />Available for sale</label><label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={Boolean(draft.is_featured)} onChange={(e) => update("is_featured", e.target.checked)} />Featured product</label></div><div className="mt-6"><div className="flex items-center justify-between"><h4 className="font-serif text-xl">Variants</h4><ActionButton type="button" className={secondary} onClick={() => update("variants", [...draft.variants, { size_id: "", temperature: "none", price: "", is_available: true }])}>Add variant</ActionButton></div><div className="mt-3 space-y-3">{draft.variants.map((v, index) => <div key={index} className="grid gap-2 rounded-lg border border-[#b9aa94] bg-white/60 p-3 sm:grid-cols-[1fr_0.8fr_1fr_auto_auto]"><label className="text-xs font-medium">Size<select required className={field} value={v.size_id} onChange={(e) => variantUpdate(index,"size_id",e.target.value)}><option value="">Choose size</option>{sizes.map((size) => <option key={size.id} value={size.id}>{size.name}</option>)}</select></label><label className="text-xs font-medium">Temperature<select required className={field} value={v.temperature} onChange={(e) => variantUpdate(index,"temperature",e.target.value)}><option value="none">None</option><option value="hot">Hot</option><option value="iced">Iced</option></select></label><label className="text-xs font-medium">Price<input required type="number" min="0.01" step="0.01" className={field} value={v.price} onChange={(e) => variantUpdate(index,"price",e.target.value)} /></label><label className="flex items-center gap-2 text-xs"><input type="checkbox" checked={Boolean(v.is_available)} onChange={(e) => variantUpdate(index,"is_available",e.target.checked)} />Available</label><ActionButton type="button" className="min-h-9 self-end rounded border border-red-300 px-3 text-xs text-red-800 disabled:opacity-50" disabled={draft.variants.length === 1} onClick={() => update("variants", draft.variants.filter((_, i) => i !== index))}>Remove</ActionButton></div>)}</div><p className="mt-2 text-xs text-[#756557]">Use none for food and S/M/L sizes. The API checks duplicate size and temperature pairs.</p></div><ActionButton type="submit" busy={busy} busyText="Savingâ€¦" className={`${primary} mt-5`} disabled={!previewValid}>{draft.id ? "Save product" : "Create product"}</ActionButton></form>;
}
