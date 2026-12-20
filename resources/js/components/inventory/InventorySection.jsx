import { useCallback, useEffect, useRef, useState } from "react";
import { ActionButton, AdminModal } from "../admin/AdminUi";
import { api } from "../../lib/api";

const field = "mt-1 min-h-11 w-full rounded border border-[#b9aa94] bg-white px-3 py-2.5 text-sm text-[#201a15] outline-none focus:border-[#667650] focus:ring-2 focus:ring-[#667650]/30";
const primary = "inline-flex min-h-11 items-center justify-center gap-2 rounded bg-[#35442d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#526344] focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";
const secondary = "inline-flex min-h-10 items-center justify-center gap-2 rounded border border-[#35442d] px-3 py-2 text-sm text-[#35442d] transition hover:bg-[#35442d]/5 focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2 disabled:opacity-60";
const units = ["pcs", "pack", "sachet", "box", "bottle", "can", "sack", "tray", "roll", "bunch", "loaf", "kg", "g", "L", "ml"];
const apiBase = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");
const blankItem = () => ({ id: null, store_id: "", name: "", unit: "pcs", unit_manually_set: false, starting_stock: "0.00", reorder_level: "0.00", unit_cost: "", notes: "", is_active: true });
const cleanText = (value) => String(value ?? "").trim();
const localDateValue = (date = new Date()) => date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
function mondayStart(value) {
    const date = new Date(value);
    date.setHours(12, 0, 0, 0);
    date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
    return date.getFullYear() + "-" + String(date.getMonth() + 1).padStart(2, "0") + "-" + String(date.getDate()).padStart(2, "0");
}
function weeksInMonth(monthValue) {
    const [year, month] = monthValue.split("-").map(Number);
    const first = new Date(year, month - 1, 1, 12);
    const last = new Date(year, month, 0, 12);
    const cursor = new Date(first);
    cursor.setDate(cursor.getDate() - ((cursor.getDay() + 6) % 7));
    const weeks = [];
    while (cursor <= last) {
        const start = cursor.getFullYear() + "-" + String(cursor.getMonth() + 1).padStart(2, "0") + "-" + String(cursor.getDate()).padStart(2, "0");
        const endDate = new Date(cursor);
        endDate.setDate(endDate.getDate() + 6);
        const end = endDate.getFullYear() + "-" + String(endDate.getMonth() + 1).padStart(2, "0") + "-" + String(endDate.getDate()).padStart(2, "0");
        weeks.push({ start, end });
        cursor.setDate(cursor.getDate() + 7);
    }
    return weeks;
}
function weekRangeLabel(startValue, endValue) {
    const start = new Date(startValue + "T12:00:00");
    const end = new Date(endValue + "T12:00:00");
    const startLabel = start.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    const endLabel = end.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    return startLabel + " – " + endLabel;
}
function suggestedUnit(value) {
    const name = cleanText(value).toLowerCase().replace(/ \((fruit|milk tea) flavor\)$/, "");
    if (["fresh milk", "oil"].includes(name)) return "L";
    if (["caramel syrup", "chocolate syrup", "ube syrup", "milk essence", "green apple", "strawberry", "passion fruit", "mixed berries", "lemon", "mango", "lychee", "blueberry", "black forest", "matcha", "avocado", "wintermelon", "taro", "java chip", "dark choco", "chocolate", "okinawa", "hazelnut", "cookies n' cream", "mocha", "red velvet", "cheesecake"].includes(name)) return "ml";
    if (["sesame seeds", "dried parsley", "fried garlic", "garlic powder", "black tea", "cinnamon", "pepper", "choco chips", "crush oreo", "salt"].includes(name)) return "g";
    if (["coffee beans", "brown sugar", "cornstarch", "butter", "cheese bar", "sour cream", "nata", "pearl", "bread crumbs", "bacon", "ham", "spam", "chicken pop corn", "chicken fillet", "sisig", "hungarian", "tapa", "pork chop", "beef grounds", "crabstick", "tomato", "white onions", "kamatis", "pipino", "tocino"].includes(name)) return "kg";
    if (["ketchup", "mayonnaise", "soy sauce", "vinegar", "bbq", "honey butter", "buffalo", "yangnyeom", "strawberry jam", "tomato paste", "tomato sauce", "oyster sauce", "zonrox", "wilkins"].includes(name)) return "bottle";
    if (name === "sprite") return "can";
    if (["whip it", "ketchup sachet", "hot sauce sachet", "nachos", "frappe base", "cheese slice", "bun", "buns", "magic sarap", "kari", "snowbe", "nestle cream", "kimchi"].includes(name)) return "pack";
    if (["onion leaves"].includes(name)) return "bunch";
    if (["sliced bread"].includes(name)) return "loaf";
    if (["egg", "siomai", "fish ball", "kikiam", "squid ball", "patty"].includes(name)) return "pcs";
    return "pcs";
}
const blankStore = () => ({ id: null, name: "", notes: "", sort_order: "0", is_active: true });
const money = (value) => `₱${formatDecimal(value)}`;
function formatDecimal(value) {
    const raw = String(value ?? "0");
    const [whole = "0", fraction = ""] = raw.split(".");
    const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const cents = fraction.padEnd(2, "0").slice(0, 2);
    return `${grouped}.${cents}`;
}
function scaled(value) {
    const match = String(value ?? "0").trim().match(/^(\d+)(?:\.(\d{1,2}))?$/);
    if (!match) return null;
    return BigInt(match[1]) * 100n + BigInt((match[2] || "").padEnd(2, "0"));
}
function formatScaled(value) {
    const negative = value < 0n;
    const absolute = negative ? -value : value;
    const whole = (absolute / 100n).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ",");
    const fraction = (absolute % 100n).toString().padStart(2, "0");
    return `${negative ? "-" : ""}${whole}.${fraction}`;
}
function quantityLabel(value, unit) {
    return `${formatDecimal(value)} ${unit || "pcs"}`;
}
function itemStatus(item) {
    return item?.status || (scaled(item?.current_stock) === 0n ? "out" : "ok");
}
function StatusPill({ status }) {
    const styles = {
        ok: "bg-green-100 text-green-900 ring-1 ring-green-300",
        low: "bg-yellow-100 text-yellow-900 ring-1 ring-yellow-300",
        out: "bg-red-100 text-red-900 ring-1 ring-red-300",
    };
    const label = { ok: "OK", low: "Low", out: "Out" }[status] || "OK";
    return <span className={`inline-flex min-w-14 justify-center rounded-full px-2.5 py-1 text-xs font-semibold ${styles[status] || styles.ok}`}>{label}</span>;
}
function FieldError({ errors, name }) {
    const error = errors?.[name];
    return error ? <span className="mt-1 block text-xs text-red-800" role="alert">{Array.isArray(error) ? error.join(" ") : error}</span> : null;
}
function LoadingSkeleton() {
    return <div aria-label="Loading inventory dashboard" aria-busy="true" className="mt-5 space-y-5">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{Array.from({ length: 8 }, (_, index) => <div key={index} className="h-28 animate-pulse rounded-xl border border-[#d8c8ad] bg-[#fbf6ec]" />)}</div>
        <div className="grid gap-5 lg:grid-cols-2"><div className="h-64 animate-pulse rounded-xl border border-[#d8c8ad] bg-[#fbf6ec]" /><div className="h-64 animate-pulse rounded-xl border border-[#d8c8ad] bg-[#fbf6ec]" /></div>
    </div>;
}

