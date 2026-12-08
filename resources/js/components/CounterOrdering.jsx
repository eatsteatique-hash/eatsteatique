import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";

const money = (amount) => new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(Number(amount || 0));

function ProductImage({ product }) {
    const [failed, setFailed] = useState(false);
    useEffect(() => setFailed(false), [product.image_url]);
    return product.image_url && !failed
        ? <img src={product.image_url} alt={product.name} loading="lazy" onError={() => setFailed(true)} className="h-full w-full object-cover" />
        : <div className="grid h-full place-items-center bg-gradient-to-br from-[#e8dcc6] to-[#f8f1e4] font-serif text-4xl text-[#71815a]" aria-hidden="true">E</div>;
}

const statusStyles = {
    pending: "bg-yellow-100 text-yellow-900",
    validated: "bg-blue-100 text-blue-900",
    preparing: "bg-orange-100 text-orange-900",
    ready: "bg-green-100 text-green-900",
    expired: "bg-stone-200 text-stone-800",
};

export default function CounterOrdering({ auth, onCreated, orders = [] }) {
    const [categories, setCategories] = useState([]);
    const [categoryFilter, setCategoryFilter] = useState("All");
    const [productSearch, setProductSearch] = useState("");
    const [appliedProductSearch, setAppliedProductSearch] = useState("");
    const [searchingProducts, setSearchingProducts] = useState(false);
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [selectedVariant, setSelectedVariant] = useState("");
    const [selectedAddons, setSelectedAddons] = useState([]);
    const [quantity, setQuantity] = useState(1);
    const [cart, setCart] = useState([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [error, setError] = useState("");

    async function loadMenu() {
        setLoading(true);
        setError("");
        try {
            const response = await api("/admin/counter-menu", { headers: auth, cache: "no-store" });
            setCategories(response.data || []);
        } catch (requestError) {
            setError(requestError.message || "The counter menu could not be loaded.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => { loadMenu(); }, [auth.Authorization]);

    useEffect(() => {
        const query = productSearch.trim().toLocaleLowerCase();
        if (!query) {
            setAppliedProductSearch("");
            setSearchingProducts(false);
            return undefined;
        }

        setSearchingProducts(true);
        const timer = window.setTimeout(() => {
            setAppliedProductSearch(query);
            setSearchingProducts(false);
        }, 250);
        return () => window.clearTimeout(timer);
    }, [productSearch]);

    const products = useMemo(() => categories
        .filter((category) => categoryFilter === "All" || category.name === categoryFilter)
        .flatMap((category) => category.products.map((product) => ({ ...product, category: category.name, addons: category.addons || [] }))),
    [categories, categoryFilter]);
    const filteredProducts = useMemo(() => {
        if (!appliedProductSearch) return products;
        return products.filter((product) => [product.name, product.category, product.description]
            .some((value) => String(value || "").toLocaleLowerCase().includes(appliedProductSearch)));
    }, [products, appliedProductSearch]);
    const subtotal = cart.reduce((total, item) => total + item.quantity * (Number(item.variant.price) + item.addons.reduce((sum, addon) => sum + Number(addon.price), 0)), 0);
    const itemCount = cart.reduce((total, item) => total + item.quantity, 0);

    function openProduct(product) {
        setSelectedProduct(product);
        setSelectedVariant(String(product.variants[0]?.id || ""));
        setSelectedAddons([]);
        setQuantity(1);
    }

    function addSelection() {
        const variant = selectedProduct?.variants.find((item) => String(item.id) === selectedVariant);
        if (!variant) return;
        const addons = selectedProduct.addons.filter((addon) => selectedAddons.includes(addon.id));
        const key = `${variant.id}:${addons.map((addon) => addon.id).sort((a, b) => a - b).join(",")}`;
        setCart((current) => {
            const existing = current.find((item) => item.key === key);
            return existing
                ? current.map((item) => item.key === key ? { ...item, quantity: Math.min(20, item.quantity + quantity) } : item)
                : [...current, { key, product: selectedProduct, variant, addons, quantity }];
        });
        setSelectedProduct(null);
    }

    function changeQuantity(key, nextQuantity) {
        setCart((current) => nextQuantity < 1
            ? current.filter((item) => item.key !== key)
            : current.map((item) => item.key === key ? { ...item, quantity: Math.min(20, nextQuantity) } : item));
    }

    async function submitOrder(event) {
        event.preventDefault();
        if (!cart.length || submitting) return;
        const formElement = event.currentTarget;
        setSubmitting(true);
        setError("");
        const form = new FormData(event.currentTarget);
        try {
            await api("/admin/counter-orders", {
                method: "POST",
                headers: auth,
                body: JSON.stringify({
                    customer_name: form.get("customer_name"),
                    order_type: form.get("order_type"),
                    items: cart.map((item) => ({
                        variant_id: item.variant.id,
                        quantity: item.quantity,
                        addons: item.addons.map((addon) => ({ addon_id: addon.id, quantity: item.quantity })),
                    })),
                }),
            });
            setCart([]);
            formElement.reset();
            setSubmitting(false);
            await onCreated?.();
        } catch (requestError) {
            setSubmitting(false);
            setError(requestError.message || "The counter order could not be placed.");
        }
    }

    return (
        <section className="mt-6 animate-fade-in">
            <div className="mb-5 rounded-2xl border border-[#d8c8ad] bg-[#fffaf1] p-5 shadow-sm sm:p-6">
                <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[#667650]">Staff order entry</p>
                <div className="mt-1 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
                    <div><h2 className="font-serif text-3xl text-[#201a15]">Counter ordering</h2><p className="mt-1 text-sm text-[#756557]">Add what the customer asks for. Their order will appear in the queue for the cook to review.</p></div>
                    <span className="rounded-full bg-[#fff4d6] px-3 py-1.5 text-xs font-semibold text-amber-900">New orders enter pending</span>
                </div>
            </div>

            <section aria-label="Active order tickets" className="mb-5 rounded-2xl border border-[#d8c8ad] bg-[#f6efdf] p-3 shadow-sm sm:p-4">
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-[#667650]">Order queue</p>
                        <h3 className="font-serif text-lg text-[#201a15]">Live order tickets</h3>
                    </div>
                    <span className="rounded-full bg-white/80 px-3 py-1 text-xs text-[#756557]">Refreshes every 10 seconds</span>
                </div>
                {orders.filter((order) => !["completed", "cancelled", "expired"].includes(order.status)).length === 0 ? (
                    <p className="rounded-xl border border-dashed border-[#b9aa94] bg-white/60 px-4 py-3 text-sm text-[#756557]">No active order tickets.</p>
                ) : (
                    <div className="grid max-h-48 gap-2 overflow-y-auto overscroll-contain pr-1 sm:grid-cols-2 xl:grid-cols-3">
                        {orders.filter((order) => !["completed", "cancelled", "expired"].includes(order.status)).map((order) => (
                            <article key={order.id} className="relative overflow-hidden rounded-xl border border-dashed border-[#b9aa94] bg-[#fffdf8] px-4 py-3 shadow-sm">
                                <div className="flex items-center justify-between gap-3 border-b border-dashed border-[#d8c8ad] pb-2">
                                    <span className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#71815a]">Order ticket</span>
                                    <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${statusStyles[order.status] || "bg-stone-100 text-stone-800"}`}>
                                        {String(order.status).replaceAll("_", " ")}
                                    </span>
                                </div>
                                <p className="mt-2 truncate font-serif text-lg font-semibold text-[#201a15]" title={order.customer_name}>{order.customer_name}</p>
                            </article>
                        ))}
                    </div>
                )}
            </section>

            {error && <p role="alert" className="mb-4 rounded-xl border border-red-300 bg-red-50 p-3 text-sm text-red-900">{error}</p>}

            <div className="grid min-w-0 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(320px,390px)]">
                <section className="order-2 min-w-0 rounded-2xl border border-[#d8c8ad] bg-[#fffaf1] p-4 shadow-sm sm:p-5 xl:order-1">
                    <label className="mb-4 block md:hidden"><span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#536137]">Category</span><select value={categoryFilter} onChange={(event) => setCategoryFilter(event.target.value)} className="min-h-11 w-full rounded-lg border border-[#b9aa94] bg-white px-3 text-sm">{["All", ...categories.map((category) => category.name)].map((name) => <option key={name}>{name}</option>)}</select></label>
                    <div className="mb-4 hidden flex-wrap gap-2 md:flex">{["All", ...categories.map((category) => category.name)].map((name) => <button key={name} type="button" onClick={() => setCategoryFilter(name)} aria-pressed={categoryFilter === name} className={`min-h-10 rounded-lg border px-3 py-2 text-sm font-semibold ${categoryFilter === name ? "border-[#35442d] bg-[#35442d] text-white" : "border-[#d2c2a5] bg-white text-[#35442d] hover:bg-[#f4ecdd]"}`}>{name}</button>)}</div>
                    <label className="relative mb-4 block">
                        <span className="sr-only">Search counter products</span>
                        <input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="Search products or categories…" className="min-h-11 w-full rounded-lg border border-[#b9aa94] bg-white px-3 pr-28 text-sm text-[#201a15] outline-none focus:border-[#667650] focus:ring-2 focus:ring-[#667650]/30" />
                        {searchingProducts && <span role="status" className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-2 text-xs text-[#536137]"><span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-[#536137] border-r-transparent" />Searching</span>}
                    </label>
                    {loading ? <div className="grid grid-cols-2 gap-3 sm:grid-cols-3"><div className="col-span-full py-12 text-center text-sm text-[#756557]">Loading counter menu…</div></div> : filteredProducts.length === 0 ? <p className="rounded-xl border border-dashed border-[#b9aa94] p-8 text-center text-sm text-[#756557]">{appliedProductSearch ? "No products match your search." : "No available products in this category."}</p> : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 2xl:grid-cols-4">{filteredProducts.map((product, index) => <button key={`${product.category}-${product.name}-${index}`} type="button" onClick={() => openProduct(product)} className="group min-w-0 overflow-hidden rounded-xl border border-[#d8c8ad] bg-white text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#71815a]"><div className="aspect-[4/3] overflow-hidden bg-[#e9decc]"><ProductImage product={product} /></div><div className="p-3"><p className="line-clamp-1 text-[10px] font-semibold uppercase tracking-wide text-[#71815a]">{product.category}</p><p className="mt-1 line-clamp-2 font-serif text-base text-[#201a15]">{product.name}</p><p className="mt-2 text-sm font-semibold text-[#35442d]">From {money(Math.min(...product.variants.map((variant) => Number(variant.price))))}</p></div></button>)}</div>}
                </section>

                <aside className="order-1 flex max-h-[min(78vh,700px)] min-h-0 min-w-0 flex-col overflow-y-auto overscroll-contain rounded-2xl border border-[#d8c8ad] bg-[#fffaf1] p-4 shadow-sm sm:p-5 xl:sticky xl:top-4 xl:order-2 xl:max-h-[calc(100vh-2rem)]">
                    <div className="flex items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#667650]">Current order</p><h3 className="font-serif text-2xl text-[#201a15]">Basket</h3></div><span className="rounded-full bg-[#e9decc] px-3 py-1 text-xs font-semibold text-[#35442d]">{itemCount} items</span></div>
                    {cart.length === 0 ? <p className="mt-4 rounded-xl bg-white/70 p-5 text-center text-sm text-[#756557]">Choose products to start a counter order.</p> : <>
                        <ul className="mt-4 max-h-[32vh] divide-y divide-[#d8c8ad] overflow-y-auto overscroll-contain pr-1">{cart.map((item) => <li key={item.key} className="py-3 first:pt-0"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="font-semibold text-[#201a15]">{item.product.name}</p><p className="text-xs text-[#756557]">{item.variant.size.name}{item.variant.temperature !== "none" ? ` · ${item.variant.temperature}` : ""}</p>{item.addons.map((addon) => <p key={addon.id} className="text-xs text-[#756557]">+ {addon.name}</p>)}</div><strong className="shrink-0 text-sm">{money(item.quantity * (Number(item.variant.price) + item.addons.reduce((sum, addon) => sum + Number(addon.price), 0)))}</strong></div><div className="mt-2 flex items-center justify-between"><div className="flex items-center rounded-lg border border-[#d2c2a5] bg-white"><button type="button" onClick={() => changeQuantity(item.key, item.quantity - 1)} aria-label={`Remove one ${item.product.name}`} className="h-9 w-9">−</button><span className="min-w-8 text-center text-sm font-semibold">{item.quantity}</span><button type="button" onClick={() => changeQuantity(item.key, item.quantity + 1)} aria-label={`Add one ${item.product.name}`} className="h-9 w-9">+</button></div><button type="button" onClick={() => changeQuantity(item.key, 0)} className="text-xs font-semibold text-red-800 underline">Remove</button></div></li>)}</ul>
                        <form onSubmit={submitOrder} className="mt-4 space-y-3 border-t border-[#d8c8ad] pt-4">
                            <label className="block text-sm font-medium">Customer name to call<input name="customer_name" required maxLength={100} className="mt-1 min-h-11 w-full rounded-lg border border-[#b9aa94] bg-white px-3 text-sm" placeholder="Name for the order" /></label>
                            <label className="block text-sm font-medium">Order type<select name="order_type" className="mt-1 min-h-11 w-full rounded-lg border border-[#b9aa94] bg-white px-3 text-sm"><option value="dine_in">Dine in</option><option value="takeout">Takeout</option></select></label>
                            <div className="flex justify-between border-t border-[#d8c8ad] pt-3 text-lg font-bold"><span>Total</span><span>{money(subtotal)}</span></div>
                            <button type="submit" disabled={submitting} className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-lg bg-[#35442d] px-4 py-3 font-semibold text-white transition hover:bg-[#526344] disabled:cursor-wait disabled:opacity-60">{submitting ? "Sending to queue…" : "Place counter order"}</button>
                        </form>
                    </>}
                </aside>
            </div>

            {selectedProduct && (
                <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm sm:p-6" onClick={(event) => { if (event.target === event.currentTarget) setSelectedProduct(null); }}>
                    <section role="dialog" aria-modal="true" aria-labelledby="counter-product-title" className="grid max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#d2c2a5] bg-[#fffaf1] shadow-2xl sm:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
                        <div className="aspect-[4/3] bg-[#e9decc] sm:aspect-auto sm:min-h-[360px]"><ProductImage product={selectedProduct} /></div>
                        <div className="p-5 sm:p-6"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wide text-[#71815a]">{selectedProduct.category}</p><h2 id="counter-product-title" className="font-serif text-2xl">{selectedProduct.name}</h2></div><button type="button" onClick={() => setSelectedProduct(null)} aria-label="Close product options" className="grid h-9 w-9 place-items-center rounded-full text-xl hover:bg-[#e9decc]">×</button></div><p className="mt-2 text-sm text-[#756557]">{selectedProduct.description || "Made fresh for you."}</p>
                            <label className="mt-5 block text-sm font-semibold">Size and temperature<select value={selectedVariant} onChange={(event) => setSelectedVariant(event.target.value)} className="mt-1 min-h-11 w-full rounded-lg border border-[#b9aa94] bg-white px-3 font-normal">{selectedProduct.variants.map((variant) => <option key={variant.id} value={variant.id}>{variant.size.name}{variant.temperature !== "none" ? ` · ${variant.temperature}` : ""} — {money(variant.price)}</option>)}</select></label>
                            {selectedProduct.addons.length > 0 && <fieldset className="mt-4"><legend className="text-sm font-semibold">Optional add-ons</legend><div className="mt-1 divide-y divide-[#d8c8ad]">{selectedProduct.addons.map((addon) => <label key={addon.id} className="flex min-h-11 items-center justify-between gap-3 py-2 text-sm"><span>{addon.name}<span className="ml-2 text-xs text-[#756557]">+ {money(addon.price)} each</span></span><input type="checkbox" checked={selectedAddons.includes(addon.id)} onChange={(event) => setSelectedAddons((current) => event.target.checked ? [...current, addon.id] : current.filter((id) => id !== addon.id))} /></label>)}</div></fieldset>}
                            <div className="mt-4 flex items-center justify-between"><span className="text-sm font-semibold">Quantity</span><div className="flex items-center rounded-lg border border-[#b9aa94] bg-white"><button type="button" onClick={() => setQuantity((current) => Math.max(1, current - 1))} className="h-10 w-10">−</button><span className="min-w-9 text-center font-semibold">{quantity}</span><button type="button" onClick={() => setQuantity((current) => Math.min(20, current + 1))} className="h-10 w-10">+</button></div></div>
                            <button type="button" onClick={addSelection} className="mt-5 min-h-12 w-full rounded-lg bg-[#35442d] px-4 py-3 font-semibold text-white hover:bg-[#526344]">Add to current order</button>
                        </div>
                    </section>
                </div>
            )}
        </section>
    );
}
