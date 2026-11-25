import { useEffect, useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { api } from "../lib/api";

const currency = new Intl.NumberFormat("en-PH", {
    style: "currency",
    currency: "PHP",
});

function money(amount) {
    return currency.format(amount);
}

function orderStatusClass(status) {
    const colors = {
        pending: "bg-yellow-100 text-yellow-900 ring-1 ring-yellow-300",
        validated: "bg-blue-100 text-blue-900 ring-1 ring-blue-200",
        preparing: "bg-orange-100 text-orange-900 ring-1 ring-orange-300",
        ready: "bg-green-100 text-green-900 ring-1 ring-green-300",
        completed: "bg-green-100 text-green-900 ring-1 ring-green-300",
        cancelled: "bg-red-100 text-red-900 ring-1 ring-red-200",
        expired: "bg-stone-200 text-stone-800 ring-1 ring-stone-300",
    };
    return colors[status] || "bg-stone-100 text-stone-800 ring-1 ring-stone-200";
}

function isQrExpired(order, now = Date.now()) {
    return Boolean(order.qr_expires_at && Date.parse(order.qr_expires_at) <= now);
}

function saveActiveOrders(orders) {
    const tokens = orders.map((order) => order.qr_token);
    let expirations = {};

    try {
        expirations = JSON.parse(localStorage.getItem("coffee-order-expirations") || "{}");
    } catch {
        expirations = {};
    }

    for (const order of orders) {
        if (order.qr_expires_at) expirations[order.qr_token] = order.qr_expires_at;
    }

    expirations = Object.fromEntries(Object.entries(expirations).filter(([token]) => tokens.includes(token)));
    localStorage.setItem("coffee-order-tokens", JSON.stringify(tokens));
    localStorage.setItem("coffee-order-expirations", JSON.stringify(expirations));
    localStorage.removeItem("coffee-order-token");
}

function ProductImage({ product, className = "" }) {
    const [failed, setFailed] = useState(false);
    useEffect(() => setFailed(false), [product.image]);
    return (
        <div className={`relative aspect-[3/2] overflow-hidden bg-[#e9decc] ${className}`}>
            {product.image && !failed ? (
                <img
                    src={product.image}
                    alt={product.name}
                    loading="lazy"
                    onError={() => setFailed(true)}
                    className="h-full w-full object-cover"
                />
            ) : <div className="grid h-full w-full place-items-center text-xs text-[#756557]">Image unavailable</div>}
        </div>
    );
}

function SectionHeading({ eyebrow, title, description }) {
    return (
        <div className="mb-8 flex flex-col gap-3 border-b border-[#8b7d69]/35 pb-6 sm:mb-10 sm:flex-row sm:items-end sm:justify-between">
            <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[2.5px] text-[#667650]">
                    {eyebrow}
                </p>
                <h2 className="font-serif text-4xl font-normal leading-tight text-[#201a15] sm:text-5xl">
                    {title}
                </h2>
                {description && (
                    <p className="mt-2 max-w-xl text-sm leading-6 text-[#756557]">
                        {description}
                    </p>
                )}
            </div>
        </div>
    );
}

function OrderSummary({ items, subtotal, children }) {
    return (
        <aside className="h-fit border-t border-[#8b7d69]/35 pt-5 lg:border-t-0 lg:border-l lg:pl-7 lg:pt-0">
            <h3 className="font-serif text-2xl text-[#201a15]">Order summary</h3>
            <p className="mt-1 text-xs text-[#756557]">
                {items.length} products · {items.reduce((count, item) => count + item.quantity, 0)} items
            </p>
            <div className="mt-4 divide-y divide-[#8b7d69]/25 border-y border-[#8b7d69]/25">
                {items.map((item) => (
                    <div key={item.cartKey} className="py-3">
                        <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                                <p className="font-medium text-[#201a15]">
                                    {item.quantity} × {item.name}
                                </p>
                                <p className="mt-1 text-xs text-[#756557]">
                                    {item.category} · {item.sizeLabel}
                                </p>
                                {item.selectedAddons.map((addon) => (
                                    <p key={addon.id} className="mt-1 text-xs text-[#756557]">
                                        + {addon.name} ({money(Number(addon.price))} each)
                                    </p>
                                ))}
                            </div>
                            <span className="shrink-0 text-sm font-medium text-[#201a15]">
                                {money(item.price * item.quantity)}
                            </span>
                        </div>
                        <p className="mt-1 text-right text-[11px] text-[#756557]">
                            {money(item.price)} each
                        </p>
                    </div>
                ))}
            </div>
            <div className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-4 border-t border-[#8b7d69]/35 pt-3 font-semibold text-[#201a15]">
                    <span>Subtotal</span>
                    <span>{money(subtotal)}</span>
                </div>
                <p className="text-xs leading-5 text-[#756557]">
                    Any applicable fees will be confirmed with your order.
                </p>
            </div>
            {children}
        </aside>
    );
}

export default function MenuSection({ cart, onCartChange, view, onViewChange }) {
    const [category, setCategory] = useState("Featured");
    const [receipt, setReceipt] = useState(null);
    const [activeOrders, setActiveOrders] = useState([]);
    const [qrClock, setQrClock] = useState(Date.now());
    const [catalog, setCatalog] = useState([]);
    const [catalogLoading, setCatalogLoading] = useState(true);
    const [loadError, setLoadError] = useState("");
    const [submitting, setSubmitting] = useState(false);
    const [orderError, setOrderError] = useState("");
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [selectedSize, setSelectedSize] = useState("S");
    const [selectedAddonIds, setSelectedAddonIds] = useState([]);
    const [detailQuantity, setDetailQuantity] = useState(1);
    const [cartNotice, setCartNotice] = useState(null);
    const products = useMemo(() => catalog.flatMap((group) => group.products.map((item) => ({
        id: item.name, name: item.name, category: group.name, featured: item.is_featured,
        description: item.description || "", image: item.image_url || "", addons: group.addons || [],
        variants: item.variants,
        sizes: Object.fromEntries(item.variants.map((v) => [String(v.id), Number(v.price)])),
        sizeLabels: Object.fromEntries(item.variants.map((v) => [String(v.id), `${v.size.name}${v.temperature !== "none" ? ` · ${v.temperature}` : ""}`])),
    }))), [catalog]);
    const categories = useMemo(() => ["Featured", "All", ...catalog.map((item) => item.name)], [catalog]);

    useEffect(() => {
        const expirations = [...activeOrders, receipt]
            .filter((order) => order?.qr_expires_at)
            .map((order) => Date.parse(order.qr_expires_at))
            .filter((time) => time > qrClock);

        if (expirations.length === 0) return undefined;

        const timer = window.setTimeout(
            () => setQrClock(Date.now()),
            Math.max(0, Math.min(...expirations) - Date.now()),
        );

        return () => window.clearTimeout(timer);
    }, [activeOrders, receipt, qrClock]);

    async function loadCatalog() {
        setCatalogLoading(true);
        setLoadError("");

        try {
            const response = await api("/menu");
            setCatalog(response.data || []);
        } catch {
            setLoadError("The menu is taking longer to load. Check your connection and try again.");
        } finally {
            setCatalogLoading(false);
        }
    }

    useEffect(() => {
        let active = true;
        api("/menu").then((response) => {
            if (active) setCatalog(response.data || []);
        }).catch(() => {
            if (active) setLoadError("The menu is taking longer to load. Check your connection and try again.");
        }).finally(() => {
            if (active) setCatalogLoading(false);
        });
        let savedTokens = [];
        try { savedTokens = JSON.parse(localStorage.getItem("coffee-order-tokens") || "[]"); } catch { savedTokens = []; }
        let savedExpirations = {};
        try { savedExpirations = JSON.parse(localStorage.getItem("coffee-order-expirations") || "{}"); } catch { savedExpirations = {}; }
        const legacyToken = localStorage.getItem("coffee-order-token");
        if (legacyToken) savedTokens.push(legacyToken);
        savedTokens = [...new Set(savedTokens.filter((value) => typeof value === "string" && value.length === 64))];
        Promise.all(savedTokens.map(async (token) => {
            try {
                const { data } = await api(`/orders/${encodeURIComponent(token)}`, { cache: "no-store" });
                return ["completed", "cancelled", "expired"].includes(data.status) || isQrExpired(data) ? null : data;
            } catch (error) {
                return error.status === 404 || (savedExpirations[token] && Date.parse(savedExpirations[token]) <= Date.now())
                    ? null
                    : { qr_token: token, qr_expires_at: savedExpirations[token] || null, order_number: "Order details unavailable", status: "checking", total: 0, _retry: true };
            }
        })).then((orders) => {
            if (!active) return;
            const available = orders.filter(Boolean);
            saveActiveOrders(available);
            setActiveOrders(available);
        });
        return () => { active = false; };
    }, []);

    useEffect(() => {
        if (!activeOrders.length) return undefined;
        let refreshing = false;
        const timer = window.setInterval(async () => {
            if (refreshing || document.visibilityState === "hidden") return;
            refreshing = true;
            try {
                const updated = await Promise.all(activeOrders.map(async (order) => {
                    try {
                        const { data } = await api(`/orders/${encodeURIComponent(order.qr_token)}`, { cache: "no-store" });
                        return ["completed", "cancelled", "expired"].includes(data.status) || isQrExpired(data) ? null : data;
                    } catch (error) {
                        return error.status === 404 ? null : order;
                    }
                }));
                const remaining = updated.filter(Boolean);
                setActiveOrders(remaining);
                saveActiveOrders(remaining);
                const latestReceipt = receipt && remaining.find((order) => order.qr_token === receipt.qr_token);
                if (receipt && !latestReceipt) {
                    setReceipt(null);
                    onViewChange("menu");
                } else if (latestReceipt && latestReceipt.status !== receipt.status) {
                    setReceipt(latestReceipt);
                }
            } finally {
                refreshing = false;
            }
        }, 10000);
        return () => window.clearInterval(timer);
    }, [activeOrders, receipt, onViewChange]);

    const cartItems = Object.entries(cart).flatMap(([cartKey, quantity]) => {
        const [variantKey, addonKeys = ""] = cartKey.split(":");
        const product = products.find((item) => item.sizes[variantKey] !== undefined);
        if (!product) return [];
        const addons = product.addons.filter((addon) => addonKeys.split(",").includes(String(addon.id)));
        return [{
            ...product,
            cartKey,
            variantId: Number(variantKey),
            size: variantKey,
            sizeLabel: product.sizeLabels[variantKey],
            selectedAddons: addons,
            price: product.sizes[variantKey] + addons.reduce((sum, addon) => sum + Number(addon.price), 0),
            quantity,
        }];
    });
    const visibleActiveOrders = activeOrders.filter((order) => !isQrExpired(order, qrClock));
    const subtotal = cartItems.reduce(
        (total, product) => total + product.price * product.quantity,
        0,
    );
    const featuredProducts = products.filter((product) => product.featured);
    const visibleProducts = products.filter(
        (product) =>
            category === "Featured"
                ? (featuredProducts.length ? product.featured : true)
                : category === "All" || product.category === category,
    );
    const detailPrice = selectedProduct?.sizes[selectedSize] ?? 0;
    const detailUnitPrice = detailPrice + (selectedProduct?.addons || []).filter((addon) => selectedAddonIds.includes(addon.id)).reduce((sum, addon) => sum + Number(addon.price), 0);
    const detailTotal = detailUnitPrice * detailQuantity;
    const modalTitle = {
        basket: "Your Basket",
        checkout: "Checkout",
        complete: "Order received",
    }[view];

    useEffect(() => {
        if (view === "menu" && !selectedProduct) return undefined;

        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";

        function handleEscape(event) {
            if (event.key !== "Escape") return;
            if (selectedProduct && view === "menu") {
                setSelectedProduct(null);
            } else {
                onViewChange(view === "complete" ? "basket" : "menu");
            }
        }

        window.addEventListener("keydown", handleEscape);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", handleEscape);
        };
    }, [view, selectedProduct, onViewChange]);

    useEffect(() => {
        if (view !== "menu") setSelectedProduct(null);
    }, [view]);

    useEffect(() => {
        if (!cartNotice) return undefined;

        const timeout = window.setTimeout(() => setCartNotice(null), 1400);
        return () => window.clearTimeout(timeout);
    }, [cartNotice]);

    function openProduct(product) {
        setSelectedProduct(product);
        setSelectedSize(Object.keys(product.sizes)[0] || "");
        setSelectedAddonIds([]);
        setDetailQuantity(1);
    }

    function browseMenu() {
        onViewChange("menu");
        window.requestAnimationFrame(() => {
            document.getElementById("menu")?.scrollIntoView({
                behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth",
                block: "start",
            });
        });
    }

    function addProduct(product, size, quantity) {
        const cartKey = `${size}:${[...selectedAddonIds].sort((a,b) => a-b).join(",")}`;
        onCartChange((current) => ({
            ...current,
            [cartKey]: (current[cartKey] ?? 0) + quantity,
        }));
        setCartNotice({ id: Date.now(), name: product.name, quantity });
        setSelectedProduct(null);
    }

    function updateQuantity(cartKey, quantity) {
        onCartChange((current) => {
            const updated = { ...current };
            if (quantity < 1) {
                delete updated[cartKey];
            } else {
                updated[cartKey] = quantity;
            }
            return updated;
        });
    }

    async function placeOrder(event) {
        event.preventDefault();
        setSubmitting(true); setOrderError("");
        const form = new FormData(event.currentTarget);
        try {
            const response = await api("/orders", { method: "POST", body: JSON.stringify({
                customer_name: form.get("name"), customer_phone: form.get("phone") || null,
                order_type: form.get("orderType"), notes: form.get("notes") || null,
                items: cartItems.map((item) => ({ variant_id: item.variantId, quantity: item.quantity, addons: item.selectedAddons.map((addon) => ({ addon_id: addon.id, quantity: item.quantity })) })),
            }) });
            const existing = activeOrders.filter((order) => order.qr_token !== response.data.qr_token);
            const nextOrders = [...existing, response.data];
            saveActiveOrders(nextOrders);
            setActiveOrders(nextOrders);
            setReceipt(response.data); onCartChange({}); onViewChange("complete");
        } catch (error) { setOrderError(error.message); }
        finally { setSubmitting(false); }
    }

    return (
        <section id="menu" className="scroll-mt-16 bg-gradient-to-b from-[#f5eddf]/80 via-transparent to-[#e7dcc8]/45 px-5 py-16 sm:px-8 sm:py-20 lg:px-[7%]">
            <div className="mx-auto max-w-[1240px]">
                <SectionHeading
                    eyebrow="Made with care, served with love"
                    title="Our Menu"
                    description="Coffee, café favorites, and something sweet."
                />
                {loadError && (
                    <div role="alert" className="mb-5 flex flex-wrap items-center justify-between gap-3 border border-red-300 bg-white/80 p-4 text-sm text-red-800">
                        <p>{loadError}</p>
                        <button type="button" onClick={loadCatalog} disabled={catalogLoading} className="min-h-10 border border-red-800 px-4 py-2 font-semibold transition hover:bg-red-50 disabled:opacity-60">
                            {catalogLoading ? "Trying again…" : "Retry menu"}
                        </button>
                    </div>
                )}
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex max-w-full flex-wrap gap-2 rounded-2xl border border-[#b9aa94]/45 bg-[#fbf6ec]/75 p-2 shadow-sm" role="tablist" aria-label="Menu categories">
                        {categories.map((item) => (
                            <button
                                key={item}
                                type="button"
                                role="tab"
                                aria-selected={category === item}
                                onClick={() => setCategory(item)}
                                className={`min-h-10 rounded-xl px-4 py-2 text-sm transition duration-200 ${category === item ? "bg-[#35442d] font-semibold text-white shadow-md" : "text-[#756557] hover:bg-[#e9decc] hover:text-[#35442d]"}`}
                            >
                                {item}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={() => onViewChange("basket")}
                        className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-[#35442d]/70 bg-[#fbf6ec] px-5 py-2 text-sm font-semibold text-[#35442d] shadow-sm transition duration-200 hover:-translate-y-0.5 hover:bg-[#35442d] hover:text-white hover:shadow-md"
                    >
                        View basket <span>({cartItems.reduce((count, item) => count + item.quantity, 0)})</span>
                    </button>
                </div>
                {category === "Featured" && (
                    <div className="mb-7 flex flex-col justify-between gap-3 rounded-2xl border border-[#536044]/20 bg-gradient-to-r from-[#e7dcc8] to-[#f5eddf] px-5 py-5 shadow-sm sm:flex-row sm:items-end sm:px-7">
                        <div>
                            <p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#667650]">
                                A good place to start
                            </p>
                            <h3 className="mt-1 font-serif text-2xl text-[#201a15] sm:text-3xl">
                                Café favorites, picked for you
                            </h3>
                        </div>
                        <p className="text-xs uppercase tracking-[1px] text-[#756557]">
                            {visibleProducts.length} featured picks
                        </p>
                    </div>
                )}
                {catalogLoading && products.length === 0 ? (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4" aria-label="Loading menu" aria-busy="true">
                        {Array.from({ length: 6 }, (_, index) => (
                            <div key={index} className="overflow-hidden border border-[#b9aa94] bg-[#fbf6ec]/95" aria-hidden="true">
                                <div className="aspect-[3/2] animate-shimmer bg-[#e9decc]" />
                                <div className="space-y-3 px-4 py-4">
                                    <div className="h-5 w-2/3 animate-shimmer bg-[#e9decc]" />
                                    <div className="h-4 w-1/3 animate-shimmer bg-[#e9decc]" />
                                </div>
                            </div>
                        ))}
                    </div>
                ) : <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                    {visibleProducts.map((product) => (
                        <button
                            key={product.id}
                            type="button"
                            onClick={() => openProduct(product)}
                            aria-label={`${product.name}, from ${money(Math.min(...Object.values(product.sizes)))}`}
                            className="group overflow-hidden rounded-2xl border border-[#b9aa94]/75 bg-[#fbf6ec]/95 text-left shadow-sm transition duration-300 hover:-translate-y-1 hover:border-[#667650] hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2 motion-reduce:transform-none"
                        >
                            <ProductImage product={product} />
                            <span className="flex min-h-[72px] items-center justify-between gap-3 border-t border-[#b9aa94]/35 px-3 py-3 sm:px-4">
                                <span className="font-serif text-base text-[#201a15] group-hover:text-[#35442d] sm:text-lg">
                                    {product.name}
                                </span>
                                <span className="shrink-0 text-sm font-semibold text-[#35442d]">
                                    From {money(Math.min(...Object.values(product.sizes)))}
                                </span>
                            </span>
                        </button>
                    ))}
                </div>}
                {category === "Featured" && (
                    <div className="mt-8 flex justify-center">
                        <button
                            type="button"
                            onClick={() => setCategory("All")}
                            className="inline-flex min-h-11 items-center gap-3 border border-[#35442d] bg-[#35442d] px-6 py-3 text-xs font-semibold uppercase tracking-[1.5px] text-white transition-colors hover:bg-[#526344]"
                        >
                            View full menu <span aria-hidden="true">→</span>
                        </button>
                    </div>
                )}
            </div>

            {cartNotice && (
                <div
                    key={cartNotice.id}
                    role="status"
                    aria-live="polite"
                    className="fixed bottom-5 left-1/2 z-[110] flex -translate-x-1/2 items-center gap-3 border border-[#d8cba9] bg-[#fbf6ec] px-5 py-3 text-sm text-[#201a15] shadow-xl animate-cart-arrive"
                >
                    <svg className="h-5 w-5 shrink-0 text-[#536044] animate-bounce" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
                        <path d="M5 8h14l1 12H4L5 8Z" strokeLinejoin="round" />
                        <path d="M9 9V6a3 3 0 0 1 6 0v3" strokeLinecap="round" />
                    </svg>
                    <span>
                        {cartNotice.quantity} × {cartNotice.name} added to basket
                    </span>
                </div>
            )}

            {selectedProduct && view === "menu" && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-[#17120f]/55 p-3 backdrop-blur-sm animate-fade-in sm:p-6"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) setSelectedProduct(null);
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="product-dialog-title"
                        className="grid max-h-[92vh] w-full max-w-4xl overflow-y-auto border border-[#b9aa94] bg-[#fbf6ec] shadow-2xl md:grid-cols-2"
                    >
                        <ProductImage product={selectedProduct} className="h-full min-h-[220px] aspect-auto md:min-h-[480px]" />
                        <div className="flex flex-col p-5 sm:p-8">
                            <div className="flex items-start justify-between gap-4">
                                <div>
                                    <p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#667650]">
                                        {selectedProduct.category}
                                    </p>
                                    <h2 id="product-dialog-title" className="mt-2 font-serif text-3xl text-[#201a15]">
                                        {selectedProduct.name}
                                    </h2>
                                </div>
                                <button
                                    type="button"
                                    onClick={() => setSelectedProduct(null)}
                                    className="grid h-9 w-9 shrink-0 place-items-center text-2xl text-[#756557] hover:bg-[#e9decc] hover:text-[#201a15]"
                                    aria-label="Close product details"
                                    autoFocus
                                >
                                    ×
                                </button>
                            </div>
                            <p className="mt-4 text-sm leading-6 text-[#756557]">
                                {selectedProduct.description}
                            </p>

                            <div className="mt-6">
                                <p className="mb-2 text-xs font-semibold uppercase tracking-[1.5px] text-[#3f3028]">
                                    Choose a size
                                </p>
                                <div className="grid grid-cols-3 gap-2" role="group" aria-label="Select product size">
                                    {Object.entries(selectedProduct.sizes).map(([size, price]) => (
                                        <button
                                            key={size}
                                            type="button"
                                            aria-pressed={selectedSize === size}
                                            onClick={() => setSelectedSize(size)}
                                            className={`flex min-h-[66px] flex-col items-center justify-center border px-2 py-2 transition-colors ${selectedSize === size ? "border-[#35442d] bg-[#35442d] text-white" : "border-[#b9aa94] text-[#3f3028] hover:border-[#667650]"}`}
                                        >
                                            <span className="font-semibold">{selectedProduct.sizeLabels[size]}</span>
                                            <span className="mt-1 text-xs">{money(price)}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>

                            {selectedProduct.addons.length > 0 && <div className="mt-6"><p className="mb-2 text-xs font-semibold uppercase tracking-[1.5px] text-[#3f3028]">Optional add-ons</p>{selectedProduct.addons.map((addon) => <label key={addon.id} className="flex items-center justify-between gap-3 border-t border-[#b9aa94]/60 py-2 text-sm"><span>{addon.name} <span className="text-[#756557]">+ {money(Number(addon.price))} each</span></span><input type="checkbox" checked={selectedAddonIds.includes(addon.id)} onChange={(event) => setSelectedAddonIds((ids) => event.target.checked ? [...ids, addon.id] : ids.filter((id) => id !== addon.id))} /></label>)}</div>}
                            <div className="mt-6 flex items-center justify-between gap-4">
                                <div>
                                    <p className="text-xs uppercase tracking-[1px] text-[#756557]">Quantity</p>
                                    <div className="mt-2 inline-flex items-center border border-[#b9aa94]">
                                        <button type="button" onClick={() => setDetailQuantity((quantity) => Math.max(1, quantity - 1))} className="grid h-9 w-9 place-items-center text-lg hover:bg-[#e9decc]" aria-label="Decrease quantity">−</button>
                                        <span className="min-w-9 text-center text-sm" aria-live="polite">{detailQuantity}</span>
                                        <button type="button" onClick={() => setDetailQuantity((quantity) => quantity + 1)} className="grid h-9 w-9 place-items-center text-lg hover:bg-[#e9decc]" aria-label="Increase quantity">+</button>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <p className="text-xs uppercase tracking-[1px] text-[#756557]">Total</p>
                                    <p className="mt-1 text-xl font-semibold text-[#201a15]" aria-live="polite">
                                        {money(detailTotal)}
                                    </p>
                                </div>
                            </div>
                            <button
                                type="button"
                                onClick={() => addProduct(selectedProduct, selectedSize, detailQuantity)}
                                className="mt-6 w-full bg-[#35442d] px-5 py-3 text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-[#526344] focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2"
                            >
                                Add to cart · {money(detailTotal)}
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {view !== "menu" && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-[#17120f]/55 p-3 sm:p-6"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) onViewChange(view === "complete" ? "basket" : "menu");
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="order-modal-title"
                        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden border border-[#b9aa94] bg-[#fbf6ec] shadow-2xl animate-dialog-in"
                    >
                        <div className="flex shrink-0 items-center justify-between border-b border-[#b9aa94]/70 px-5 py-4 sm:px-8">
                            <h2 id="order-modal-title" className="font-serif text-2xl text-[#201a15] sm:text-3xl">
                                {modalTitle}
                            </h2>
                            <button
                                type="button"
                                onClick={() => onViewChange(view === "complete" ? "basket" : "menu")}
                                className="grid h-9 w-9 place-items-center text-2xl text-[#756557] transition-colors hover:bg-[#e9decc] hover:text-[#201a15]"
                                aria-label="Close order dialog"
                                autoFocus
                            >
                                ×
                            </button>
                        </div>
                        <div className="overflow-y-auto p-5 sm:p-8">
                            {view === "basket" && (
                                cartItems.length === 0 && visibleActiveOrders.length === 0 ? (
                                    <div className="py-8 text-center">
                                        <p className="font-serif text-2xl text-[#201a15]">Your basket is empty</p>
                                        <button
                                            type="button"
                                            onClick={browseMenu}
                                            className="mt-5 border border-[#35442d] px-5 py-2.5 text-sm font-medium text-[#35442d] transition-colors hover:bg-[#35442d] hover:text-white"
                                        >
                                            Browse the menu
                                        </button>
                                    </div>
                                ) : (
                                    <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
                                        <div>
                                            {visibleActiveOrders.length > 0 && (
                                                <section className="mb-6 border border-[#b9aa94] bg-white/70 p-4 animate-fade-in">
                                                    <h3 className="font-serif text-xl">Your active orders</h3>
                                                    <div className="mt-3 space-y-4">
                                                        {visibleActiveOrders.map((activeOrder) => (
                                                            <article key={activeOrder.qr_token} className="flex flex-col gap-4 border-t border-[#b9aa94]/60 pt-4 sm:flex-row sm:items-center">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => { setReceipt(activeOrder); onViewChange("complete"); }}
                                                                    className="group shrink-0 border bg-white p-2 transition duration-200 hover:-translate-y-0.5 hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#71815a]"
                                                                    aria-label={`Open large QR code for order ${activeOrder.order_number}`}
                                                                >
                                                                    <QRCodeSVG value={activeOrder.qr_token} size={128} level="M" />
                                                                    <span className="mt-2 block text-sm font-bold tracking-[0.2em] text-[#201a15]">{activeOrder.pickup_code}</span>
                                                                    <span className="block pt-1 text-xs text-[#35442d] underline">View large code</span>
                                                                </button>
                                                                <div className="min-w-0 flex-1">
                                                                    <p className="text-xs uppercase tracking-wide text-[#667650]">{activeOrder.order_number}</p>
                                                                    <span className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${orderStatusClass(activeOrder.status)}`}>
                                                                        {activeOrder.status.replaceAll("_", " ")}
                                                                    </span>
                                                                    {activeOrder.customer_name && <p className="mt-1 text-sm text-[#756557]">{activeOrder.customer_name}</p>}
                                                                    <p className="text-sm text-[#756557]">Total {money(Number(activeOrder.total))}</p>
                                                                    {activeOrder.qr_expires_at && <p className="mt-1 text-xs text-[#756557]">QR expires {new Date(activeOrder.qr_expires_at).toLocaleString()}</p>}
                                                                    <button type="button" onClick={() => { setReceipt(activeOrder); onViewChange("complete"); }} className="mt-2 text-sm font-semibold text-[#35442d] underline underline-offset-4">View full ticket</button>
                                                                </div>
                                                            </article>
                                                        ))}
                                                    </div>
                                                </section>
                                            )}
                                            {cartItems.map((product) => (
                                                <article key={product.cartKey} className="flex gap-4 border-b border-[#8b7d69]/35 py-5 first:pt-0">
                                                    <ProductImage product={product} className="h-24 w-24 shrink-0 aspect-square" />
                                                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-3 sm:flex-row sm:items-center">
                                                        <div>
                                                            <p className="text-[10px] uppercase tracking-[1.5px] text-[#667650]">{product.category}</p>
                                                            <h3 className="mt-1 font-serif text-xl">{product.name}</h3>
                                    <p className="mt-1 text-xs uppercase tracking-[1px] text-[#667650]">{product.sizeLabel}</p>
                                                            <p className="mt-1 text-sm text-[#756557]">{money(product.price)} each</p>
                                                            {product.selectedAddons.map((addon) => <p key={addon.id} className="mt-1 text-xs text-[#756557]">+ {addon.name} · {money(Number(addon.price))} each</p>)}
                                                        </div>
                                                        <div className="flex items-center gap-4">
                                                            <div className="inline-flex items-center border border-[#b9aa94]">
                                                                <button type="button" onClick={() => updateQuantity(product.cartKey, product.quantity - 1)} className="grid h-9 w-9 place-items-center text-lg hover:bg-[#e9decc]" aria-label={`Decrease ${product.name} ${product.sizeLabel} quantity`}>−</button>
                                                                <span className="min-w-8 text-center text-sm" aria-live="polite">{product.quantity}</span>
                                                                <button type="button" onClick={() => updateQuantity(product.cartKey, product.quantity + 1)} className="grid h-9 w-9 place-items-center text-lg hover:bg-[#e9decc]" aria-label={`Increase ${product.name} ${product.sizeLabel} quantity`}>+</button>
                                                            </div>
                                                            <button type="button" onClick={() => updateQuantity(product.cartKey, 0)} className="text-xs text-[#756557] underline underline-offset-4 hover:text-[#35442d]">Remove</button>
                                                        </div>
                                                    </div>
                                                </article>
                                            ))}
                                        </div>
                                        <OrderSummary items={cartItems} subtotal={subtotal}>
                                            {cartItems.length > 0 && <button type="button" onClick={() => onViewChange("checkout")} className="mt-6 w-full bg-[#35442d] px-5 py-3 text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-[#526344]">
                                                Proceed to checkout
                                            </button>}
                                        </OrderSummary>
                                    </div>
                                )
                            )}

                            {view === "checkout" && (
                                <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
                                    <form onSubmit={placeOrder} className="space-y-5">
                                        <h3 className="font-serif text-2xl">Contact and pickup details</h3>
                                        <label className="block text-sm font-medium text-[#3f3028]">
                                            Full name
                                            <input required name="name" autoComplete="name" className="mt-2 block w-full border border-[#b9aa94] bg-white px-3 py-2.5 font-normal outline-none focus:border-[#667650] focus:ring-1 focus:ring-[#667650]" />
                                        </label>
                                        <label className="block text-sm font-medium text-[#3f3028]">
                                            Phone number
                                            <input name="phone" type="tel" autoComplete="tel" className="mt-2 block w-full border border-[#b9aa94] bg-white px-3 py-2.5 font-normal outline-none focus:border-[#667650] focus:ring-1 focus:ring-[#667650]" />
                                        </label>
                                        <label className="block text-sm font-medium text-[#3f3028]">
                                            Order type
                                            <select name="orderType" className="mt-2 block w-full border border-[#b9aa94] bg-white px-3 py-2.5 font-normal outline-none focus:border-[#667650] focus:ring-1 focus:ring-[#667650]">
                                                <option value="takeout">Takeout</option>
                                                <option value="dine_in">Dine in</option>
                                            </select>
                                        </label>
                                        <label className="block text-sm font-medium text-[#3f3028]">
                                            Notes (optional)
                                            <textarea name="notes" maxLength={255} className="mt-2 block w-full border border-[#b9aa94] bg-white px-3 py-2.5 font-normal outline-none focus:border-[#667650] focus:ring-1 focus:ring-[#667650]" />
                                        </label>
                                        <button disabled={submitting} type="submit" className="bg-[#35442d] px-6 py-3 text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-[#526344] disabled:opacity-60">
                                            {submitting ? <span className="inline-flex items-center gap-2"><span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-white border-r-transparent" />Placing order…</span> : "Place order"}
                                        </button>
                                    </form>
                                    <OrderSummary items={cartItems} subtotal={subtotal}>
                                        <button type="button" onClick={() => onViewChange("basket")} className="mt-5 text-sm text-[#35442d] underline underline-offset-4">
                                            Back to basket
                                        </button>
                                    </OrderSummary>
                                </div>
                            )}

                            {view === "complete" && (
                                <div className="mx-auto max-w-4xl py-5">
                                    <div className="text-center">
                                        <p className="text-[10px] font-semibold uppercase tracking-[2.5px] text-[#667650]">Order ticket</p>
                                        <h2 className="mt-2 font-serif text-3xl text-[#201a15]">{receipt?.order_number || "Your order"}</h2>
                                        {receipt?.status && (
                                            <span className={`mt-2 inline-flex rounded-full px-3 py-1 text-xs font-semibold capitalize ${orderStatusClass(receipt.status)}`}>
                                                {receipt.status.replaceAll("_", " ")}
                                            </span>
                                        )}
                                        {receipt?.created_at && <p className="mt-1 text-xs text-[#756557]">Placed {new Date(receipt.created_at).toLocaleString()}</p>}
                                    </div>
                                    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[300px_1fr]">
                                        <div className="text-center">
                                            {receipt?.qr_token && !isQrExpired(receipt, qrClock) && !["cancelled", "expired", "completed"].includes(receipt.status) ? (
                                                <div className="inline-block rounded-2xl border border-[#b9aa94] bg-white p-5 shadow-lg animate-dialog-in">
                                                    <QRCodeSVG value={receipt.qr_token} size={260} level="M" />
                                                    <p className="mt-3 border-t border-[#b9aa94]/50 pt-3 text-xs uppercase tracking-[1.5px] text-[#756557]">Pickup code</p>
                                                    <p className="mt-1 text-2xl font-bold tracking-[0.25em] text-[#201a15]">{receipt.pickup_code}</p>
                                                </div>
                                            ) : <p role="status" className="rounded-xl border border-[#b9aa94] bg-white/70 p-5 text-sm text-[#756557]">This order QR code is no longer available.</p>}
                                            {receipt?.qr_expires_at && !isQrExpired(receipt, qrClock) && <p className="mt-3 text-xs text-[#756557]">QR expires {new Date(receipt.qr_expires_at).toLocaleString()}</p>}
                                        </div>
                                        <div className="space-y-4 text-left">
                                            <section className="rounded-xl border border-[#b9aa94]/70 bg-white/70 p-4">
                                                <h3 className="font-serif text-xl">Customer and pickup</h3>
                                                <p className="mt-2 font-semibold">{receipt?.customer_name || "Customer details unavailable"}</p>
                                                {receipt?.customer_phone && <p className="mt-1 text-sm text-[#756557]">{receipt.customer_phone}</p>}
                                                <p className="mt-1 text-sm capitalize text-[#756557]">{receipt?.order_type?.replaceAll("_", " ")}</p>
                                                <p className="mt-2 text-sm text-[#756557]">Order notes: {receipt?.notes || "None"}</p>
                                            </section>
                                            <section className="rounded-xl border border-[#b9aa94]/70 bg-white/70 p-4">
                                                <h3 className="font-serif text-xl">Items</h3>
                                                {receipt?.items?.length ? <ul className="mt-2 divide-y divide-[#b9aa94]/40">{receipt.items.map((item, index) => <li key={index} className="py-3 first:pt-1"><div className="flex justify-between gap-3 text-sm"><span className="font-medium">{item.quantity} x {item.product_name} {item.size_label} {item.temperature !== "none" && "/ " + item.temperature}</span><strong>{money(Number(item.line_total))}</strong></div><p className="mt-1 text-xs text-[#756557]">{money(Number(item.unit_price))} each{item.notes ? " / Note: " + item.notes : ""}</p>{item.addons?.map((addon, addonIndex) => <p key={addonIndex} className="mt-1 pl-3 text-xs text-[#756557]">+ {addon.quantity} x {addon.addon_name} ({money(Number(addon.price))} each)</p>)}</li>)}</ul> : <p className="mt-2 text-sm text-[#756557]">Item details are unavailable right now.</p>}
                                                <div className="mt-2 space-y-1 border-t border-[#b9aa94]/60 pt-3 text-sm"><p className="flex justify-between"><span>Subtotal</span><span>{money(Number(receipt?.subtotal || 0))}</span></p><p className="flex justify-between"><span>Discount</span><span>{money(Number(receipt?.discount_amount || 0))}</span></p><p className="flex justify-between border-t border-[#b9aa94]/60 pt-2 text-base font-bold"><span>Total</span><span>{money(Number(receipt?.total || 0))}</span></p></div>
                                            </section>
                                        </div>
                                    </div>
                                    <div className="mt-6 text-center"><button type="button" onClick={() => onViewChange("menu")} className="bg-[#35442d] px-5 py-3 text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-[#526344]">Return to menu</button></div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
            {orderError && (
                <div className="fixed inset-0 z-[130] grid place-items-center bg-black/25 p-4 backdrop-blur-[1px] animate-fade-in">
                    <div role="alert" aria-live="assertive" className="flex w-full max-w-md items-start gap-4 rounded-xl border border-red-300 bg-red-50 p-5 text-red-950 shadow-2xl">
                        <p className="flex-1 text-sm font-medium">{orderError}</p>
                        <button type="button" onClick={() => setOrderError("")} aria-label="Dismiss error message" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xl leading-none hover:bg-red-900/5">
                            ×
                        </button>
                    </div>
                </div>
            )}
        </section>
    );
}