export default function InventorySection({ auth, onToast, onError }) {
    const [section, setSection] = useState("dashboard");
    const [dashboard, setDashboard] = useState(null);
    const [stores, setStores] = useState([]);
    const [items, setItems] = useState([]);
    const [movements, setMovements] = useState([]);
    const [itemMeta, setItemMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [movementMeta, setMovementMeta] = useState({ current_page: 1, last_page: 1, total: 0 });
    const [loading, setLoading] = useState({ dashboard: false, stores: false, items: false, movements: false });
    const [loadError, setLoadError] = useState("");
    const [busy, setBusy] = useState({});
    const busyRef = useRef(new Set());
    const [errors, setErrors] = useState({});
    const [itemDraft, setItemDraft] = useState(null);
    const [storeDraft, setStoreDraft] = useState(null);
    const [stockDraft, setStockDraft] = useState(null);
    const [filters, setFilters] = useState({ store_id: "", status: "", search: "", deleted: false, sort: "name", direction: "asc" });
    const [appliedSearch, setAppliedSearch] = useState("");
    const [searching, setSearching] = useState(false);
    const [itemPage, setItemPage] = useState(1);
    const [movementFilters, setMovementFilters] = useState({ item_id: "", store_id: "", type: "", date_from: "", date_to: "" });
    const [movementPage, setMovementPage] = useState(1);
    const [activityDate, setActivityDate] = useState(() => localDateValue());
    const [chartItemId, setChartItemId] = useState("");
    const [chartLoading, setChartLoading] = useState(false);
    const [movementMonth, setMovementMonth] = useState("");
    const [printShoppingList, setPrintShoppingList] = useState(false);

    const setLoad = (key, value) => setLoading((state) => ({ ...state, [key]: value }));
    const notifyError = useCallback((message) => onError?.(message || "The request could not be completed."), [onError]);
    const notifySuccess = useCallback((message) => onToast?.(message), [onToast]);

    const perform = useCallback(async (key, action, successMessage = "") => {
        if (busyRef.current.has(key)) return null;
        busyRef.current.add(key);
        setBusy((state) => ({ ...state, [key]: true }));
        setErrors({});
        try {
            const result = await action();
            if (successMessage) notifySuccess(successMessage);
            return result;
        } catch (error) {
            if (error.errors) setErrors(error.errors);
            notifyError(error.message);
            return null;
        } finally {
            busyRef.current.delete(key);
            setBusy((state) => ({ ...state, [key]: false }));
        }
    }, [notifyError, notifySuccess]);

    const loadDashboard = useCallback(async () => {
        setLoad("dashboard", true);
        setLoadError("");
        try {
            const params = new URLSearchParams({ month: activityDate.slice(0, 7) });
            params.set("week_start", mondayStart(new Date(activityDate + "T12:00:00")));
            if (chartItemId) params.set("item_id", chartItemId);
            const result = await api(`/admin/inventory/dashboard?${params}`, { headers: auth, cache: "no-store" });
            setDashboard(result.data);
        } catch (error) {
            setLoadError(error.message || "Could not load the inventory dashboard.");
        } finally {
            setLoad("dashboard", false);
            setChartLoading(false);
        }
    }, [auth, activityDate, chartItemId]);

    const loadStores = useCallback(async () => {
        setLoad("stores", true);
        try {
            const result = await api("/admin/inventory/stores", { headers: auth, cache: "no-store" });
            setStores(result.data || []);
        } catch (error) {
            setLoadError(error.message || "Could not load inventory stores.");
        } finally {
            setLoad("stores", false);
        }
    }, [auth]);

    const loadItems = useCallback(async (page = itemPage) => {
        setLoad("items", true);
        setLoadError("");
        const params = new URLSearchParams({ per_page: "25", page: String(page), sort: filters.sort, direction: filters.direction });
        if (filters.store_id) params.set("store_id", filters.store_id);
        if (filters.status) params.set("status", filters.status);
        if (appliedSearch) params.set("search", appliedSearch);
        if (filters.deleted) params.set("deleted", "1");
        try {
            const result = await api(`/admin/inventory/items?${params}`, { headers: auth, cache: "no-store" });
            setItems(result.data || []);
            setItemMeta(result.meta || { current_page: page, last_page: 1, total: (result.data || []).length });
        } catch (error) {
            setLoadError(error.message || "Could not load inventory items.");
        } finally {
            setLoad("items", false);
        }
    }, [auth, appliedSearch, filters.store_id, filters.status, filters.deleted, filters.sort, filters.direction, itemPage]);

    const loadMovements = useCallback(async (page = movementPage) => {
        setLoad("movements", true);
        setLoadError("");
        const params = new URLSearchParams({ per_page: "25", page: String(page) });
        Object.entries(movementFilters).forEach(([key, value]) => { if (value) params.set(key, value); });
        try {
            const result = await api(`/admin/inventory/movements?${params}`, { headers: auth, cache: "no-store" });
            setMovements(result.data || []);
            setMovementMeta(result.meta || { current_page: page, last_page: 1, total: (result.data || []).length });
        } catch (error) {
            setLoadError(error.message || "Could not load inventory movements.");
        } finally {
            setLoad("movements", false);
        }
    }, [auth, movementFilters, movementPage]);

    useEffect(() => {
        if (section === "dashboard") {
            loadDashboard();
            loadStores();
        }
        if (section === "stores") loadStores();
    }, [section, loadDashboard, loadStores]);
    useEffect(() => {
        if (section === "items") loadItems(itemPage);
    }, [section, itemPage, filters.store_id, filters.status, filters.deleted, filters.sort, filters.direction, appliedSearch, loadItems]);
    useEffect(() => {
        if (section === "movements") loadMovements(movementPage);
    }, [section, movementPage, movementFilters, loadMovements]);
    useEffect(() => {
        const query = filters.search.trim();
        setSearching(true);
        const timer = window.setTimeout(() => {
            setAppliedSearch(query);
            setItemPage(1);
            setSearching(false);
        }, 250);
        return () => window.clearTimeout(timer);
    }, [filters.search]);
    useEffect(() => {
        if (!printShoppingList) return undefined;
        const timer = window.setTimeout(() => window.print(), 50);
        const afterPrint = () => setPrintShoppingList(false);
        window.addEventListener("afterprint", afterPrint);
        return () => { window.clearTimeout(timer); window.removeEventListener("afterprint", afterPrint); };
    }, [printShoppingList]);

    function changeSection(next) {
        setSection(next);
        setErrors({});
        setLoadError("");
    }
    function setItemFilter(key, value) {
        setFilters((state) => ({ ...state, [key]: value }));
        if (key !== "search") setItemPage(1);
    }
    function updateItemDraft(key, value) {
        setItemDraft((state) => {
            const next = { ...state, [key]: value };
            if (key === "name" && !state.id && !state.unit_manually_set) next.unit = suggestedUnit(value);
            if (key === "unit") next.unit_manually_set = true;
            return next;
        });
    }
    function updateStoreDraft(key, value) {
        setStoreDraft((state) => ({ ...state, [key]: value }));
    }
    function updateMovementFilter(key, value) {
        setMovementFilters((state) => ({ ...state, [key]: value }));
        if (key === "date_from" || key === "date_to") setMovementMonth("");
        setMovementPage(1);
    }
    function updateMovementMonth(value) {
        setMovementMonth(value);
        if (!value) {
            setMovementFilters((state) => ({ ...state, date_from: "", date_to: "" }));
        } else {
            const [year, month] = value.split("-").map(Number);
            const lastDay = new Date(year, month, 0).getDate();
            setMovementFilters((state) => ({ ...state, date_from: `${value}-01`, date_to: `${value}-${String(lastDay).padStart(2, "0")}` }));
        }
        setMovementPage(1);
    }
    async function refreshAfterItemChange() {
        await Promise.all([loadItems(itemPage), loadDashboard(), loadStores()]);
    }
    async function saveItem(event) {
        event.preventDefault();
        const draft = itemDraft;
        const payload = {
            store_id: draft.store_id,
            name: cleanText(draft.name),
            unit: cleanText(draft.unit),
            reorder_level: draft.reorder_level,
            unit_cost: draft.unit_cost === "" ? null : draft.unit_cost,
            notes: cleanText(draft.notes) || null,
            is_active: Boolean(draft.is_active),
        };
        if (!draft.id) payload.starting_stock = draft.starting_stock || "0.00";
        const result = await perform("save-item", () => api(draft.id ? `/admin/inventory/items/${draft.id}` : "/admin/inventory/items", {
            method: draft.id ? "PATCH" : "POST", headers: auth, body: JSON.stringify(payload),
        }), draft.id ? "Inventory item updated." : "Inventory item created.");
        if (result) {
            setItemDraft(null);
            await refreshAfterItemChange();
        }
    }
    async function saveStore(event) {
        event.preventDefault();
        const draft = storeDraft;
        const payload = { name: cleanText(draft.name), notes: cleanText(draft.notes) || null, sort_order: draft.sort_order, ...(draft.id ? { is_active: draft.is_active } : {}) };
        const result = await perform("save-store", () => api(draft.id ? `/admin/inventory/stores/${draft.id}` : "/admin/inventory/stores", {
            method: draft.id ? "PATCH" : "POST", headers: auth, body: JSON.stringify(payload),
        }), draft.id ? "Store updated." : "Store added.");
        if (result) {
            setStoreDraft(null);
            await Promise.all([loadStores(), loadDashboard()]);
        }
    }
    async function toggleStore(store) {
        const result = await perform(`store-active-${store.id}`, () => api(`/admin/inventory/stores/${store.id}`, {
            method: "PATCH", headers: auth, body: JSON.stringify({ is_active: !store.is_active }),
        }), store.is_active ? "Store deactivated. Existing inventory remains available." : "Store activated.");
        if (result) await Promise.all([loadStores(), loadDashboard()]);
    }
    async function deleteStore(store) {
        if (!window.confirm(`Delete “${store.name}”? Stores with any items, including deleted items, cannot be deleted. Deactivate the store instead.`)) return;
        const result = await perform(`delete-store-${store.id}`, () => api(`/admin/inventory/stores/${store.id}`, { method: "DELETE", headers: auth }), "Store deleted.");
        if (result) await Promise.all([loadStores(), loadDashboard()]);
    }
    async function removeItem(item) {
        if (!window.confirm(`Move “${item.name}” to deleted items? Its stock movement history will be kept. You can restore it later.`)) return;
        const result = await perform(`delete-item-${item.id}`, () => api(`/admin/inventory/items/${item.id}`, { method: "DELETE", headers: auth }), "Item deleted. Its movement history was kept.");
        if (result) await refreshAfterItemChange();
    }
    async function restoreItem(item) {
        const result = await perform(`restore-item-${item.id}`, () => api(`/admin/inventory/items/${item.id}/restore`, { method: "POST", headers: auth }), "Item restored.");
        if (result) await refreshAfterItemChange();
    }
    async function submitStock(event) {
        event.preventDefault();
        const draft = stockDraft;
        let path = "";
        let payload = {};
        if (draft.action === "stock-in") {
            path = "stock-in";
            payload = { quantity: draft.quantity, reason: draft.reason, unit_cost: draft.unit_cost === "" ? null : draft.unit_cost, note: cleanText(draft.note) || null };
        } else if (draft.action === "stock-out") {
            path = "stock-out";
            payload = { quantity: draft.quantity, reason: draft.reason, note: cleanText(draft.note) || null };
        } else {
            path = "adjust";
            payload = { actual_stock: draft.actual_stock, note: cleanText(draft.note) };
        }
        const result = await perform(`stock-${draft.action}`, () => api(`/admin/inventory/items/${draft.item.id}/${path}`, { method: "POST", headers: auth, body: JSON.stringify(payload) }), `Stock ${draft.action === "stock-in" ? "added" : draft.action === "stock-out" ? "removed" : "adjusted"}.`);
        if (result) {
            setStockDraft(null);
            await refreshAfterItemChange();
            if (section === "movements") await loadMovements(movementPage);
        }
    }

    async function exportCsv() {
        await perform("export-csv", async () => {
            const params = new URLSearchParams({ sort: filters.sort, direction: filters.direction });
            if (filters.store_id) params.set("store_id", filters.store_id);
            if (filters.status) params.set("status", filters.status);
            if (appliedSearch) params.set("search", appliedSearch);
            if (filters.deleted) params.set("deleted", "1");
            const response = await fetch(`${apiBase}/admin/inventory/items/export?${params}`, { headers: { Accept: "text/csv", ...auth } });
            if (!response.ok) {
                let message = "Could not export inventory items.";
                try { message = (await response.json()).message || message; } catch { /* Keep the readable fallback. */ }
                throw new Error(message);
            }
            const blob = await response.blob();
            const url = URL.createObjectURL(blob);
            const link = document.createElement("a");
            link.href = url;
            link.download = "inventory-items.csv";
            document.body.appendChild(link);
            link.click();
            link.remove();
            URL.revokeObjectURL(url);
            return true;
        }, "Inventory CSV downloaded.");
    }
    async function copyShoppingList() {
        const groups = dashboard?.shopping_list || [];
        const text = groups.map((group) => `${group.store_name}\n${group.items.map((item) => `- ${item.name}: ${quantityLabel(item.current_stock, item.unit)} (short by ${quantityLabel(item.short_by, item.unit)})`).join("\n")}`).join("\n\n");
        try {
            await navigator.clipboard.writeText(text || "No low or out-of-stock items.");
            notifySuccess("Shopping list copied.");
        } catch {
            notifyError("Could not copy the shopping list. Your browser may block clipboard access.");
        }
    }
    function openStoreItems(storeId) {
        setFilters((state) => ({ ...state, store_id: String(storeId), deleted: false }));
        setItemPage(1);
        changeSection("items");
    }

    const tabs = [["dashboard", "Dashboard"], ["items", "Items"], ["stores", "Stores"], ["movements", "Movements"]];
    const activeStores = stores.filter((store) => store.is_active);
    const itemStoreOptions = itemDraft?.id
        ? stores.filter((store) => store.is_active || Number(store.id) === Number(itemDraft.store_id))
        : activeStores;
    const formItemError = (key) => errors[key];

    return <section className={`inventory-section mt-6 min-w-0 animate-fade-in ${printShoppingList ? "inventory-printing" : ""}`}>
        <style>{`@media print { body * { visibility: hidden !important; } .inventory-print-view, .inventory-print-view * { visibility: visible !important; } .inventory-print-view { position: absolute; inset: 0; width: 100%; padding: 24px; background: white; color: black; } .inventory-print-view h2 { font-size: 22px; } .inventory-print-view section { break-inside: avoid; margin-bottom: 16px; } .inventory-print-view li { padding: 3px 0; } }`}</style>
        <header className="flex flex-wrap items-start justify-between gap-3 rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-6">
            <div><p className="text-xs font-semibold uppercase tracking-[2px] text-[#667650]">Inventory management</p><h1 className="mt-1 font-serif text-2xl sm:text-3xl">Stock and supplies</h1><p className="mt-2 max-w-2xl text-sm text-[#756557]">Track supplies by the store where you buy them. Inventory is separate from menu products and does not change when counter orders are placed.</p></div>
            <div className="flex flex-wrap gap-2">{section === "dashboard" && <ActionButton type="button" busy={loading.dashboard} busyText="Refreshing…" onClick={() => { loadDashboard(); loadStores(); }} className={secondary}>Refresh</ActionButton>}{section === "items" && <ActionButton type="button" onClick={() => { setErrors({}); setItemDraft(blankItem()); }} className={primary}>Add item</ActionButton>}{section === "stores" && <ActionButton type="button" onClick={() => { setErrors({}); setStoreDraft(blankStore()); }} className={primary}>Add store</ActionButton>}</div>
        </header>

        <nav aria-label="Inventory sections" className="mt-4 flex gap-2 overflow-x-auto rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-2">
            {tabs.map(([key, label]) => <button key={key} type="button" onClick={() => changeSection(key)} aria-current={section === key ? "page" : undefined} className={`min-h-11 shrink-0 rounded-lg px-4 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#71815a] ${section === key ? "bg-[#35442d] text-white" : "text-[#35442d] hover:bg-[#e9decc]"}`}>{label}</button>)}
        </nav>

        {loadError && <div role="alert" className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-sm text-red-950"><span>{loadError}</span><ActionButton type="button" onClick={() => section === "dashboard" ? loadDashboard() : section === "items" ? loadItems(itemPage) : section === "stores" ? loadStores() : loadMovements(movementPage)} className={secondary}>Retry</ActionButton></div>}

        {section === "dashboard" && (loading.dashboard && !dashboard ? <LoadingSkeleton /> : dashboard ? <DashboardView dashboard={dashboard} activityDate={activityDate} chartItemId={chartItemId} chartLoading={chartLoading} onDateChange={(value) => { setChartLoading(true); setActivityDate(value || localDateValue()); }} onChartItemChange={(value) => { setChartLoading(true); setChartItemId(value); }} onOpenStore={openStoreItems} onCopy={copyShoppingList} onPrint={() => setPrintShoppingList(true)} /> : <EmptyPanel title="Inventory is ready for setup" body="Add stores and inventory items to see the dashboard." />)}

        {section === "items" && <div className="mt-5 space-y-4">
            <section aria-label="Inventory item filters" className="grid gap-3 rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:grid-cols-2 xl:grid-cols-6">
                <label className="text-sm font-medium xl:col-span-2">Search items<input type="search" value={filters.search} onChange={(event) => setItemFilter("search", event.target.value)} placeholder="Name or notes" className={field} /></label>
                <label className="text-sm font-medium">Store<select value={filters.store_id} onChange={(event) => setItemFilter("store_id", event.target.value)} className={field}><option value="">All stores</option>{stores.map((store) => <option key={store.id} value={store.id}>{store.name}{store.is_active ? "" : " (inactive)"}</option>)}</select></label>
                <label className="text-sm font-medium">Stock status<select value={filters.status} onChange={(event) => setItemFilter("status", event.target.value)} className={field}><option value="">All statuses</option><option value="ok">OK</option><option value="low">Low</option><option value="out">Out</option></select></label>
                <label className="text-sm font-medium">Sort by<select value={filters.sort} onChange={(event) => setItemFilter("sort", event.target.value)} className={field}><option value="name">Name</option><option value="stock">Stock</option></select></label>
                <label className="flex min-h-11 items-center gap-2 self-end rounded border border-[#d8c8ad] bg-white px-3 py-2 text-sm"><input type="checkbox" checked={filters.deleted} onChange={(event) => setItemFilter("deleted", event.target.checked)} />Show deleted</label>
            </section>
            <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-sm text-[#756557]" aria-live="polite">{searching || loading.items ? <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-[#35442d] border-r-transparent" />Searching and loading items…</span> : `${itemMeta.total} item${itemMeta.total === 1 ? "" : "s"}`}</p><div className="flex gap-2"><ActionButton type="button" busy={busy["export-csv"]} busyText="Preparing CSV…" onClick={exportCsv} className={secondary}>Export CSV</ActionButton><ActionButton type="button" busy={loading.items} busyText="Refreshing…" onClick={() => loadItems(itemPage)} className={secondary}>Refresh</ActionButton></div></div>
            {loading.items && items.length === 0 ? <LoadingSkeleton /> : items.length === 0 ? <EmptyPanel title={filters.deleted ? "No deleted items" : "No inventory items found"} body={filters.search || filters.status || filters.store_id ? "Try changing the search or filters." : "Add an item to start recording stock."} /> : <>
                <div className="hidden overflow-hidden rounded-xl border border-[#b9aa94] bg-[#fbf6ec] shadow-sm md:block"><div className="overflow-x-auto"><table className="w-full min-w-[850px] border-collapse text-left text-sm"><thead className="bg-[#e9decc] text-xs uppercase tracking-wide text-[#35442d]"><tr>{["Item", "Store", "Stock", "Reorder", "Status", "Unit cost", "Updated", "Actions"].map((label) => <th key={label} scope="col" className="px-3 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-[#d8c8ad]">{items.map((item) => <tr key={item.id} className="align-top"><td className="px-3 py-3"><strong>{item.name}</strong>{!item.is_active && <span className="ml-2 text-xs text-[#756557]">Inactive</span>}{item.deleted_at && <span className="ml-2 text-xs font-semibold text-red-800">Deleted</span>}{item.notes && <p className="mt-1 max-w-52 text-xs text-[#756557]">{item.notes}</p>}</td><td className="px-3 py-3">{item.store?.name || "—"}</td><td className="px-3 py-3 font-semibold">{quantityLabel(item.current_stock, item.unit)}</td><td className="px-3 py-3">{quantityLabel(item.reorder_level, item.unit)}</td><td className="px-3 py-3"><StatusPill status={itemStatus(item)} /></td><td className="px-3 py-3">{item.unit_cost === null ? <span className="text-[#756557]">No cost</span> : money(item.unit_cost)}</td><td className="px-3 py-3 text-xs">{new Date(item.updated_at).toLocaleDateString()}</td><td className="px-3 py-3"><ItemActions item={item} busy={busy} onStock={(action) => setStockDraft({ item, action, quantity: "", actual_stock: item.current_stock, reason: action === "stock-in" ? "purchase" : "used", unit_cost: "", note: "" })} onEdit={() => { setErrors({}); setItemDraft({ ...item, unit: item.unit || "pcs", unit_manually_set: true, notes: item.notes ?? "", unit_cost: item.unit_cost ?? "", starting_stock: "0.00" }); }} onDelete={() => removeItem(item)} onRestore={() => restoreItem(item)} /></td></tr>)}</tbody></table></div></div>
                <div className="grid gap-3 md:hidden">{items.map((item) => <article key={item.id} className="min-w-0 rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><h3 className="break-words font-serif text-lg">{item.name}</h3><p className="text-sm text-[#756557]">{item.store?.name || "—"}{!item.is_active ? " · Inactive" : ""}{item.deleted_at ? " · Deleted" : ""}</p></div><StatusPill status={itemStatus(item)} /></div>{item.notes && <p className="mt-2 break-words text-xs text-[#756557]">{item.notes}</p>}<dl className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-white/70 p-3 text-sm"><div><dt className="text-xs text-[#756557]">Stock</dt><dd className="font-semibold">{quantityLabel(item.current_stock, item.unit)}</dd></div><div><dt className="text-xs text-[#756557]">Reorder level</dt><dd>{quantityLabel(item.reorder_level, item.unit)}</dd></div><div><dt className="text-xs text-[#756557]">Unit cost</dt><dd>{item.unit_cost === null ? "No cost" : money(item.unit_cost)}</dd></div><div><dt className="text-xs text-[#756557]">Updated</dt><dd>{new Date(item.updated_at).toLocaleDateString()}</dd></div></dl><ItemActions item={item} busy={busy} onStock={(action) => setStockDraft({ item, action, quantity: "", actual_stock: item.current_stock, reason: action === "stock-in" ? "purchase" : "used", unit_cost: "", note: "" })} onEdit={() => { setErrors({}); setItemDraft({ ...item, unit: item.unit || "pcs", unit_manually_set: true, notes: item.notes ?? "", unit_cost: item.unit_cost ?? "", starting_stock: "0.00" }); }} onDelete={() => removeItem(item)} onRestore={() => restoreItem(item)} /></article>)}</div>
                <Pagination current={itemMeta.current_page || 1} last={itemMeta.last_page || 1} busy={loading.items} onChange={(page) => setItemPage(page)} />
            </>}
        </div>}

        {section === "stores" && <div className="mt-5">
            {loading.stores && stores.length === 0 ? <LoadingSkeleton /> : stores.length === 0 ? <EmptyPanel title="No inventory stores yet" body="Add the shops or suppliers where the café buys its supplies." /> : <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{stores.map((store) => <article key={store.id} className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm"><div className="flex items-start justify-between gap-2"><div><h2 className="font-serif text-xl">{store.name}</h2><p className="mt-1 text-sm text-[#756557]">{store.item_count || 0} active item{store.item_count === 1 ? "" : "s"}</p></div><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${store.is_active ? "bg-green-100 text-green-900" : "bg-stone-200 text-stone-800"}`}>{store.is_active ? "Active" : "Inactive"}</span></div>{store.notes && <p className="mt-2 break-words text-sm text-[#756557]">{store.notes}</p>}<div className="mt-4 flex flex-wrap gap-2"><ActionButton type="button" onClick={() => { setErrors({}); setStoreDraft({ ...store }); }} className={secondary}>Edit</ActionButton><ActionButton type="button" busy={busy[`store-active-${store.id}`]} onClick={() => toggleStore(store)} className={secondary}>{store.is_active ? "Deactivate" : "Activate"}</ActionButton><ActionButton type="button" busy={busy[`delete-store-${store.id}`]} onClick={() => deleteStore(store)} className="inline-flex min-h-10 items-center justify-center rounded border border-red-300 px-3 py-2 text-sm text-red-800 hover:bg-red-50 disabled:opacity-60">Delete</ActionButton></div></article>)}</div>}
        </div>}

        {section === "movements" && <div className="mt-5 space-y-4">
            <section aria-label="Movement filters" className="grid gap-3 rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 sm:grid-cols-2 lg:grid-cols-6"><label className="text-sm font-medium">Calendar month<input type="month" value={movementMonth} onChange={(event) => updateMovementMonth(event.target.value)} className={field} /></label><label className="text-sm font-medium">Item ID<input type="number" min="1" value={movementFilters.item_id} onChange={(event) => updateMovementFilter("item_id", event.target.value)} className={field} placeholder="Any item" /></label><label className="text-sm font-medium">Store<select value={movementFilters.store_id} onChange={(event) => updateMovementFilter("store_id", event.target.value)} className={field}><option value="">All stores</option>{stores.map((store) => <option key={store.id} value={store.id}>{store.name}</option>)}</select></label><label className="text-sm font-medium">Movement<select value={movementFilters.type} onChange={(event) => updateMovementFilter("type", event.target.value)} className={field}><option value="">All types</option><option value="initial">Initial</option><option value="stock_in">Stock in</option><option value="stock_out">Stock out</option><option value="adjustment">Adjustment</option></select></label><label className="text-sm font-medium">From<input type="date" value={movementFilters.date_from} onChange={(event) => updateMovementFilter("date_from", event.target.value)} className={field} /></label><label className="text-sm font-medium">To<input type="date" value={movementFilters.date_to} onChange={(event) => updateMovementFilter("date_to", event.target.value)} className={field} /></label></section>
            <div className="flex items-center justify-between gap-3"><p className="text-sm text-[#756557]">{movementMeta.total} movement{movementMeta.total === 1 ? "" : "s"}</p><ActionButton type="button" busy={loading.movements} onClick={() => loadMovements(movementPage)} className={secondary}>Refresh</ActionButton></div>
            {loading.movements && movements.length === 0 ? <LoadingSkeleton /> : movements.length === 0 ? <EmptyPanel title="No movements found" body="Stock changes will appear here with the admin, reason, and resulting stock level." /> : <>
                <div className="hidden overflow-hidden rounded-xl border border-[#b9aa94] bg-[#fbf6ec] shadow-sm md:block"><div className="overflow-x-auto"><table className="w-full min-w-[800px] text-left text-sm"><thead className="bg-[#e9decc] text-xs uppercase tracking-wide text-[#35442d]"><tr>{["Date", "Item / store", "Type", "Change", "Stock after", "Reason / note", "Admin"].map((label) => <th key={label} className="px-3 py-3">{label}</th>)}</tr></thead><tbody className="divide-y divide-[#d8c8ad]">{movements.map((movement) => <MovementRow key={movement.id} movement={movement} />)}</tbody></table></div></div>
                <div className="grid gap-3 md:hidden">{movements.map((movement) => <MovementCard key={movement.id} movement={movement} />)}</div>
                <Pagination current={movementMeta.current_page || 1} last={movementMeta.last_page || 1} busy={loading.movements} onChange={(page) => setMovementPage(page)} />
            </>}
        </div>}

        {itemDraft && <AdminModal label={itemDraft.id ? "Edit inventory item" : "Add inventory item"} onClose={() => setItemDraft(null)}>
            <form onSubmit={saveItem} className="p-4 sm:p-6"><ModalHeading title={itemDraft.id ? "Edit inventory item" : "Add inventory item"} onClose={() => setItemDraft(null)} />
                <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-sm font-medium">Item name<input required maxLength={150} value={itemDraft.name} onChange={(event) => updateItemDraft("name", event.target.value)} className={field} aria-invalid={Boolean(formItemError("name"))} /><FieldError errors={errors} name="name" /></label>
                    <label className="text-sm font-medium">Store<select required value={itemDraft.store_id} onChange={(event) => updateItemDraft("store_id", event.target.value)} className={field} aria-invalid={Boolean(formItemError("store_id"))}><option value="">Choose store</option>{itemStoreOptions.map((store) => <option key={store.id} value={store.id}>{store.name}{store.is_active ? "" : " (inactive — current item)"}</option>)}</select><FieldError errors={errors} name="store_id" /></label>
                    <label className="text-sm font-medium">Unit<input list="inventory-unit-options" required maxLength={20} value={itemDraft.unit ?? "pcs"} onChange={(event) => updateItemDraft("unit", event.target.value)} className={field} /><datalist id="inventory-unit-options">{units.map((unit) => <option key={unit} value={unit} />)}</datalist><span className="mt-1 block text-xs text-[#756557]">Suggested from the item name; you can choose another unit.</span><FieldError errors={errors} name="unit" /></label>
                    {!itemDraft.id && <label className="text-sm font-medium">Starting stock<input type="number" min="0" max="9999999999.99" step="0.01" required value={itemDraft.starting_stock} onChange={(event) => updateItemDraft("starting_stock", event.target.value)} className={field} /><FieldError errors={errors} name="starting_stock" /></label>}
                    <label className="text-sm font-medium">Reorder level<input type="number" min="0" max="9999999999.99" step="0.01" required value={itemDraft.reorder_level} onChange={(event) => updateItemDraft("reorder_level", event.target.value)} className={field} /><FieldError errors={errors} name="reorder_level" /></label>
                    <label className="text-sm font-medium">Latest unit cost (optional)<input type="number" min="0" max="99999999.99" step="0.01" value={itemDraft.unit_cost ?? ""} onChange={(event) => updateItemDraft("unit_cost", event.target.value)} className={field} placeholder="0.00" /><FieldError errors={errors} name="unit_cost" /></label>
                    <label className="text-sm font-medium sm:col-span-2">Notes<input maxLength={255} value={itemDraft.notes || ""} onChange={(event) => updateItemDraft("notes", event.target.value)} className={field} /><FieldError errors={errors} name="notes" /></label>
                    <label className="flex min-h-11 items-center gap-2 text-sm font-medium sm:col-span-2"><input type="checkbox" checked={Boolean(itemDraft.is_active)} onChange={(event) => updateItemDraft("is_active", event.target.checked)} />Item is active</label>
                </div>
                {itemDraft.id && <p className="mt-3 text-xs text-[#756557]">Stock can only be changed with Stock in, Stock out, or Adjust so every change is recorded. Changing the unit does not convert the existing stock amount.</p>}
                <div className="mt-5 flex flex-wrap justify-end gap-2"><ActionButton type="button" onClick={() => setItemDraft(null)} className={secondary}>Cancel</ActionButton><ActionButton type="submit" busy={busy["save-item"]} busyText="Saving…" className={primary}>{itemDraft.id ? "Save item" : "Create item"}</ActionButton></div>
            </form>
        </AdminModal>}

        {storeDraft && <AdminModal label={storeDraft.id ? "Edit inventory store" : "Add inventory store"} onClose={() => setStoreDraft(null)}>
            <form onSubmit={saveStore} className="p-4 sm:p-6"><ModalHeading title={storeDraft.id ? "Edit store" : "Add store"} onClose={() => setStoreDraft(null)} /><div className="grid gap-4 sm:grid-cols-2"><label className="text-sm font-medium">Store name<input required maxLength={100} value={storeDraft.name} onChange={(event) => updateStoreDraft("name", event.target.value)} className={field} aria-invalid={Boolean(errors.name)} /><FieldError errors={errors} name="name" /></label><label className="text-sm font-medium">Sort order<input type="number" min="-32768" max="32767" value={storeDraft.sort_order} onChange={(event) => updateStoreDraft("sort_order", event.target.value)} className={field} /><FieldError errors={errors} name="sort_order" /></label><label className="text-sm font-medium sm:col-span-2">Notes<input maxLength={255} value={storeDraft.notes || ""} onChange={(event) => updateStoreDraft("notes", event.target.value)} className={field} /><FieldError errors={errors} name="notes" /></label></div><div className="mt-5 flex flex-wrap justify-end gap-2"><ActionButton type="button" onClick={() => setStoreDraft(null)} className={secondary}>Cancel</ActionButton><ActionButton type="submit" busy={busy["save-store"]} busyText="Saving…" className={primary}>Save store</ActionButton></div></form>
        </AdminModal>}

        {stockDraft && <StockModal draft={stockDraft} setDraft={setStockDraft} errors={errors} busy={busy[`stock-${stockDraft.action}`]} onClose={() => setStockDraft(null)} onSubmit={submitStock} />}

        {printShoppingList && <div className="inventory-print-view hidden print:block"><h1 className="font-serif text-3xl">EatsTeatique Cafe · Shopping list</h1><p className="mb-5 mt-1 text-sm">Printed {new Date().toLocaleString()}</p>{(dashboard?.shopping_list || []).length ? dashboard.shopping_list.map((group) => <section key={group.store_id}><h2 className="border-b border-black pb-1 font-semibold">{group.store_name}</h2><ul>{group.items.map((item) => <li key={item.id}>{item.name} — current {quantityLabel(item.current_stock, item.unit)} — short by {quantityLabel(item.short_by, item.unit)}</li>)}</ul></section>) : <p>No low or out-of-stock items.</p>}</div>}
    </section>;
}

function ItemActions({ item, busy, onStock, onEdit, onDelete, onRestore }) {
    if (item.deleted_at) return <ActionButton type="button" busy={busy[`restore-item-${item.id}`]} onClick={onRestore} className={secondary}>Restore</ActionButton>;
    return <div className="flex min-w-40 flex-wrap gap-1.5"><ActionButton type="button" onClick={() => onStock("stock-in")} className="min-h-9 rounded border border-[#35442d] px-2 text-xs text-[#35442d] hover:bg-[#35442d]/5">Stock in</ActionButton><ActionButton type="button" onClick={() => onStock("stock-out")} className="min-h-9 rounded border border-[#35442d] px-2 text-xs text-[#35442d] hover:bg-[#35442d]/5">Stock out</ActionButton><ActionButton type="button" onClick={() => onStock("adjust")} className="min-h-9 rounded border border-[#35442d] px-2 text-xs text-[#35442d] hover:bg-[#35442d]/5">Adjust</ActionButton><ActionButton type="button" onClick={onEdit} className="min-h-9 rounded border border-[#35442d] px-2 text-xs text-[#35442d] hover:bg-[#35442d]/5">Edit</ActionButton><ActionButton type="button" busy={busy[`delete-item-${item.id}`]} onClick={onDelete} className="min-h-9 rounded border border-red-300 px-2 text-xs text-red-800 hover:bg-red-50">Delete</ActionButton></div>;
}
function ModalHeading({ title, onClose }) {
    return <div className="mb-5 flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[2px] text-[#667650]">Inventory</p><h2 className="mt-1 font-serif text-2xl">{title}</h2></div><button type="button" onClick={onClose} aria-label="Close dialog" className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-2xl text-[#756557] hover:bg-[#e9decc] focus:outline-none focus:ring-2 focus:ring-[#71815a]">×</button></div>;
}
function StockModal({ draft, setDraft, errors, busy, onClose, onSubmit }) {
    const title = { "stock-in": "Stock in", "stock-out": "Stock out", adjust: "Adjust stock count" }[draft.action];
    const update = (key, value) => setDraft((state) => ({ ...state, [key]: value }));
    let newValue = null;
    if (draft.action === "adjust") newValue = scaled(draft.actual_stock);
    else {
        const base = scaled(draft.item.current_stock);
        const amount = scaled(draft.quantity);
        if (base !== null && amount !== null) newValue = draft.action === "stock-in" ? base + amount : base - amount;
    }
    return <AdminModal label={title} onClose={onClose} className="max-h-[92dvh] w-full max-w-xl overflow-y-auto rounded-xl border border-[#b9aa94] bg-[#fbf6ec] shadow-2xl"><form onSubmit={onSubmit} className="p-4 sm:p-6"><ModalHeading title={title} onClose={onClose} /><p className="-mt-2 mb-4 text-sm text-[#756557]">{draft.item.name} · Current stock {quantityLabel(draft.item.current_stock, draft.item.unit)}</p>{draft.action === "adjust" ? <label className="block text-sm font-medium">Actual counted stock<input type="number" min="0" max="9999999999.99" step="0.01" required value={draft.actual_stock} onChange={(event) => update("actual_stock", event.target.value)} className={field} aria-invalid={Boolean(errors.actual_stock)} /><FieldError errors={errors} name="actual_stock" /></label> : <label className="block text-sm font-medium">Quantity<input type="number" min="0.01" max="9999999999.99" step="0.01" required value={draft.quantity} onChange={(event) => update("quantity", event.target.value)} className={field} aria-invalid={Boolean(errors.quantity)} /><FieldError errors={errors} name="quantity" /></label>}
        {draft.action !== "adjust" && <label className="mt-4 block text-sm font-medium">Reason<select value={draft.reason} onChange={(event) => update("reason", event.target.value)} className={field}>{draft.action === "stock-in" ? <><option value="purchase">Purchase</option><option value="other">Other</option></> : <><option value="used">Used</option><option value="waste">Waste</option><option value="expired">Expired</option><option value="other">Other</option></>}</select><FieldError errors={errors} name="reason" /></label>}
        {draft.action === "stock-in" && <label className="mt-4 block text-sm font-medium">Latest unit cost (optional)<input type="number" min="0" max="99999999.99" step="0.01" value={draft.unit_cost} onChange={(event) => update("unit_cost", event.target.value)} className={field} /><FieldError errors={errors} name="unit_cost" /></label>}
        <label className="mt-4 block text-sm font-medium">{draft.action === "adjust" ? "Required adjustment note" : "Note (optional)"}<textarea maxLength={255} required={draft.action === "adjust"} value={draft.note} onChange={(event) => update("note", event.target.value)} className={`${field} min-h-20 resize-y`} aria-invalid={Boolean(errors.note)} /><FieldError errors={errors} name="note" /></label>
        <p aria-live="polite" className={`mt-4 rounded-lg border p-3 text-sm font-semibold ${newValue !== null && newValue < 0n ? "border-red-300 bg-red-50 text-red-900" : "border-[#d8c8ad] bg-white/70 text-[#35442d]"}`}>{newValue === null ? "Enter a valid amount to preview the resulting stock." : `New stock: ${formatScaled(newValue)} ${draft.item.unit}`}{newValue !== null && newValue < 0n ? " · This would be negative and will be rejected." : ""}</p>
        <div className="mt-5 flex flex-wrap justify-end gap-2"><ActionButton type="button" onClick={onClose} className={secondary}>Cancel</ActionButton><ActionButton type="submit" busy={busy} busyText="Saving…" className={primary}>{title}</ActionButton></div>
    </form></AdminModal>;
}
function Pagination({ current, last, busy, onChange }) {
    if (last <= 1) return null;
    return <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-3"><p className="text-sm text-[#756557]">Page {current} of {last}</p><div className="flex gap-2"><ActionButton type="button" disabled={current <= 1} busy={busy} onClick={() => onChange(current - 1)} className={secondary}>Previous</ActionButton><ActionButton type="button" disabled={current >= last} busy={busy} onClick={() => onChange(current + 1)} className={secondary}>Next</ActionButton></div></div>;
}
function EmptyPanel({ title, body }) {
    return <div className="mt-4 rounded-xl border border-dashed border-[#b9aa94] bg-[#fbf6ec] p-8 text-center"><h2 className="font-serif text-xl">{title}</h2><p className="mx-auto mt-2 max-w-xl text-sm text-[#756557]">{body}</p></div>;
}
function LegacyDashboardView({ dashboard, onOpenStore, onCopy, onPrint }) {
    const summary = dashboard.summary;
    const cards = [["Active items", summary.active_items], ["Active stores", summary.stores], ["Out of stock", summary.out_of_stock], ["Low stock", summary.low_stock], ["Estimated value", money(summary.estimated_stock_value)], ["Items without cost", summary.items_without_cost], ["No reorder level", summary.items_without_reorder_level]];
    const days = dashboard.activity || [];
    const maximum = days.reduce((max, day) => { const incoming = scaled(day.stock_in) || 0n; const outgoing = scaled(day.stock_out) || 0n; return incoming > max ? incoming : outgoing > max ? outgoing : max; }, 0n);
    return <div className="mt-5 space-y-5">
        {summary.active_items === 0 && <div className="rounded-xl border border-[#d8c8ad] bg-white/80 p-4 text-sm text-[#35442d]"><strong>Inventory setup is ready.</strong> Add stores and items to begin tracking supplies.</div>}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{cards.map(([label, value]) => <article key={label} className="min-w-0 rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-[#667650]">{label}</p><p className="mt-2 break-words font-serif text-2xl text-[#201a15]">{value}</p>{label === "Estimated value" && <p className="mt-1 text-xs text-[#756557]">Excludes {summary.items_without_cost} item{summary.items_without_cost === 1 ? "" : "s"} with no unit cost.</p>}</article>)}</div>
        <div className="grid min-w-0 gap-5 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,0.95fr)]">
            <section className="min-w-0 rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#667650]">Store overview</p><h2 className="font-serif text-2xl">Stock by store</h2></div><span className="text-xs text-[#756557]">Select a store to see its items</span></div>{dashboard.stores.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2">{dashboard.stores.map((store) => <button key={store.id} type="button" disabled={!store.item_count} onClick={() => onOpenStore(store.id)} className="min-w-0 rounded-lg border border-[#d8c8ad] bg-white p-3 text-left transition hover:border-[#71815a] hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-[#71815a] disabled:cursor-default disabled:opacity-80"><div className="flex items-start justify-between gap-2"><strong className="break-words">{store.name}</strong>{!store.is_active && <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] text-stone-700">Inactive</span>}</div><p className="mt-2 text-xs text-[#756557]">{store.item_count} item{store.item_count === 1 ? "" : "s"} · {store.low_count} low · {store.out_count} out</p><p className="mt-2 text-sm font-semibold text-[#35442d]">Estimated {money(store.estimated_value)}</p></button>)}</div> : <p className="mt-4 text-sm text-[#756557]">No stores yet. Add stores to organize supplies.</p>}</section>
            <section className="min-w-0 rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#667650]">Last 14 days</p><h2 className="font-serif text-2xl">Stock movement</h2></div><div className="flex gap-3 text-xs"><span className="inline-flex items-center gap-1"><i className="h-3 w-3 rounded-sm bg-[#35442d]" />In</span><span className="inline-flex items-center gap-1"><i className="h-3 w-3 rounded-sm bg-[#c2793a]" />Out</span></div></div><svg role="img" aria-label="Daily stock in and stock out totals for the last 14 days" viewBox="0 0 700 220" className="mt-3 h-52 w-full overflow-visible"><line x1="24" y1="175" x2="690" y2="175" stroke="#b9aa94" />{days.map((day, index) => { const incoming = scaled(day.stock_in) || 0n; const outgoing = scaled(day.stock_out) || 0n; const barHeight = (amount) => maximum === 0n ? 0 : Number((amount * 130n) / maximum); const x = 34 + index * 47; const inHeight = barHeight(incoming); const outHeight = barHeight(outgoing); return <g key={day.date}><rect x={x} y={175 - inHeight} width="14" height={inHeight} rx="2" fill="#35442d"><title>{`${day.date}: stock in ${quantityChartLabel(day.stock_in)}`}</title></rect><rect x={x + 17} y={175 - outHeight} width="14" height={outHeight} rx="2" fill="#c2793a"><title>{`${day.date}: stock out ${quantityChartLabel(day.stock_out)}`}</title></rect>{incoming !== 0n && <text x={x + 7} y={171 - inHeight} textAnchor="middle" fontSize="8" fontWeight="700" fill="#35442d">{quantityChartLabel(day.stock_in)}</text>}{outgoing !== 0n && <text x={x + 24} y={171 - outHeight} textAnchor="middle" fontSize="8" fontWeight="700" fill="#a85f2d">{quantityChartLabel(day.stock_out)}</text>}{index % 2 === 0 && <text x={x + 15} y="198" textAnchor="middle" fontSize="9" fill="#756557">{day.date.slice(5)}</text>}</g>; })}</svg><p className="text-xs text-[#756557]">Bars include initial stock and positive or negative adjustments. Values are quantities in each item’s unit.</p></section>
        </div>
        <section className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#667650]">Shop store by store</p><h2 className="font-serif text-2xl">Shopping list</h2><p className="mt-1 text-sm text-[#756557]">Low and out-of-stock supplies, grouped by where they are bought.</p></div><div className="flex flex-wrap gap-2"><ActionButton type="button" onClick={onCopy} className={secondary}>Copy list</ActionButton><ActionButton type="button" onClick={onPrint} className={secondary}>Print list</ActionButton></div></div>{dashboard.shopping_list?.length ? <div className="mt-4 grid gap-4 lg:grid-cols-2">{dashboard.shopping_list.map((group) => <section key={group.store_id} className="rounded-lg border border-[#d8c8ad] bg-white p-4"><h3 className="font-serif text-lg">{group.store_name}</h3><ul className="mt-2 divide-y divide-[#eee3d1]">{group.items.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span className="min-w-0 break-words"><StatusPill status={item.status} /> <strong className="ml-2">{item.name}</strong><span className="ml-2 text-xs text-[#756557]">Now {quantityLabel(item.current_stock, item.unit)}</span></span><span className="shrink-0 text-xs font-semibold text-[#35442d]">Short by {quantityLabel(item.short_by, item.unit)}</span></li>)}</ul></section>)}</div> : <p className="mt-4 rounded-lg bg-white/70 p-4 text-sm text-[#756557]">Everything with a reorder level is currently above it, and no items are out of stock.</p>}</section>
        <section className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-5"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#667650]">Audit trail</p><h2 className="font-serif text-2xl">Recent activity</h2></div>{dashboard.recent_activity?.length ? <div className="mt-3 divide-y divide-[#d8c8ad]">{dashboard.recent_activity.map((movement) => <div key={movement.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><div className="min-w-0"><strong>{movement.item_name}</strong><p className="text-xs text-[#756557]">{movement.store_name} · {movement.type.replaceAll("_", " ")} · {movement.reason || "initial"} · {movement.admin_name}</p></div><div className="shrink-0 text-right"><p className="font-semibold">{movement.quantity.startsWith("-") ? "−" : "+"}{quantityLabel(movement.quantity.replace(/^-/, ""), movement.item_unit)}</p><p className="text-xs text-[#756557]">{new Date(movement.created_at).toLocaleString()}</p></div></div>)}</div> : <p className="mt-3 text-sm text-[#756557]">No stock changes have been recorded yet.</p>}</section>
    </div>;
}
function DashboardView({ dashboard, activityDate, chartItemId, chartLoading, onDateChange, onChartItemChange, onOpenStore, onCopy, onPrint }) {
    const summary = dashboard.summary;
    const cards = [["Active items", summary.active_items], ["Active stores", summary.stores], ["Out of stock", summary.out_of_stock], ["Low stock", summary.low_stock], ["Estimated value", money(summary.estimated_stock_value)], ["Items without cost", summary.items_without_cost], ["No reorder level", summary.items_without_reorder_level]];
    const days = dashboard.activity || [];
    const maximum = days.reduce((max, day) => {
        const incoming = scaled(day.stock_in) || 0n;
        const outgoing = scaled(day.stock_out) || 0n;
        return incoming > max ? incoming : outgoing > max ? outgoing : max;
    }, 0n);
    const chartIsQuantity = dashboard.activity_mode === "quantity";
    const chartUnit = chartIsQuantity ? dashboard.activity_unit : "movements";
    const barPercent = (amount) => maximum === 0n ? 0 : Math.max(1, Number((amount * 10000n) / maximum) / 100);
    const monthLabel = dashboard.activity_month ? new Date(`${dashboard.activity_month}-01T12:00:00`).toLocaleDateString(undefined, { month: "long", year: "numeric" }) : "Selected month";
    const chartWeekStart = mondayStart(new Date(activityDate + "T12:00:00"));
    const chartWeekEnd = new Date(chartWeekStart + "T12:00:00");
    chartWeekEnd.setDate(chartWeekEnd.getDate() + 6);
    const weekRange = new Date(chartWeekStart + "T12:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" }) + " – " + chartWeekEnd.toLocaleDateString(undefined, { month: "short", day: "numeric" });
    return <div className="mt-5 space-y-5">
        {summary.active_items === 0 && <div className="rounded-xl border border-[#d8c8ad] bg-white/80 p-4 text-sm text-[#35442d]"><strong>Inventory setup is ready.</strong> Add stores and items to begin tracking supplies.</div>}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{cards.map(([label, value]) => <article key={label} className="min-w-0 rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm"><p className="text-xs font-semibold uppercase tracking-wide text-[#667650]">{label}</p><p className="mt-2 break-words font-serif text-2xl text-[#201a15]">{value}</p>{label === "Estimated value" && <p className="mt-1 text-xs text-[#756557]">Excludes {summary.items_without_cost} item{summary.items_without_cost === 1 ? "" : "s"} with no unit cost.</p>}</article>)}</div>
        <div className="min-w-0 space-y-5">
            <section className="min-w-0 rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-5">
                <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#667650]">{weekRange}</p><h2 className="font-serif text-2xl">Stock movement · 7 days</h2></div><div className="flex gap-3 text-xs"><span className="inline-flex items-center gap-1"><i className="h-3 w-3 rounded-sm bg-[#35442d]" />In</span><span className="inline-flex items-center gap-1"><i className="h-3 w-3 rounded-sm bg-[#c2793a]" />Out</span></div></div>
                <div className="mt-3 grid gap-3 sm:grid-cols-2"><label className="text-sm font-medium">Choose date<input type="date" value={activityDate} onChange={(event) => onDateChange(event.target.value)} className={field} /></label><label className="text-sm font-medium">Track item<select value={chartItemId} onChange={(event) => onChartItemChange(event.target.value)} className={field}><option value="">All items · movement count</option>{dashboard.chart_items.map((item) => <option key={item.id} value={item.id}>{item.name} · {item.store_name} ({item.unit})</option>)}</select></label></div>
                <div className="mt-3 rounded-lg border border-[#e1d5c2] bg-white p-3"><div aria-busy={chartLoading} className="relative h-[320px]"><div role="img" aria-label={`Daily stock in and stock out for the week beginning ${chartWeekStart}`} className={`grid h-full grid-cols-7 gap-1 rounded p-2 sm:gap-3 ${chartLoading ? "invisible" : ""}`} style={{ backgroundImage: "repeating-linear-gradient(to top, transparent 0, transparent calc(25% - 1px), #eee3d1 calc(25% - 1px), #eee3d1 25%)" }}>{days.map((day) => { const incoming = scaled(day.stock_in) || 0n; const outgoing = scaled(day.stock_out) || 0n; const dayNumber = day.date.slice(-2).replace(/^0/, ""); const weekday = new Date(`${day.date}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" }); return <div key={day.date} role="group" aria-label={`${weekday}, ${day.date}. In ${quantityChartLabel(day.stock_in)} ${chartUnit}; out ${quantityChartLabel(day.stock_out)} ${chartUnit}.`} className="flex min-w-0 flex-col items-center"><div className="flex min-h-0 w-full flex-1 items-end justify-center gap-1"><div title={`${day.date}: in ${quantityChartLabel(day.stock_in)} ${chartUnit}`} className="relative w-2.5 rounded-t bg-[#35442d] sm:w-5" style={{ height: barPercent(incoming) + "%" }}><span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap text-[9px] font-bold leading-none text-[#35442d]">{quantityChartLabel(day.stock_in)}</span></div><div title={`${day.date}: out ${quantityChartLabel(day.stock_out)} ${chartUnit}`} className="relative w-2.5 rounded-t bg-[#c2793a] sm:w-5" style={{ height: barPercent(outgoing) + "%" }}><span className="absolute bottom-full left-1/2 mb-1 -translate-x-1/2 whitespace-nowrap text-[9px] font-bold leading-none text-[#a85f2d]">{quantityChartLabel(day.stock_out)}</span></div></div><span className="mt-2 text-sm font-bold text-[#35442d] sm:text-base">{dayNumber}</span><span className="text-[10px] text-[#756557] sm:text-xs">{weekday}</span></div>; })}</div>{chartLoading && <div role="status" aria-live="polite" className="absolute inset-0 flex items-center justify-center gap-2 rounded bg-white/90 text-sm font-semibold text-[#35442d]"><span aria-hidden="true" className="h-5 w-5 animate-spin rounded-full border-2 border-[#d8c8ad] border-t-[#35442d]" />Updating graph…</div>}</div></div>
            </section>
        <section className="min-w-0 rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#667650]">Store overview</p><h2 className="font-serif text-2xl">Stock by store</h2></div><span className="text-xs text-[#756557]">Select a store to see its items</span></div>{dashboard.stores.length ? <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{dashboard.stores.map((store) => <button key={store.id} type="button" disabled={!store.item_count} onClick={() => onOpenStore(store.id)} className="min-w-0 rounded-lg border border-[#d8c8ad] bg-white p-3 text-left transition hover:border-[#71815a] hover:shadow-sm focus:outline-none focus:ring-2 focus:ring-[#71815a] disabled:cursor-default disabled:opacity-80"><div className="flex items-start justify-between gap-2"><strong className="break-words">{store.name}</strong>{!store.is_active && <span className="rounded-full bg-stone-200 px-2 py-0.5 text-[10px] text-stone-700">Inactive</span>}</div><p className="mt-2 text-xs text-[#756557]">{store.item_count} item{store.item_count === 1 ? "" : "s"} · {store.low_count} low · {store.out_count} out</p><p className="mt-2 text-sm font-semibold text-[#35442d]">Estimated {money(store.estimated_value)}</p></button>)}</div> : <p className="mt-4 text-sm text-[#756557]">No stores yet. Add stores to organize supplies.</p>}</section>
        <section className="min-w-0 rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-5"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#667650]">Shop store by store</p><h2 className="font-serif text-2xl">Shopping list</h2><p className="mt-1 text-sm text-[#756557]">Low and out-of-stock supplies, grouped by where they are bought.</p></div><div className="flex flex-wrap gap-2"><ActionButton type="button" onClick={onCopy} className={secondary}>Copy list</ActionButton><ActionButton type="button" onClick={onPrint} className={secondary}>Print list</ActionButton></div></div>{dashboard.shopping_list?.length ? <div className="mt-4 grid gap-4 lg:grid-cols-2">{dashboard.shopping_list.map((group) => <section key={group.store_id} className="rounded-lg border border-[#d8c8ad] bg-white p-4"><h3 className="font-serif text-lg">{group.store_name}</h3><ul className="mt-2 divide-y divide-[#eee3d1]">{group.items.map((item) => <li key={item.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm"><span className="min-w-0 break-words"><StatusPill status={item.status} /> <strong className="ml-2">{item.name}</strong><span className="ml-2 text-xs text-[#756557]">Now {quantityLabel(item.current_stock, item.unit)}</span></span><span className="shrink-0 text-xs font-semibold text-[#35442d]">Short by {quantityLabel(item.short_by, item.unit)}</span></li>)}</ul></section>)}</div> : <p className="mt-4 rounded-lg bg-white/70 p-4 text-sm text-[#756557]">Everything with a reorder level is currently above it, and no items are out of stock.</p>}</section>
        <section className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-5"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#667650]">Audit trail · {monthLabel}</p><h2 className="font-serif text-2xl">Recent activity</h2><p className="mt-1 text-xs text-[#756557]">Latest 10 stock changes in the selected calendar month.</p></div>{dashboard.recent_activity?.length ? <div className="mt-3 divide-y divide-[#d8c8ad]">{dashboard.recent_activity.map((movement) => <div key={movement.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"><div className="min-w-0"><strong>{movement.item_name}</strong><p className="text-xs text-[#756557]">{movement.store_name} · {movement.type.replaceAll("_", " ")} · {movement.reason || "initial"} · {movement.admin_name}</p></div><div className="shrink-0 text-right"><p className="font-semibold">{movement.quantity.startsWith("-") ? "−" : "+"}{quantityLabel(movement.quantity.replace(/^-/, ""), movement.item_unit)}</p><p className="text-xs text-[#756557]">{new Date(movement.created_at).toLocaleString()}</p></div></div>)}</div> : <p className="mt-3 text-sm text-[#756557]">No stock changes in this month.</p>}</section>
        </div>
    </div>;
}
function quantityChartLabel(value) { return String(value ?? "0.00"); }
function MovementRow({ movement }) {
    const negative = String(movement.quantity).startsWith("-");
    return <tr><td className="px-3 py-3 text-xs">{new Date(movement.created_at).toLocaleString()}</td><td className="px-3 py-3"><strong>{movement.item_name || "Deleted item"}</strong><p className="text-xs text-[#756557]">{movement.store_name || "Store removed"}</p></td><td className="px-3 py-3 capitalize">{movement.type.replaceAll("_", " ")}</td><td className="px-3 py-3 font-semibold">{negative ? "−" : "+"}{quantityLabel(String(movement.quantity).replace(/^-/, ""), movement.item_unit)}</td><td className="px-3 py-3">{quantityLabel(movement.stock_after, movement.item_unit)}</td><td className="max-w-56 px-3 py-3"><span className="capitalize">{movement.reason || "Initial stock"}</span>{movement.note && <p className="break-words text-xs text-[#756557]">{movement.note}</p>}</td><td className="px-3 py-3">{movement.admin_name}</td></tr>;
}
function MovementCard({ movement }) {
    const negative = String(movement.quantity).startsWith("-");
    return <article className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm"><div className="flex items-start justify-between gap-3"><div><h3 className="font-semibold">{movement.item_name || "Deleted item"}</h3><p className="text-xs text-[#756557]">{movement.store_name || "Store removed"} · {movement.type.replaceAll("_", " ")}</p></div><strong>{negative ? "−" : "+"}{quantityLabel(String(movement.quantity).replace(/^-/, ""), movement.item_unit)}</strong></div><p className="mt-2 text-sm">Stock after: {quantityLabel(movement.stock_after, movement.item_unit)}</p><p className="mt-1 text-xs text-[#756557]">{movement.reason || "Initial stock"}{movement.note ? ` · ${movement.note}` : ""}</p><p className="mt-1 text-xs text-[#756557]">{movement.admin_name} · {new Date(movement.created_at).toLocaleString()}</p></article>;
}
