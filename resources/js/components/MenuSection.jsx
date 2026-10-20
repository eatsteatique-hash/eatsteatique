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

function ProductImage({ product, className = "" }) {
    const [failed, setFailed] = useState(false);
    useEffect(() => setFailed(false), [product.image]);
    return (
        <div className={`relative aspect-[4/3] overflow-hidden bg-[#e9decc] ${className}`}>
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
            <div className="mt-5 space-y-3 text-sm">
                <div className="flex justify-between gap-4 text-[#756557]">
                    <span>Items ({items.reduce((count, item) => count + item.quantity, 0)})</span>
                    <span>{money(subtotal)}</span>
                </div>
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
    const [catalog, setCatalog] = useState([]);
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
        let active = true;
        api("/menu").then((response) => { if (active) setCatalog(response.data || []); })
            .catch(() => { if (active) setLoadError("The menu is temporarily unavailable. Please try again shortly."); });
        let savedTokens = [];
        try { savedTokens = JSON.parse(localStorage.getItem("coffee-order-tokens") || "[]"); } catch { savedTokens = []; }
        const legacyToken = localStorage.getItem("coffee-order-token");
        if (legacyToken) savedTokens.push(legacyToken);
        savedTokens = [...new Set(savedTokens.filter((value) => typeof value === "string" && value.length === 64))];
        const persistTokens = (orders) => {
            const tokens = orders.map((order) => order.qr_token);
            localStorage.setItem("coffee-order-tokens", JSON.stringify(tokens));
            localStorage.removeItem("coffee-order-token");
        };
        Promise.all(savedTokens.map(async (token) => {
            try {
                const { data } = await api(`/orders/${encodeURIComponent(token)}`);
                return ["completed", "cancelled", "expired"].includes(data.status) ? null : data;
            } catch (error) {
                return error.status === 404 ? null : { qr_token: token, order_number: "Order details unavailable", status: "checking", total: 0, _retry: true };
            }
        })).then((orders) => {
            if (!active) return;
            const available = orders.filter(Boolean);
            persistTokens(available);
            setActiveOrders(available);
        });
        return () => { active = false; };
    }, []);

    useEffect(() => {
        if (!activeOrders.length) return undefined;
        const timer = window.setInterval(async () => {
            if (document.visibilityState === "hidden") return;
            const updated = await Promise.all(activeOrders.map(async (order) => {
                try {
                    const { data } = await api(`/orders/${encodeURIComponent(order.qr_token)}`);
                    return ["completed", "cancelled", "expired"].includes(data.status) ? null : data;
                } catch (error) {
                    return error.status === 404 ? null : order;
                }
            }));
            const remaining = updated.filter(Boolean);
            setActiveOrders(remaining);
            localStorage.setItem("coffee-order-tokens", JSON.stringify(remaining.map((order) => order.qr_token)));
            if (receipt && !remaining.some((order) => order.qr_token === receipt.qr_token)) { setReceipt(null); onViewChange("menu"); }
        }, 7000);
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
                onViewChange("menu");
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
            localStorage.setItem("coffee-order-tokens", JSON.stringify(nextOrders.map((order) => order.qr_token)));
            setActiveOrders(nextOrders);
            setReceipt(response.data); onCartChange({}); onViewChange("complete");
        } catch (error) { setOrderError(error.message); }
        finally { setSubmitting(false); }
    }

    return (
        <section id="menu" className="scroll-mt-16 bg-transparent px-5 py-16 sm:px-8 sm:py-20 lg:px-[7%]">
            <div className="mx-auto max-w-[1240px]">
                <SectionHeading
                    eyebrow="Made with care, served with love"
                    title="Our Menu"
                    description="Coffee, café favorites, and something sweet."
                />
                {loadError && <p role="alert" className="mb-5 border border-red-300 bg-white/80 p-4 text-sm text-red-800">{loadError}</p>}
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div className="inline-flex border-b border-[#8b7d69]/35" role="tablist" aria-label="Menu categories">
                        {categories.map((item) => (
                            <button
                                key={item}
                                type="button"
                                role="tab"
                                aria-selected={category === item}
                                onClick={() => setCategory(item)}
                                className={`border-b-2 px-4 py-2 text-sm transition-colors ${category === item ? "border-[#667650] font-semibold text-[#35442d]" : "border-transparent text-[#756557] hover:text-[#35442d]"}`}
                            >
                                {item}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={() => onViewChange("basket")}
                        className="inline-flex items-center gap-2 border border-[#35442d] px-4 py-2 text-sm font-medium text-[#35442d] transition-colors hover:bg-[#35442d] hover:text-white"
                    >
                        View basket <span>({cartItems.reduce((count, item) => count + item.quantity, 0)})</span>
                    </button>
                </div>
                {category === "Featured" && (
                    <div className="mb-7 flex flex-col justify-between gap-3 border-y border-[#536044]/35 bg-[#f5eddf]/80 px-5 py-5 sm:flex-row sm:items-end sm:px-7">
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
                <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                    {visibleProducts.map((product) => (
                        <button
                            key={product.id}
                            type="button"
                            onClick={() => openProduct(product)}
                            aria-label={`${product.name}, from ${money(Math.min(...Object.values(product.sizes)))}`}
                            className="group overflow-hidden border border-[#b9aa94] bg-[#fbf6ec]/95 text-left transition duration-200 hover:-translate-y-1 hover:border-[#667650] hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2"
                        >
                            <ProductImage product={product} />
                            <span className="flex min-h-[76px] items-center justify-between gap-3 px-4 py-4 sm:px-5">
                                <span className="font-serif text-lg text-[#201a15] group-hover:text-[#35442d] sm:text-xl">
                                    {product.name}
                                </span>
                                <span className="shrink-0 text-sm font-semibold text-[#35442d]">
                                    From {money(Math.min(...Object.values(product.sizes)))}
                                </span>
                            </span>
                        </button>
                    ))}
                </div>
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
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-[#17120f]/55 p-3 sm:p-6"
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
                        if (event.target === event.currentTarget) onViewChange("menu");
                    }}
                >
                    <div
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="order-modal-title"
                        className="flex max-h-[90vh] w-full max-w-5xl flex-col overflow-hidden border border-[#b9aa94] bg-[#fbf6ec] shadow-2xl"
                    >
                        <div className="flex shrink-0 items-center justify-between border-b border-[#b9aa94]/70 px-5 py-4 sm:px-8">
                            <h2 id="order-modal-title" className="font-serif text-2xl text-[#201a15] sm:text-3xl">
                                {modalTitle}
                            </h2>
                            <button
                                type="button"
                                onClick={() => onViewChange("menu")}
                                className="grid h-9 w-9 place-items-center text-2xl text-[#756557] transition-colors hover:bg-[#e9decc] hover:text-[#201a15]"
                                aria-label="Close order dialog"
                                autoFocus
                            >
                                ×
                            </button>
                        </div>
                        <div className="overflow-y-auto p-5 sm:p-8">
                            {view === "basket" && (
                                cartItems.length === 0 && activeOrders.length === 0 ? (
                                    <div className="py-8 text-center">
                                        <p className="font-serif text-2xl text-[#201a15]">Your basket is empty</p>
                                        <button
                                            type="button"
                                            onClick={() => onViewChange("menu")}
                                            className="mt-5 border border-[#35442d] px-5 py-2.5 text-sm font-medium text-[#35442d] transition-colors hover:bg-[#35442d] hover:text-white"
                                        >
                                            Browse the menu
                                        </button>
                                    </div>
                                ) : (
                                    <div className="grid gap-8 lg:grid-cols-[1fr_300px]">
                                        <div>
                                            {activeOrders.length > 0 && <section className="mb-6 border border-[#b9aa94] bg-white/70 p-4"><h3 className="font-serif text-xl">Your active orders</h3><div className="mt-3 space-y-4">{activeOrders.map((activeOrder) => <article key={activeOrder.qr_token} className="flex flex-col gap-4 border-t border-[#b9aa94]/60 pt-4 sm:flex-row sm:items-center"><div className="shrink-0 border bg-white p-2"><QRCodeSVG value={activeOrder.qr_token} size={128} level="M" /></div><div className="min-w-0 flex-1"><p className="text-xs uppercase tracking-wide text-[#667650]">{activeOrder.order_number}</p><p className="mt-1 font-serif text-lg">{activeOrder.status.replaceAll("_", " ")}</p><p className="text-sm text-[#756557]">Total {money(Number(activeOrder.total))}</p>{activeOrder.qr_expires_at && <p className="mt-1 text-xs text-[#756557]">QR expires {new Date(activeOrder.qr_expires_at).toLocaleString()}</p>}</div></article>)}</div></section>}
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
                                        {orderError && <p role="alert" className="text-sm text-red-800">{orderError}</p>}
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
                                <div className="mx-auto max-w-xl py-8 text-center">
                                    <p className="text-[10px] font-semibold uppercase tracking-[2.5px] text-[#667650]">Order received</p>
                                    <h2 className="mt-3 font-serif text-3xl text-[#201a15]">Thank you for your order.</h2>
                                    {receipt?.qr_token && <div className="mx-auto mt-6 inline-block border border-[#b9aa94] bg-white p-4"><QRCodeSVG value={receipt.qr_token} size={220} level="M" /></div>}
                                    <p className="mt-4 text-sm leading-6 text-[#756557]">
                                        Order {receipt?.order_number} · {money(Number(receipt?.total ?? 0))}
                                    </p>
                                    <p className="mt-2 text-sm text-[#756557]">Status: {receipt?.status}</p>
                                    {receipt?.qr_expires_at && <p className="mt-1 text-xs text-[#756557]">QR expires {new Date(receipt.qr_expires_at).toLocaleString()}</p>}
                                    {(receipt?.status === "expired" || receipt?.status === "cancelled") && <p role="alert" className="mt-4 text-sm text-red-800">This order is {receipt.status}.</p>}
                                    <button type="button" onClick={() => navigator.clipboard?.writeText(receipt?.qr_token || "")} className="mt-4 block w-full text-sm text-[#35442d] underline">Copy QR token</button>
                                    <button type="button" onClick={() => onViewChange("menu")} className="mt-7 bg-[#35442d] px-5 py-3 text-sm font-semibold uppercase tracking-wide text-white transition-colors hover:bg-[#526344]">
                                        Return to menu
                                    </button>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </section>
    );
}
