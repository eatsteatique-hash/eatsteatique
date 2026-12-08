import { useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";

const money = (amount) => new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(Number(amount || 0));

function ProductImage({ product }) {
    const [failed, setFailed] = useState(false);
    useEffect(() => setFailed(false), [product.image_url]);

    return product.image_url && !failed ? (
        <img
            src={product.image_url}
            alt={product.name}
            loading="lazy"
            onError={() => setFailed(true)}
            className="h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
        />
    ) : (
        <div className="grid h-full place-items-center bg-gradient-to-br from-[#e8dcc6] to-[#f8f1e4] text-[#71815a]">
            <span aria-hidden="true" className="font-serif text-4xl">E</span>
        </div>
    );
}

export default function PublicMenuSection() {
    const [categories, setCategories] = useState([]);
    const [selectedCategory, setSelectedCategory] = useState("__featured");
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    async function loadMenu() {
        setLoading(true);
        setError("");
        try {
            const response = await api("/menu", { cache: "no-store" });
            setCategories(response.data || []);
        } catch (requestError) {
            setError(requestError.message || "The menu could not be loaded.");
        } finally {
            setLoading(false);
        }
    }

    useEffect(() => {
        loadMenu();
    }, []);

    const categoryNames = useMemo(
        () => categories.map((category) => category.name),
        [categories],
    );
    const allProducts = useMemo(
        () => categories.flatMap((category) => category.products.map((product) => ({
                ...product,
                category: category.name,
                categoryDescription: category.description,
                addons: category.addons || [],
            }))),
        [categories],
    );
    const featuredProducts = useMemo(
        () => allProducts.filter((product) => product.is_featured),
        [allProducts],
    );
    const products = selectedCategory === "__featured"
        ? featuredProducts
        : selectedCategory === "__all"
          ? allProducts
          : allProducts.filter((product) => product.category === selectedCategory);
    const sectionTitle = selectedCategory === "__featured"
        ? "Featured picks"
        : selectedCategory === "__all"
          ? "Full menu"
          : selectedCategory;

    return (
        <section id="menu" className="scroll-mt-16 bg-gradient-to-b from-[#f5eddf]/80 via-transparent to-[#e7dcc8]/45 px-5 py-16 sm:px-8 sm:py-20 lg:px-[7%]">
            <div className="mx-auto max-w-[1440px]">
                <div className="mb-6 flex flex-col gap-3 rounded-2xl border border-[#d8c8ad] bg-[#fffaf1]/90 p-4 shadow-sm sm:flex-row sm:items-end sm:justify-between sm:p-5">
                    <div>
                        <p className="font-serif text-xs font-semibold uppercase tracking-[0.22em] text-[#536137]">Explore our menu</p>
                        <h2 className="mt-1 font-serif text-4xl text-[#201a15] sm:text-5xl">Made for your moment</h2>
                        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#756557]">Start with our featured picks, browse a category, or view everything on the menu. Ask our staff to place an order.</p>
                    </div>
                    <label className="block w-full sm:max-w-xs">
                        <span className="mb-1 block text-xs font-semibold uppercase tracking-wide text-[#536137]">Browse category</span>
                        <select value={categoryNames.includes(selectedCategory) ? selectedCategory : ""} onChange={(event) => event.target.value && setSelectedCategory(event.target.value)} className="min-h-11 w-full rounded-xl border border-[#d2c2a5] bg-[#fffaf1] px-3 text-sm text-[#201a15] focus:outline-none focus:ring-2 focus:ring-[#71815a]">
                            <option value="" disabled>Choose a category…</option>
                            {categoryNames.map((name) => <option key={name} value={name}>{name}</option>)}
                        </select>
                    </label>
                </div>

                <div className="mb-7 flex flex-wrap items-center gap-2 rounded-2xl border border-[#d8c8ad] bg-[#fffaf1] p-2 shadow-sm" aria-label="Menu views">
                    <button type="button" onClick={() => setSelectedCategory("__featured")} aria-pressed={selectedCategory === "__featured"} className={`min-h-10 rounded-xl border px-4 py-2 text-sm font-semibold transition ${selectedCategory === "__featured" ? "border-[#35442d] bg-[#35442d] text-white" : "border-[#536044]/20 bg-white/70 text-[#35442d] hover:bg-[#e9decc]"}`}>Featured</button>
                    <button type="button" onClick={() => setSelectedCategory("__all")} aria-pressed={selectedCategory === "__all"} className={`min-h-10 rounded-xl border px-4 py-2 text-sm font-semibold transition ${selectedCategory === "__all" ? "border-[#35442d] bg-[#35442d] text-white" : "border-[#536044]/20 bg-white/70 text-[#35442d] hover:bg-[#e9decc]"}`}>Full menu</button>
                    <span className="ml-auto px-2 text-xs text-[#756557]">{sectionTitle}</span>
                </div>

                {error && (
                    <div role="alert" className="rounded-2xl border border-red-200 bg-red-50 p-5 text-sm text-red-900">
                        <p>{error}</p>
                        <button type="button" onClick={loadMenu} className="mt-3 rounded-lg bg-[#35442d] px-4 py-2 font-semibold text-white">Try again</button>
                    </div>
                )}

                {loading && categories.length === 0 ? (
                    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-4" aria-label="Loading menu" aria-busy="true">
                        {Array.from({ length: 8 }, (_, index) => <div key={index} className="overflow-hidden rounded-2xl border border-[#d8c8ad] bg-[#fffaf1] shadow-sm"><div className="aspect-[4/3] animate-shimmer bg-[#e9decc]" /><div className="space-y-2 p-3 sm:p-4"><div className="h-4 animate-shimmer rounded bg-[#e9decc]" /><div className="h-3 w-2/3 animate-shimmer rounded bg-[#e9decc]" /></div></div>)}
                    </div>
                ) : !error && products.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-[#b9aa94] bg-[#fffaf1]/80 p-8 text-center">
                        <p className="text-sm text-[#756557]">{selectedCategory === "__featured" ? "No products are featured right now." : "No products are available in this category."}</p>
                        {selectedCategory === "__featured" && <button type="button" onClick={() => setSelectedCategory("__all")} className="mt-3 rounded-lg bg-[#35442d] px-4 py-2 text-sm font-semibold text-white hover:bg-[#526344]">Browse the full menu</button>}
                    </div>
                ) : !error && (
                    <div>
                    <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-3 2xl:grid-cols-4">
                        {products.map((product, index) => (
                            <button key={`${product.category}-${product.name}-${index}`} type="button" onClick={() => setSelectedProduct(product)} className="group min-w-0 overflow-hidden rounded-2xl border border-[#d8c8ad] bg-[#fffaf1] text-left shadow-sm transition duration-200 hover:-translate-y-1 hover:border-[#9da381] hover:shadow-lg focus:outline-none focus:ring-2 focus:ring-[#71815a]">
                                <div className="aspect-[4/3] overflow-hidden bg-[#e9decc]"><ProductImage product={product} /></div>
                                <div className="p-3 sm:p-4">
                                    <span className="text-[10px] font-semibold uppercase tracking-[0.15em] text-[#71815a]">{product.category}</span>
                                    <h3 className="mt-1 line-clamp-2 font-serif text-base leading-tight text-[#201a15] min-[420px]:text-lg">{product.name}</h3>
                                    <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[#756557] sm:text-sm">{product.description || "Made fresh for you at Eatsteatique Cafe."}</p>
                                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                                        <span className="font-semibold text-[#35442d]">From {money(Math.min(...product.variants.map((variant) => Number(variant.price))))}</span>
                                        <span className="text-xs font-semibold text-[#35442d] underline underline-offset-4">View details</span>
                                    </div>
                                </div>
                            </button>
                        ))}
                    </div>
                    </div>
                )}
            </div>

            {selectedProduct && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#17120f]/60 p-3 backdrop-blur-sm sm:p-6" onClick={(event) => { if (event.target === event.currentTarget) setSelectedProduct(null); }}>
                    <section role="dialog" aria-modal="true" aria-labelledby="public-product-title" className="grid max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-[#d2c2a5] bg-[#fffaf1] shadow-2xl md:grid-cols-2">
                        <div className="aspect-[4/3] bg-[#e9decc] md:aspect-auto md:min-h-[360px]"><ProductImage product={selectedProduct} /></div>
                        <div className="p-5 sm:p-7">
                            <div className="flex items-start justify-between gap-3">
                                <div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#71815a]">{selectedProduct.category}</p><h2 id="public-product-title" className="mt-1 font-serif text-3xl text-[#201a15]">{selectedProduct.name}</h2></div>
                                <button type="button" onClick={() => setSelectedProduct(null)} aria-label="Close product details" className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-xl text-[#756557] hover:bg-[#e9decc]">×</button>
                            </div>
                            <p className="mt-4 text-sm leading-relaxed text-[#594d40]">{selectedProduct.description || "Made fresh for you at Eatsteatique Cafe."}</p>
                            <h3 className="mt-6 font-serif text-lg text-[#201a15]">Available options</h3>
                            <ul className="mt-2 space-y-2 text-sm text-[#594d40]">
                                {selectedProduct.variants.map((variant, index) => <li key={`${variant.size.code}-${variant.temperature}-${index}`} className="flex items-center justify-between gap-3 rounded-lg border border-[#d8c8ad]/80 bg-white/70 px-3 py-2"><span>{variant.size.name}{variant.temperature !== "none" ? ` · ${variant.temperature}` : ""}</span><strong className="shrink-0 text-[#35442d]">{money(variant.price)}</strong></li>)}
                            </ul>
                            {selectedProduct.addons.length > 0 && <><h3 className="mt-5 font-serif text-lg text-[#201a15]">Optional add-ons</h3><ul className="mt-2 space-y-2 text-sm text-[#594d40]">{selectedProduct.addons.map((addon) => <li key={addon.name} className="flex items-center justify-between gap-3 rounded-lg border border-[#d8c8ad]/80 bg-white/70 px-3 py-2"><span>{addon.name}</span><strong className="shrink-0 text-[#35442d]">+ {money(addon.price)}</strong></li>)}</ul></>}
                            <p className="mt-6 rounded-xl bg-[#e9decc]/70 p-3 text-sm text-[#35442d]">To order, tell a staff member what you’d like.</p>
                        </div>
                    </section>
                </div>
            )}
        </section>
    );
}
