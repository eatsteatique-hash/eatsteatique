import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { api } from "../lib/api";
import CounterOrdering from "../components/CounterOrdering";

const tokenKey = "coffee-admin-token";
const formatOrderNumber = (orderNumber) => {
    const [date, sequence] = String(orderNumber || "").split("-");
    return /^\d{8}$/.test(date) && sequence
        ? `${date.slice(0, 4)}-${date.slice(4, 6)}-${date.slice(6)} / ${sequence}`
        : orderNumber;
};
const formatOrderTicket = (order) =>
    order?.customer_name?.trim() || formatOrderNumber(order?.order_number);
const money = (amount) =>
    new Intl.NumberFormat("en-PH", {
        style: "currency",
        currency: "PHP",
    }).format(Number(amount || 0));
const field =
    "mt-1 w-full rounded border border-[#b9aa94] bg-white px-3 py-2.5 text-sm text-[#201a15] outline-none focus:border-[#667650] focus:ring-2 focus:ring-[#667650]/30";
const primary =
    "inline-flex min-h-11 items-center justify-center gap-2 rounded bg-[#35442d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#526344] focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60";
const secondary =
    "inline-flex min-h-10 items-center justify-center gap-2 rounded border border-[#35442d] px-3 py-2 text-sm text-[#35442d] transition hover:bg-[#35442d]/5 focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2 disabled:opacity-60";

function Spinner() {
    return (
        <span
            aria-hidden="true"
            className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent"
        />
    );
}
function ImagePreview({ url, alt }) {
    const [failed, setFailed] = useState(false);
    useEffect(() => setFailed(false), [url]);
    return url ? (
        <div className="mt-3">
            {failed ? (
                <p role="alert" className="text-xs text-red-800">
                    Image preview failed to load. Check the URL.
                </p>
            ) : (
                <img
                    src={url}
                    alt={alt}
                    className="max-h-44 w-full rounded object-cover"
                    onError={() => setFailed(true)}
                />
            )}
        </div>
    ) : null;
}
function CloudinaryImageUpload({ auth, kind, onUploaded, multiple = false, maxFiles = 30 }) {
    const [uploading, setUploading] = useState(false);
    const [error, setError] = useState("");

    async function upload(event) {
        const input = event.currentTarget;
        const files = Array.from(input.files || []);
        if (!files.length) return;
        setError("");
        if (files.length > maxFiles) {
            setError(`Choose up to ${maxFiles} more image${maxFiles === 1 ? "" : "s"}.`);
            input.value = "";
            return;
        }
        if (files.some((file) => !["image/jpeg", "image/png", "image/webp"].includes(file.type) || file.size > 5 * 1024 * 1024)) {
            setError("Choose JPEG, PNG, or WebP images up to 5 MB each.");
            input.value = "";
            return;
        }

        setUploading(true);
        try {
            const results = await Promise.allSettled(files.map(async (file) => {
                const form = new FormData();
                form.append("image", file);
                form.append("kind", kind);
                return api("/admin/cloudinary/upload", {
                    method: "POST",
                    headers: auth,
                    body: form,
                });
            }));
            const uploadedUrls = results
                .filter((result) => result.status === "fulfilled")
                .map((result) => result.value.image_url);
            if (uploadedUrls.length) onUploaded(multiple ? uploadedUrls : uploadedUrls[0]);
            if (uploadedUrls.length !== files.length) {
                const firstError = results.find((result) => result.status === "rejected")?.reason;
                setError(uploadedUrls.length ? "Some images could not be uploaded. The successful uploads were added." : firstError?.message || "The images could not be uploaded.");
            }
        } catch (uploadError) {
            setError(uploadError.message || "The image could not be uploaded.");
        } finally {
            setUploading(false);
            input.value = "";
        }
    }

    return (
        <div className="mt-3">
            <label className="block text-sm font-medium">
                {multiple ? "Upload images" : "Upload image"}
                <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    multiple={multiple}
                    onChange={upload}
                    disabled={uploading || (multiple && maxFiles === 0)}
                    className="mt-1 block w-full cursor-pointer rounded-lg border border-[#b9aa94] bg-white text-sm file:mr-3 file:min-h-10 file:border-0 file:bg-[#35442d] file:px-4 file:font-semibold file:text-white hover:file:bg-[#526344] disabled:opacity-60"
                />
            </label>
            <p className="mt-1 text-xs text-[#756557]">
                JPEG, PNG, or WebP · up to 5 MB
            </p>
            {uploading && (
                <p
                    className="mt-2 flex items-center gap-2 text-sm text-[#35442d]"
                    role="status"
                >
                    <Spinner /> Uploading image…
                </p>
            )}
            {error && (
                <p className="mt-2 text-sm text-red-800" role="alert">
                    {error}
                </p>
            )}
        </div>
    );
}

function ActionButton({
    busy,
    busyText = "Working…",
    children,
    className = primary,
    ...props
}) {
    return (
        <button
            {...props}
            disabled={busy || props.disabled}
            className={className}
        >
            {busy && <Spinner />}
            {busy ? busyText : children}
        </button>
    );
}
function StatusBadge({ status }) {
    const colors = {
        pending: "bg-yellow-100 text-yellow-900 ring-1 ring-yellow-300",
        validated: "bg-blue-100 text-blue-900",
        preparing: "bg-orange-100 text-orange-900 ring-1 ring-orange-300",
        ready: "bg-green-100 text-green-900 ring-1 ring-green-300",
        completed: "bg-green-100 text-green-900",
        cancelled: "bg-red-100 text-red-900",
        expired: "bg-stone-200 text-stone-800",
    };
    return (
        <span
            className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${colors[status] || "bg-stone-100 text-stone-700"}`}
        >
            {status}
        </span>
    );
}
const blankProduct = (categoryId = "") => ({
    id: null,
    category_id: categoryId,
    name: "",
    description: "",
    image_url: "",
    is_available: true,
    is_featured: false,
    variants: [
        { size_id: "", temperature: "none", price: "", is_available: true },
    ],
});

export default function Admin() {
    const [token, setToken] = useState(
        () => localStorage.getItem(tokenKey) || "",
    );
    const [admin, setAdmin] = useState(null);
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [orders, setOrders] = useState([]);
    const [queueSearch, setQueueSearch] = useState("");
    const [appliedQueueSearch, setAppliedQueueSearch] = useState("");
    const [queueSearching, setQueueSearching] = useState(false);
    const [queueSearchError, setQueueSearchError] = useState("");
    const [historyOrders, setHistoryOrders] = useState([]);
    const [historyDetail, setHistoryDetail] = useState(null);
    const [historyPage, setHistoryPage] = useState(1);
    const [historyPages, setHistoryPages] = useState({
        current: 1,
        last: 1,
        total: 0,
    });
    const [order, setOrder] = useState(null);
    const [screen, setScreen] = useState("orders");
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [announcements, setAnnouncements] = useState([]);
    const [announcementDraft, setAnnouncementDraft] = useState(null);
    const [announcementEditorOpen, setAnnouncementEditorOpen] = useState(false);
    const [announcementImageUrls, setAnnouncementImageUrls] = useState([]);
    const [announcementImageUrl, setAnnouncementImageUrl] = useState("");
    const [products, setProducts] = useState([]);
    const [categories, setCategories] = useState([]);
    const [sizes, setSizes] = useState([]);
    const [discounts, setDiscounts] = useState([]);
    const [productDraft, setProductDraft] = useState(null);
    const [categoryFilter, setCategoryFilter] = useState("all");
    const [productSearch, setProductSearch] = useState("");
    const [appliedProductSearch, setAppliedProductSearch] = useState("");
    const [searchingCatalog, setSearchingCatalog] = useState(false);
    const [busy, setBusy] = useState({});
    const [loading, setLoading] = useState({});
    const [error, setError] = useState("");
    const [toast, setToast] = useState("");
    const announcementForm = useRef(null);
    const busyRef = useRef(new Set());
    const appliedQueueSearchRef = useRef("");
    const auth = token ? { Authorization: `Bearer ${token}` } : {};

    useEffect(() => {
        const query = productSearch.trim().toLowerCase();
        if (!query) {
            setAppliedProductSearch("");
            setSearchingCatalog(false);
            return undefined;
        }

        setSearchingCatalog(true);
        const timer = window.setTimeout(() => {
            setAppliedProductSearch(query);
            setSearchingCatalog(false);
        }, 250);
        return () => window.clearTimeout(timer);
    }, [productSearch]);

    useEffect(() => {
        const query = queueSearch.trim();
        if (query === appliedQueueSearchRef.current) {
            setQueueSearching(false);
            return undefined;
        }

        setQueueSearching(true);
        setQueueSearchError("");
        const timer = window.setTimeout(() => {
            appliedQueueSearchRef.current = query;
            setAppliedQueueSearch(query);
        }, 250);
        return () => window.clearTimeout(timer);
    }, [queueSearch]);

    const runAction = useCallback(
        async (key, action, successMessage = "") => {
            if (busyRef.current.has(key)) return;
            busyRef.current.add(key);
            setBusy((state) => ({ ...state, [key]: true }));
            setError("");
            setToast("");
            try {
                const result = await action();
                if (successMessage) setToast(successMessage);
                return result;
            } catch (e) {
                setError(e.message || "The request could not be completed.");
            } finally {
                busyRef.current.delete(key);
                setBusy((state) => ({ ...state, [key]: false }));
            }
        },
        [busy],
    );

    const loadOrders = useCallback(async () => {
        const params = new URLSearchParams({ per_page: "100" });
        if (appliedQueueSearch) params.set("search", appliedQueueSearch);
        const [result, discountResult] = await Promise.all([
            api(`/admin/orders?${params.toString()}`, { headers: auth }),
            api("/admin/discounts", { headers: auth }),
        ]);
        setOrders(result.data?.data || result.data || []);
        setDiscounts(discountResult.data || []);
    }, [token, appliedQueueSearch]);

    useEffect(() => {
        if (!token || !admin || !["orders", "counter"].includes(screen)) return undefined;
        let active = true;
        let refreshing = false;
        const refreshQueue = async () => {
            if (!active || refreshing || document.visibilityState === "hidden") return;
            refreshing = true;
            try {
                const params = new URLSearchParams({ per_page: "100" });
                if (appliedQueueSearch) params.set("search", appliedQueueSearch);
                const result = await api(`/admin/orders?${params.toString()}`, { headers: auth, cache: "no-store" });
                if (active) {
                    setOrders(result.data?.data || result.data || []);
                    setQueueSearching(false);
                    setQueueSearchError("");
                }
            } catch {
                if (active && appliedQueueSearch) setQueueSearchError("Could not update the order search. Try again.");
            } finally {
                refreshing = false;
            }
        };
        const refreshWhenVisible = () => {
            if (document.visibilityState === "visible") refreshQueue();
        };
        setQueueSearching(true);
        refreshQueue();
        const timer = window.setInterval(refreshQueue, 10000);
        window.addEventListener("focus", refreshQueue);
        document.addEventListener("visibilitychange", refreshWhenVisible);
        return () => {
            active = false;
            window.clearInterval(timer);
            window.removeEventListener("focus", refreshQueue);
            document.removeEventListener("visibilitychange", refreshWhenVisible);
        };
    }, [token, admin, screen, appliedQueueSearch]);

    const loadHistory = useCallback(
        async (page = 1) => {
            setLoading((state) => ({ ...state, history: true }));
            try {
                const result = await api(
                    `/admin/orders?history=1&per_page=50&page=${page}`,
                    { headers: auth },
                );
                setHistoryOrders(result.data || []);
                setHistoryPage(result.current_page || page);
                setHistoryPages({
                    current: result.current_page || page,
                    last: result.last_page || 1,
                    total: result.total || 0,
                });
            } finally {
                setLoading((state) => ({ ...state, history: false }));
            }
        },
        [token],
    );

    const loadManager = useCallback(
        async (which) => {
            setLoading((state) => ({ ...state, [which]: true }));
            try {
                if (which === "announcements") {
                    const r = await api("/admin/announcements", {
                        headers: auth,
                    });
                    setAnnouncements(r.data?.data || []);
                }
                if (which === "menu") {
                    const [p, c, s] = await Promise.all([
                        api("/admin/products", { headers: auth }),
                        api("/admin/categories", { headers: auth }),
                        api("/admin/sizes", { headers: auth }),
                    ]);
                    setProducts(p.data?.data || []);
                    setCategories(c.data || []);
                    setSizes(s.data || []);
                }
            } finally {
                setLoading((state) => ({ ...state, [which]: false }));
            }
        },
        [token],
    );

    useEffect(() => {
        if (!token) return;
        setLoading((state) => ({ ...state, session: true }));
        api("/admin/auth/me", { headers: auth })
            .then((r) => {
                setAdmin(r.data);
                return loadOrders();
            })
            .catch(() => {
                localStorage.removeItem(tokenKey);
                setToken("");
                setAdmin(null);
                setError("Your admin session expired. Please sign in again.");
            })
            .finally(() =>
                setLoading((state) => ({ ...state, session: false })),
            );
    }, [token]);

    useEffect(() => {
        if (toast) {
            const timer = setTimeout(() => setToast(""), 3500);
            return () => clearTimeout(timer);
        }
    }, [toast]);

    useEffect(() => {
        if (!error) return undefined;
        const timer = setTimeout(() => setError(""), 5000);
        return () => clearTimeout(timer);
    }, [error]);

    async function login(event) {
        event.preventDefault();
        const credentials = { email, password };
        await runAction(
            "login",
            async () => {
                const response = await api("/admin/auth/login", {
                    method: "POST",
                    body: JSON.stringify(credentials),
                });
                localStorage.setItem(tokenKey, response.token);
                setAdmin(response.admin);
                setToken(response.token);
                setPassword("");
            },
            "Signed in successfully.",
        );
    }
    async function logout() {
        await runAction(
            "logout",
            () => api("/admin/auth/logout", { method: "POST", headers: auth }),
            "Signed out.",
        );
        localStorage.removeItem(tokenKey);
        setToken("");
        setAdmin(null);
        setOrders([]);
        setOrder(null);
    }
    async function openOrder(item) {
        await runAction(
            `open-${item.id}`,
            async () => {
                const response = await api(`/admin/orders/${item.id}`, {
                    headers: auth,
                });
                setOrder(response.data);
                setError("");
            },
            "Order loaded.",
        );
    }
    async function openHistoryOrder(item) {
        await runAction(
            `history-detail-${item.id}`,
            async () => {
                const response = await api(`/admin/orders/${item.id}`, {
                    headers: auth,
                });
                setHistoryDetail(response.data);
            },
            "Order details loaded.",
        );
    }
    async function validateOrder() {
        if (!order) return;
        await runAction(
            "validate",
            async () => {
                const response = await api(
                    `/admin/orders/${order.id}/validate`,
                    { method: "POST", headers: auth },
                );
                setOrder(response.data);
                await loadOrders();
            },
            "Order validated.",
        );
    }
    async function changeStatus(status) {
        await runAction(
            `status-${status}`,
            async () => {
                const response = await api(`/admin/orders/${order.id}/status`, {
                    method: "PATCH",
                    headers: auth,
                    body: JSON.stringify({ status }),
                });
                setOrder(response.data);
                await loadOrders();
            },
            `Order marked ${status}.`,
        );
    }
    async function cancelOrder(target) {
        if (!target || !window.confirm(`Cancel order ${formatOrderTicket(target)}?`))
            return;

        await runAction(
            `cancel-order-${target.id}`,
            async () => {
                const response = await api(
                    `/admin/orders/${target.id}/status`,
                    {
                        method: "PATCH",
                        headers: auth,
                        body: JSON.stringify({ status: "cancelled" }),
                    },
                );
                if (order?.id === target.id) setOrder(response.data);
                await loadOrders();
            },
            `Order ${formatOrderTicket(target)} cancelled.`,
        );
    }
    async function updateDiscount(discountId) {
        await runAction(
            "discount",
            async () => {
                const response = await api(
                    `/admin/orders/${order.id}/discount`,
                    {
                        method: "POST",
                        headers: auth,
                        body: JSON.stringify({
                            discount_id: discountId || null,
                        }),
                    },
                );
                setOrder(response.data);
            },
            "Discount updated.",
        );
    }
    async function recordCashPayment() {
        await runAction(
            "payment",
            () =>
                api(`/admin/orders/${order.id}/payments`, {
                    method: "POST",
                    headers: auth,
                    body: JSON.stringify({
                        method: "cash",
                        amount: order.total,
                        amount_tendered: order.total,
                        change_given: 0,
                    }),
                }),
            "Payment recorded.",
        );
    }
    async function switchScreen(next) {
        setScreen(next);
        setError("");
        if (next === "announcements" || next === "menu")
            await runAction(`load-${next}`, () => loadManager(next));
        if (next === "history") await runAction("load-history", loadHistory);
        setSidebarOpen(false);
    }
    async function counterOrderCreated() {
        setToast("Counter order added to the queue.");
        try {
            await loadOrders();
        } catch {
            // The queue's background refresh will retry if this refresh fails.
        }
    }
    async function announcementAction(item, action) {
        if (
            action === "delete" &&
            !window.confirm(`Delete “${item.title}”? This cannot be undone.`)
        )
            return;
        await runAction(
            `announcement-${action}-${item.id}`,
            async () => {
                if (action === "delete")
                    await api(`/admin/announcements/${item.id}`, {
                        method: "DELETE",
                        headers: auth,
                    });
                else
                    await api(`/admin/announcements/${item.id}/${action}`, {
                        method: "POST",
                        headers: auth,
                    });
                await loadManager("announcements");
            },
            action === "delete"
                ? "Announcement deleted."
                : action === "publish"
                  ? "Announcement published."
                  : "Announcement unpublished.",
        );
    }
    async function saveAnnouncement(event) {
        event.preventDefault();
        const form = event.currentTarget;
        const values = new FormData(form);
        const payload = {
            title: values.get("title"),
            body: values.get("body"),
            type: values.get("type"),
            image_urls: announcementImageUrls,
            image_url: announcementImageUrls[0] || null,
        };
        const editId = announcementDraft?.id;
        await runAction(
            "announcement-save",
            async () => {
                if (editId)
                    await api(`/admin/announcements/${editId}`, {
                        method: "PATCH",
                        headers: auth,
                        body: JSON.stringify(payload),
                    });
                else
                    await api("/admin/announcements", {
                        method: "POST",
                        headers: auth,
                        body: JSON.stringify(payload),
                    });
                await loadManager("announcements");
                announcementForm.current?.reset();
                setAnnouncementDraft(null);
                setAnnouncementImageUrls([]);
                setAnnouncementImageUrl("");
                setAnnouncementEditorOpen(false);
            },
            editId ? "Announcement saved." : "Draft saved.",
        );
    }
    async function saveProduct(event) {
        event.preventDefault();
        const data = {
            ...productDraft,
            category_id: Number(productDraft.category_id),
            variants: productDraft.variants.map((v) => ({
                ...v,
                size_id: Number(v.size_id),
                price: String(v.price),
                is_available: Boolean(v.is_available),
            })),
        };
        const editId = data.id;
        delete data.id;
        await runAction(
            "product-save",
            async () => {
                if (editId)
                    await api(`/admin/products/${editId}`, {
                        method: "PATCH",
                        headers: auth,
                        body: JSON.stringify(data),
                    });
                else
                    await api("/admin/products", {
                        method: "POST",
                        headers: auth,
                        body: JSON.stringify(data),
                    });
                await loadManager("menu");
                setProductDraft(null);
            },
            editId ? "Product updated." : "Product added.",
        );
    }
    async function deleteProduct(product) {
        if (
            !window.confirm(
                `Delete ${product.name} and its variants? Historical order lines retain copied names and prices. Use Hide to keep the product in the catalog while making it unavailable.`,
            )
        )
            return;
        await runAction(
            `product-delete-${product.id}`,
            async () => {
                await api(`/admin/products/${product.id}`, {
                    method: "DELETE",
                    headers: auth,
                });
                await loadManager("menu");
            },
            "Product deleted.",
        );
    }
    async function toggleProduct(product) {
        await runAction(
            `product-toggle-${product.id}`,
            async () => {
                await api(`/admin/products/${product.id}`, {
                    method: "PATCH",
                    headers: auth,
                    body: JSON.stringify({
                        is_available: !product.is_available,
                    }),
                });
                await loadManager("menu");
            },
            `Product ${product.is_available ? "hidden" : "shown"}.`,
        );
    }

    const visibleProducts = useMemo(() => {
        const query = appliedProductSearch;

        return products.filter((product) => {
            const matchesCategory =
                categoryFilter === "all" ||
                String(product.category_id) === categoryFilter;
            const matchesSearch =
                !query ||
                [
                    product.name,
                    product.description,
                    product.category?.name,
                ].some((value) => value?.toLowerCase().includes(query));

            return matchesCategory && matchesSearch;
        });
    }, [products, categoryFilter, appliedProductSearch]);
    const previewUrl = productDraft?.image_url || "";
    const previewValid =
        !previewUrl ||
        (() => {
            try {
                return new URL(previewUrl).protocol === "https:";
            } catch {
                return false;
            }
        })();
    if (!token)
        return (
            <main className="admin-texture grid min-h-screen place-items-center px-4 py-12 text-[#201a15]">
                <form
                    onSubmit={login}
                    className="w-full max-w-md rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-7 shadow-xl sm:p-9"
                >
                    <p className="text-xs font-semibold uppercase tracking-[2.5px] text-[#667650]">
                        Eats Teatique
                    </p>
                    <h1 className="mt-2 font-serif text-3xl">Admin sign in</h1>
                    <label className="mt-6 block text-sm font-medium">
                        Email
                        <input
                            required
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className={field}
                        />
                    </label>
                    <label className="mt-4 block text-sm font-medium">
                        Password
                        <input
                            required
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className={field}
                        />
                    </label>
                    <ActionButton
                        type="submit"
                        busy={busy.login}
                        busyText="Signing in…"
                        className={`${primary} mt-6 w-full`}
                    >
                        Sign in
                    </ActionButton>
                </form>
                {error && (
                    <div className="fixed inset-0 z-[130] grid place-items-center bg-black/20 p-4 backdrop-blur-[1px] animate-fade-in">
                        <div role="alert" aria-live="assertive" className="flex w-full max-w-md items-start gap-4 rounded-xl border border-red-300 bg-red-50 p-5 text-red-950 shadow-2xl">
                            <span className="flex-1 text-sm font-medium">{error}</span>
                            <button type="button" onClick={() => setError("")} aria-label="Dismiss error message" className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xl leading-none hover:bg-red-900/5">×</button>
                        </div>
                    </div>
                )}
            </main>
        );

    return (
        <main className="admin-texture min-h-screen text-[#201a15]">
            <header className="border-b border-[#8b7d69]/30 bg-[#35442d] text-white">
                <div className="flex items-center justify-between gap-2 px-3 py-3 sm:gap-4 sm:px-7 sm:py-4">
                    <div className="flex min-w-0 items-center gap-3 sm:gap-4">
                        <button
                            type="button"
                            onClick={() => setSidebarOpen((open) => !open)}
                            aria-label={
                                sidebarOpen
                                    ? "Close navigation menu"
                                    : "Open navigation menu"
                            }
                            aria-expanded={sidebarOpen}
                            className="grid h-10 w-10 shrink-0 place-items-center rounded border border-white/60 transition hover:bg-white/10 focus:outline-none focus:ring-2 focus:ring-white"
                        >
                            <span className="sr-only">Toggle navigation</span>
                            <span aria-hidden="true" className="grid gap-1">
                                <span className="h-0.5 w-5 bg-white" />
                                <span className="h-0.5 w-5 bg-white" />
                                <span className="h-0.5 w-5 bg-white" />
                            </span>
                        </button>
                        <div>
                            <p className="text-[10px] uppercase tracking-[2.5px] text-[#e1d5b8]">
                                Eats Teatique Cafe
                            </p>
                            <h1 className="font-serif text-xl sm:text-3xl">
                                Order desk
                            </h1>
                        </div>
                    </div>
                    <div className="flex shrink-0 items-center justify-end gap-2 sm:gap-4">
                        <div className="flex items-center gap-2 sm:gap-4">
                            <span className="hidden text-sm sm:inline">
                                {admin?.name || "Admin"}
                            </span>
                            <ActionButton
                                className="rounded border border-white/60 px-3 py-2 text-xs hover:bg-white/10 disabled:opacity-60 sm:px-4 sm:text-sm"
                                onClick={logout}
                                busy={busy.logout}
                                busyText="Signing out…"
                            >
                                Sign out
                            </ActionButton>
                        </div>
                    </div>
                </div>
            </header>
            {sidebarOpen && (
                <button
                    type="button"
                    aria-label="Close navigation menu"
                    onClick={() => setSidebarOpen(false)}
                    className="fixed inset-0 z-40 bg-black/45 backdrop-blur-[1px]"
                />
            )}

            <nav
                aria-label="Admin pages"
                className={`fixed inset-y-0 left-0 z-50 flex w-72 max-w-[85vw] flex-col border-r border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-2xl transition-transform duration-300 ease-out ${sidebarOpen ? "translate-x-0" : "-translate-x-full"}`}
            >
                <div className="mb-5 flex items-center justify-between border-b border-[#b9aa94]/60 px-3 pb-4 pt-3">
                    <span className="text-xs font-semibold uppercase tracking-[2px] text-[#667650]">
                        Order management
                    </span>
                    <button
                        type="button"
                        onClick={() => setSidebarOpen(false)}
                        aria-label="Close navigation menu"
                        className="grid h-9 w-9 place-items-center rounded-full text-2xl text-[#756557] transition hover:bg-[#e9decc] focus:outline-none focus:ring-2 focus:ring-[#71815a]"
                    >
                        ×
                    </button>
                </div>
                <div className="space-y-2">
                    {[
                        ["orders", "Orders"],
                        ["counter", "Counter ordering"],
                        ["history", "History"],
                        ["announcements", "Announcements"],
                        ["menu", "Products & menu"],
                    ].map(([id, label]) => (
                        <button
                            key={id}
                            type="button"
                            disabled={busy[`load-${id}`]}
                            onClick={() => switchScreen(id)}
                            aria-current={screen === id ? "page" : undefined}
                            className={`flex min-h-11 w-full items-center justify-between rounded-lg px-3 text-left text-sm font-medium transition focus:outline-none focus:ring-2 focus:ring-[#71815a] ${screen === id ? "bg-[#35442d] text-white shadow-sm" : "text-[#35442d] hover:bg-[#e9decc]"}`}
                        >
                            {label}
                            {busy[`load-${id}`] && <Spinner />}
                        </button>
                    ))}
                </div>
            </nav>
            <div className="mx-auto max-w-7xl px-4 py-5 sm:px-7">
                {(toast || error) && (
                    <div className="fixed inset-0 z-[130] grid place-items-center bg-black/20 p-4 backdrop-blur-[1px] animate-fade-in">
                        <div
                            role={error ? "alert" : "status"}
                            aria-live={error ? "assertive" : "polite"}
                            className={`flex w-full max-w-md items-start gap-4 rounded-xl border p-5 shadow-2xl ${error ? "border-red-300 bg-red-50 text-red-950" : "border-green-300 bg-green-50 text-green-950"}`}
                        >
                            <span className="flex-1 text-sm font-medium">{error || toast}</span>
                            <button
                                type="button"
                                onClick={() => { setError(""); setToast(""); }}
                                aria-label="Dismiss message"
                                className="grid h-8 w-8 shrink-0 place-items-center rounded-full text-xl leading-none hover:bg-black/5"
                            >
                                ×
                            </button>
                        </div>
                    </div>
                )}

                {screen === "orders" && (
                    <section className="mt-6 grid min-w-0 items-start gap-5 animate-fade-in lg:grid-cols-[minmax(0,1.1fr)_minmax(320px,0.9fr)]">
                        <div className="min-w-0 space-y-5">
                            <article className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-6">
                                <div className="flex items-start justify-between gap-3">
                                    <div>
                                        <p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#667650]">
                                            Order review
                                        </p>
                                        <h2 className="mt-1 font-serif text-2xl sm:text-3xl">
                                            Select an order
                                        </h2>
                                        <p className="mt-2 text-sm text-[#756557]">
                                            Choose an order from the queue to review the customer and items.
                                        </p>
                                    </div>
                                    <span className="rounded-full bg-[#e9decc] px-3 py-1 text-xs text-[#35442d]">
                                        Cook's desk
                                    </span>
                                </div>
                                {order && (
                                    <article className="mt-5 rounded-xl border border-[#b9aa94] bg-white/80 p-4 sm:p-5">
                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                            <div>
                                                <p className="text-xs uppercase tracking-wide text-[#667650]">
                                                    {order.source === "counter" ? "Counter order" : "Order details"}
                                                </p>
                                                <h3 className="mt-1 font-serif text-2xl">
                                                    {order.customer_name}
                                                </h3>
                                            </div>
                                            <StatusBadge
                                                status={order.status}
                                            />
                                        </div>
                                        <p className="mt-2 text-sm text-[#756557]">
                                            {order.customer_phone ||
                                                "No phone provided"}{" "}
                                            ·{" "}
                                            {order.order_type.replaceAll(
                                                "_",
                                                " ",
                                            )}
                                        </p>
                                        <p className="mt-1 text-sm text-[#756557]">
                                            Order notes: {order.notes || "None"}
                                        </p>
                                        <p className="mt-1 text-xs text-[#756557]">
                                            Placed{" "}
                                            {new Date(order.created_at).toLocaleString()}
                                        </p>
                                        <ul className="mt-4 divide-y divide-[#b9aa94]/50">
                                            {order.items?.map((item, index) => (
                                                <li
                                                    key={index}
                                                    className="py-3 text-sm"
                                                >
                                                    <div className="flex justify-between gap-3">
                                                        <span>
                                                            {item.quantity} x{" "}
                                                            {item.product_name}{" "}
                                                            {item.size_label}{" "}
                                                            {item.temperature !==
                                                                "none" && (
                                                                <span>
                                                                    /{" "}
                                                                    {
                                                                        item.temperature
                                                                    }
                                                                </span>
                                                            )}
                                                            <span className="mt-1 block text-xs text-[#756557]">
                                                                {money(
                                                                    item.unit_price,
                                                                )}{" "}
                                                                each
                                                            </span>
                                                        </span>
                                                        <strong>
                                                            {money(
                                                                item.line_total,
                                                            )}
                                                        </strong>
                                                    </div>
                                                    {item.addons?.map(
                                                        (addon, addonIndex) => (
                                                            <span
                                                                key={addonIndex}
                                                                className="mt-1 block pl-4 text-xs text-[#756557]"
                                                            >
                                                                +{" "}
                                                                {addon.quantity}{" "}
                                                                x{" "}
                                                                {
                                                                    addon.addon_name
                                                                }{" "}
                                                                (
                                                                {money(
                                                                    addon.price,
                                                                )}{" "}
                                                                each)
                                                            </span>
                                                        ),
                                                    )}
                                                    {item.notes && (
                                                        <p className="mt-1 text-xs text-[#756557]">
                                                            Item notes:{" "}
                                                            {item.notes}
                                                        </p>
                                                    )}
                                                </li>
                                            ))}
                                        </ul>
                                        <div className="mt-3 border-t border-[#b9aa94] pt-3 text-right">
                                            <p className="text-xs text-[#756557]">
                                                Subtotal {money(order.subtotal)}{" "}
                                                · Discount{" "}
                                                {money(order.discount_amount)}
                                            </p>
                                            <p className="mt-1 text-xl font-semibold">
                                                Total {money(order.total)}
                                            </p>
                                        </div>
                                        {![
                                            "completed",
                                            "cancelled",
                                            "expired",
                                        ].includes(order.status) && (
                                            <div className="mt-4 grid gap-3 sm:grid-cols-2">
                                                <label className="text-xs font-medium">
                                                    Counter discount
                                                    <select
                                                        disabled={busy.discount}
                                                        className={field}
                                                        defaultValue=""
                                                        onChange={(e) =>
                                                            updateDiscount(
                                                                e.target.value,
                                                            )
                                                        }
                                                    >
                                                        <option value="">
                                                            No discount
                                                        </option>
                                                        {discounts.map((d) => (
                                                            <option
                                                                key={d.id}
                                                                value={d.id}
                                                            >
                                                                {d.name}
                                                                {d.requires_id
                                                                    ? " (ID required)"
                                                                    : ""}
                                                            </option>
                                                        ))}
                                                    </select>
                                                </label>
                                                <ActionButton
                                                    className={`${secondary} self-end`}
                                                    onClick={recordCashPayment}
                                                    busy={busy.payment}
                                                    busyText="Recording…"
                                                >
                                                    Record exact cash payment
                                                </ActionButton>
                                            </div>
                                        )}
                                        {order.status === "pending" && (
                                            <div className="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3">
                                                <p className="text-sm text-amber-950">
                                                    Check the customer and order details before accepting it for preparation.
                                                </p>
                                                <ActionButton
                                                    className={`${primary} mt-3 w-full`}
                                                    onClick={validateOrder}
                                                    busy={busy.validate}
                                                    busyText="Accepting order?"
                                                >
                                                    Accept order for preparation
                                                </ActionButton>
                                                <ActionButton
                                                    className="mt-3 min-h-10 rounded border border-red-300 px-3 py-2 text-sm text-red-800 transition hover:bg-red-100 disabled:opacity-60"
                                                    onClick={() =>
                                                        cancelOrder(order)
                                                    }
                                                    busy={
                                                        busy[
                                                            `cancel-order-${order.id}`
                                                        ]
                                                    }
                                                    busyText="Cancelling…"
                                                >
                                                    Cancel pending order
                                                </ActionButton>
                                            </div>
                                        )}
                                        {order.status === "validated" && (
                                            <div className="mt-4 flex flex-wrap gap-2">
                                                <ActionButton
                                                    className={secondary}
                                                    onClick={() =>
                                                        changeStatus(
                                                            "preparing",
                                                        )
                                                    }
                                                    busy={
                                                        busy["status-preparing"]
                                                    }
                                                    busyText="Updating…"
                                                >
                                                    Start preparing
                                                </ActionButton>
                                                <ActionButton
                                                    className={secondary}
                                                    onClick={() =>
                                                        changeStatus(
                                                            "cancelled",
                                                        )
                                                    }
                                                    busy={
                                                        busy["status-cancelled"]
                                                    }
                                                >
                                                    Cancel
                                                </ActionButton>
                                            </div>
                                        )}
                                        {order.status === "preparing" && (
                                            <div className="mt-4 flex flex-wrap gap-2">
                                                <ActionButton
                                                    className={secondary}
                                                    onClick={() =>
                                                        changeStatus("ready")
                                                    }
                                                    busy={busy["status-ready"]}
                                                >
                                                    Mark ready
                                                </ActionButton>
                                                <ActionButton
                                                    className={secondary}
                                                    onClick={() =>
                                                        changeStatus(
                                                            "cancelled",
                                                        )
                                                    }
                                                    busy={
                                                        busy["status-cancelled"]
                                                    }
                                                >
                                                    Cancel
                                                </ActionButton>
                                            </div>
                                        )}
                                        {order.status === "ready" && (
                                            <ActionButton
                                                className={`${primary} mt-4 w-full`}
                                                onClick={() =>
                                                    changeStatus("completed")
                                                }
                                                busy={busy["status-completed"]}
                                            >
                                                Complete order
                                            </ActionButton>
                                        )}
                                    </article>
                                )}
                            </article>
                        </div>
                        <div className="min-w-0 lg:sticky lg:top-4 lg:h-[calc(100vh-7rem)]">
                            <article className="flex min-h-0 flex-col overflow-hidden rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-6 lg:h-full">
                                <div className="flex items-center justify-between gap-3">
                                    <div>
                                        <p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#667650]">
                                            Order queue
                                        </p>
                                        <h2 className="font-serif text-2xl">
                                            Recent orders
                                        </h2>
                                    </div>
                                    <ActionButton
                                        className={secondary}
                                        onClick={() =>
                                            runAction(
                                                "orders-refresh",
                                                loadOrders,
                                            )
                                        }
                                        busy={busy["orders-refresh"]}
                                    >
                                        Refresh
                                    </ActionButton>
                                </div>
                                <label className="relative mt-4 block">
                                    <span className="sr-only">Search the order queue by customer name</span>
                                    <input
                                        type="search"
                                        value={queueSearch}
                                        onChange={(event) => setQueueSearch(event.target.value)}
                                        placeholder="Search orders by customer name…"
                                        className="min-h-11 w-full rounded-lg border border-[#b9aa94] bg-white px-3 pr-28 text-sm text-[#201a15] outline-none focus:border-[#667650] focus:ring-2 focus:ring-[#667650]/30"
                                    />
                                    {queueSearching && (
                                        <span role="status" className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-2 text-xs text-[#536137]">
                                            <Spinner /> Searching
                                        </span>
                                    )}
                                </label>
                                {queueSearchError && <p role="alert" className="mt-2 text-xs text-red-800">{queueSearchError}</p>}
                                {loading.session ? (
                                    <p className="mt-4 animate-pulse text-sm text-[#756557]">
                                        Loading orders…
                                    </p>
                                ) : orders.length === 0 ? (
                                    <p className="mt-5 rounded bg-white/60 p-5 text-center text-sm text-[#756557]">
                                        {appliedQueueSearch ? "No orders match that customer name." : "There are no orders yet."}
                                    </p>
                                ) : (
                                    <div className="mt-3 min-h-0 flex-1 overflow-y-auto overscroll-contain divide-y divide-[#b9aa94]/50 pr-1">
                                        {orders.map((item) => (
                                            <div
                                                key={item.id}
                                                className="flex items-center gap-2 border-b border-[#b9aa94]/50 py-2 last:border-0"
                                            >
                                                <button
                                                    type="button"
                                                    disabled={
                                                        busy[`open-${item.id}`]
                                                    }
                                                    onClick={() =>
                                                        openOrder(item)
                                                    }
                                                    className="flex min-h-14 min-w-0 flex-1 items-center justify-between gap-3 rounded-lg px-2 py-2 text-left transition hover:bg-white/80 focus:outline-none focus:ring-2 focus:ring-[#71815a]"
                                                >
                                                    <span>
                                                        <strong>
                                                            {formatOrderTicket(item)}
                                                        </strong>
                                                        {item.source === "counter" && (
                                                            <span className="ml-2 inline-flex rounded-full bg-[#e9decc] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#536137]">
                                                                Counter
                                                            </span>
                                                        )}
                                                        <span className="mt-1 block">
                                                            <StatusBadge
                                                                status={
                                                                    item.status
                                                                }
                                                            />
                                                        </span>
                                                    </span>
                                                    <span className="flex items-center gap-2 text-sm text-[#756557]">
                                                        {money(item.total)}
                                                        {busy[
                                                            `open-${item.id}`
                                                        ] && <Spinner />}
                                                    </span>
                                                </button>
                                                {[
                                                    "pending",
                                                    "validated",
                                                    "preparing",
                                                ].includes(item.status) && (
                                                    <ActionButton
                                                        className="shrink-0 border-red-300 text-red-800 hover:bg-red-50"
                                                        onClick={() =>
                                                            cancelOrder(item)
                                                        }
                                                        busy={
                                                            busy[
                                                                `cancel-order-${item.id}`
                                                            ]
                                                        }
                                                        busyText="Cancelling..."
                                                    >
                                                        Cancel
                                                    </ActionButton>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </article>
                        </div>
                    </section>
                )}
                {screen === "counter" && (
                    <CounterOrdering auth={auth} orders={orders} onCreated={counterOrderCreated} />
                )}
                {screen === "history" && (
                    <section className="mt-6 animate-fade-in">
                        <article className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-6">
                            <div className="flex flex-wrap items-end justify-between gap-3">
                                <div>
                                    <p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#667650]">
                                        Order archive
                                    </p>
                                    <h2 className="font-serif text-2xl sm:text-3xl">
                                        History
                                    </h2>
                                    <p className="mt-1 text-sm text-[#756557]">
                                        Completed and cancelled orders. Select
                                        an order to view its full details.
                                    </p>
                                </div>
                                <ActionButton
                                    className={secondary}
                                    onClick={() =>
                                        runAction("history-refresh", () =>
                                            loadHistory(historyPage),
                                        )
                                    }
                                    busy={busy["history-refresh"]}
                                >
                                    Refresh
                                </ActionButton>
                            </div>
                            {loading.history || busy["load-history"] ? (
                                <div
                                    className="mt-5 space-y-3"
                                    aria-label="Loading order history"
                                    aria-busy="true"
                                >
                                    {Array.from({ length: 4 }, (_, index) => (
                                        <div
                                            key={index}
                                            className="h-16 animate-shimmer rounded-lg bg-[#e9decc]"
                                        />
                                    ))}
                                </div>
                            ) : historyOrders.length === 0 ? (
                                <p className="mt-5 rounded-lg bg-white/60 p-6 text-center text-sm text-[#756557]">
                                    No completed or cancelled orders yet.
                                </p>
                            ) : (
                                <div className="mt-4 divide-y divide-[#b9aa94]/50">
                                    {historyOrders.map((item) => (
                                        <button
                                            key={item.id}
                                            type="button"
                                            disabled={
                                                busy[
                                                    `history-detail-${item.id}`
                                                ]
                                            }
                                            onClick={() =>
                                                openHistoryOrder(item)
                                            }
                                            className="flex min-h-16 w-full items-center justify-between gap-3 rounded-lg px-3 py-3 text-left transition hover:bg-white/80 focus:outline-none focus:ring-2 focus:ring-[#71815a]"
                                        >
                                            <span>
                                                <strong>
                                                    {formatOrderTicket(item)}
                                                </strong>
                                                {item.source === "counter" && (
                                                    <span className="ml-2 inline-flex rounded-full bg-[#e9decc] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#536137]">
                                                        Counter
                                                    </span>
                                                )}
                                                <span className="mt-1 block text-xs text-[#756557]">
                                                    {new Date(
                                                        item.created_at,
                                                    ).toLocaleString()}
                                                </span>
                                            </span>
                                            <span className="flex items-center gap-3">
                                                <StatusBadge
                                                    status={item.status}
                                                />
                                                <strong className="text-sm">
                                                    {money(item.total)}
                                                </strong>
                                                {busy[
                                                    `history-detail-${item.id}`
                                                ] && <Spinner />}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}
                            {historyPages.last > 1 && (
                                <div className="mt-4 flex items-center justify-between border-t border-[#b9aa94]/50 pt-4">
                                    <span className="text-xs text-[#756557]">
                                        Page {historyPage} of{" "}
                                        {historyPages.last} ·{" "}
                                        {historyPages.total} orders
                                    </span>
                                    <div className="flex gap-2">
                                        <ActionButton
                                            className={secondary}
                                            disabled={
                                                historyPage <= 1 ||
                                                busy["history-page"]
                                            }
                                            onClick={() =>
                                                runAction("history-page", () =>
                                                    loadHistory(
                                                        historyPage - 1,
                                                    ),
                                                )
                                            }
                                        >
                                            Previous
                                        </ActionButton>
                                        <ActionButton
                                            className={secondary}
                                            disabled={
                                                historyPage >=
                                                    historyPages.last ||
                                                busy["history-page"]
                                            }
                                            onClick={() =>
                                                runAction("history-page", () =>
                                                    loadHistory(
                                                        historyPage + 1,
                                                    ),
                                                )
                                            }
                                        >
                                            Next
                                        </ActionButton>
                                    </div>
                                </div>
                            )}
                        </article>
                    </section>
                )}
                {screen === "announcements" && (
                    <section className="mt-6 space-y-5 animate-fade-in">
                        {announcementEditorOpen && (
                            <AdminModal
                                label={announcementDraft ? "Edit announcement" : "New announcement"}
                                onClose={() => {
                                    setAnnouncementEditorOpen(false);
                                    setAnnouncementDraft(null);
                                    setAnnouncementImageUrls([]);
                                    setAnnouncementImageUrl("");
                                }}
                            >
                        <form
                            ref={announcementForm}
                            onSubmit={saveAnnouncement}
                            key={announcementDraft?.id || "new-announcement"}
                            className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-5 shadow-sm sm:p-7"
                        >
                            <p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#667650]">
                                Content manager
                            </p>
                            <h2 className="mt-1 font-serif text-2xl">
                                {announcementDraft
                                    ? "Edit announcement"
                                    : "New announcement"}
                            </h2>
                            <label className="mt-4 block text-sm font-medium">
                                Title
                                <input
                                    name="title"
                                    required
                                    maxLength="150"
                                    defaultValue={
                                        announcementDraft?.title || ""
                                    }
                                    className={field}
                                />
                            </label>
                            <label className="mt-3 block text-sm font-medium">
                                Type
                                <select
                                    name="type"
                                    defaultValue={
                                        announcementDraft?.type || "news"
                                    }
                                    className={field}
                                >
                                    <option value="news">News</option>
                                    <option value="promo">Promo</option>
                                    <option value="menu_update">
                                        Menu update
                                    </option>
                                    <option value="closure">Closure</option>
                                </select>
                            </label>
                            <label className="mt-3 block text-sm font-medium">
                                Announcement text
                                <textarea
                                    name="body"
                                    required
                                    maxLength="5000"
                                    defaultValue={announcementDraft?.body || ""}
                                    className={`${field} min-h-32`}
                                />
                            </label>
                            <CloudinaryImageUpload
                                auth={auth}
                                kind="announcements"
                                multiple
                                maxFiles={Math.max(0, 30 - announcementImageUrls.length)}
                                onUploaded={(urls) => setAnnouncementImageUrls((current) => [...current, ...urls].slice(0, 30))}
                            />
                            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-end">
                                <label className="block flex-1 text-sm font-medium">
                                    Add image URL
                                    <input
                                        type="url"
                                        value={announcementImageUrl}
                                        onChange={(e) => setAnnouncementImageUrl(e.target.value)}
                                        placeholder="https://res.cloudinary.com/..."
                                        className={field}
                                    />
                                </label>
                                <ActionButton
                                    type="button"
                                    className={secondary}
                                    disabled={!announcementImageUrl.trim() || announcementImageUrls.length >= 30}
                                    onClick={() => {
                                        setAnnouncementImageUrls((current) => [...current, announcementImageUrl.trim()]);
                                        setAnnouncementImageUrl("");
                                    }}
                                >
                                    Add image
                                </ActionButton>
                            </div>
                            <div className="mt-4">
                                <p className="text-sm font-medium">Announcement images ({announcementImageUrls.length}/30)</p>
                                {announcementImageUrls.length ? (
                                    <div className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                                        {announcementImageUrls.map((url, index) => (
                                            <article key={`${url}-${index}`} className="min-w-0 rounded-lg border border-[#d8c8ad] bg-white/70 p-2">
                                                <ImagePreview url={url} alt={`Announcement image ${index + 1}`} />
                                                <p className="mt-2 truncate text-xs text-[#756557]" title={url}>{url}</p>
                                                <button type="button" onClick={() => setAnnouncementImageUrls((current) => current.filter((_, imageIndex) => imageIndex !== index))} className="mt-2 min-h-9 rounded border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-50">
                                                    Remove image
                                                </button>
                                            </article>
                                        ))}
                                    </div>
                                ) : (
                                    <p className="mt-2 rounded-lg border border-dashed border-[#b9aa94] p-4 text-sm text-[#756557]">No images added yet.</p>
                                )}
                            </div>
                            <div className="mt-4 flex flex-wrap gap-2">
                                <ActionButton
                                    type="submit"
                                    busy={busy["announcement-save"]}
                                    busyText="Saving…"
                                >
                                    {announcementDraft
                                        ? "Save changes"
                                        : "Save draft"}
                                </ActionButton>
                                <ActionButton
                                    type="button"
                                    className={secondary}
                                    onClick={() => {
                                        setAnnouncementEditorOpen(false);
                                        setAnnouncementDraft(null);
                                        setAnnouncementImageUrls([]);
                                        setAnnouncementImageUrl("");
                                    }}
                                >
                                    Cancel
                                </ActionButton>
                            </div>
                        </form>
                            </AdminModal>
                        )}
                        <article className="rounded-2xl border border-[#d8c8ad] bg-[#fffaf1] p-4 shadow-md shadow-[#473c2a]/[0.06] sm:p-6">
                            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                <div>
                                    <p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#667650]">
                                        Publishing
                                    </p>
                                    <h2 className="font-serif text-2xl">
                                        Announcements
                                    </h2>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                    <ActionButton
                                        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#536044] bg-[#35442d] px-3 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-[#526344] focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2"
                                        onClick={() => {
                                            setAnnouncementDraft(null);
                                            setAnnouncementImageUrls([]);
                                            setAnnouncementImageUrl("");
                                            setAnnouncementEditorOpen(true);
                                        }}
                                    >
                                        New announcement
                                    </ActionButton>
                                    <ActionButton
                                        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border border-[#d2c2a5] bg-[#fffdf8] px-3 py-2 text-sm font-medium text-[#35442d] shadow-sm transition hover:border-[#9aa17f] hover:bg-[#f4ecdd] focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2"
                                        onClick={() =>
                                            runAction("announcements-refresh", () =>
                                                loadManager("announcements"),
                                            )
                                        }
                                        busy={busy["announcements-refresh"]}
                                    >
                                        Refresh
                                    </ActionButton>
                                </div>
                            </div>
                            {loading.announcements ||
                            busy["load-announcements"] ? (
                                <p className="mt-5 animate-pulse text-sm text-[#756557]">
                                    Loading announcements…
                                </p>
                            ) : announcements.length === 0 ? (
                                <p className="mt-5 rounded-xl border border-dashed border-[#d2c2a5] bg-[#fffdf8] p-8 text-center text-sm text-[#756557]">
                                    No announcements yet.
                                </p>
                            ) : (
                                <div className="mt-5 space-y-3">
                                    {announcements.map((item) => (
                                        <article
                                            key={item.id}
                                            className="grid min-w-0 gap-4 rounded-xl border border-[#dfd1ba] bg-[#fffdf8] p-4 shadow-sm transition hover:border-[#b7b99d] hover:shadow-md sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center"
                                        >
                                            <div className="min-w-0">
                                                <div className="flex min-w-0 flex-wrap items-center gap-2">
                                                    <strong className="break-words text-base text-[#29251e]">{item.title}</strong>
                                                    <span className={`rounded-full px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide ${item.is_published ? "bg-green-100 text-green-900" : "bg-[#eee4d2] text-[#66543b]"}`}>
                                                    {item.is_published
                                                        ? "Published"
                                                        : "Draft"}
                                                    </span>
                                                </div>
                                                {item.body && <p className="mt-2 line-clamp-2 text-sm leading-5 text-[#756557]">{item.body}</p>}
                                                <p className="mt-2 text-[10px] font-semibold uppercase tracking-[1.4px] text-[#667650]">
                                                    {(item.type || "news").replaceAll("_", " ")}
                                                    {(item.published_at || item.created_at) && <span className="font-normal normal-case tracking-normal text-[#8a7b68]"> · {new Date(item.published_at || item.created_at).toLocaleDateString()}</span>}
                                                </p>
                                            </div>
                                            <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap sm:justify-end">
                                                <ActionButton
                                                    className="min-h-10 rounded-lg border border-[#d2c2a5] bg-[#fffaf1] px-3 py-2 text-sm font-semibold text-[#35442d] transition hover:border-[#9aa17f] hover:bg-[#f4ecdd] focus:outline-none focus:ring-2 focus:ring-[#71815a]"
                                                    onClick={() => {
                                                        setAnnouncementDraft(
                                                            item,
                                                        );
                                                        const images = Array.isArray(item.image_urls) && item.image_urls.length
                                                            ? item.image_urls
                                                            : item.image_url ? [item.image_url] : [];
                                                        setAnnouncementImageUrls(images);
                                                        setAnnouncementImageUrl("");
                                                        setAnnouncementEditorOpen(true);
                                                    }}
                                                >
                                                    Edit
                                                </ActionButton>
                                                <ActionButton
                                                    className={`min-h-10 rounded-lg border px-3 py-2 text-sm font-semibold transition focus:outline-none focus:ring-2 focus:ring-[#71815a] ${item.is_published ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100" : "border-[#536044] bg-[#35442d] text-white hover:bg-[#526344]"}`}
                                                    onClick={() =>
                                                        announcementAction(
                                                            item,
                                                            item.is_published
                                                                ? "unpublish"
                                                                : "publish",
                                                        )
                                                    }
                                                    busy={
                                                        busy[
                                                            `announcement-${item.is_published ? "unpublish" : "publish"}-${item.id}`
                                                        ]
                                                    }
                                                >
                                                    {item.is_published
                                                        ? "Unpublish"
                                                        : "Publish"}
                                                </ActionButton>
                                                <ActionButton
                                                    className="min-h-10 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm font-semibold text-red-800 transition hover:border-red-300 hover:bg-red-100 focus:outline-none focus:ring-2 focus:ring-red-300 disabled:opacity-60"
                                                    onClick={() =>
                                                        announcementAction(
                                                            item,
                                                            "delete",
                                                        )
                                                    }
                                                    busy={
                                                        busy[
                                                            `announcement-delete-${item.id}`
                                                        ]
                                                    }
                                                >
                                                    Delete
                                                </ActionButton>
                                            </div>
                                        </article>
                                    ))}
                                </div>
                            )}
                        </article>
                    </section>
                )}

                {screen === "menu" && (
                    <section className="mt-6 space-y-5 animate-fade-in">
                        <article className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-4 shadow-sm sm:p-6">
                            <div className="flex flex-wrap items-end justify-between gap-4">
                                <div>
                                    <p className="text-[10px] font-semibold uppercase tracking-[2px] text-[#667650]">
                                        Catalog manager
                                    </p>
                                    <h2 className="font-serif text-2xl sm:text-3xl">
                                        Products & menu
                                    </h2>
                                </div>
                                <label className="min-w-52 text-sm font-medium">
                                    Category
                                    <select
                                        className={field}
                                        value={categoryFilter}
                                        onChange={(e) =>
                                            setCategoryFilter(e.target.value)
                                        }
                                    >
                                        <option value="all">
                                            All categories
                                        </option>
                                        {categories.map((c) => (
                                            <option key={c.id} value={c.id}>
                                                {c.name}
                                            </option>
                                        ))}
                                    </select>
                                </label>
                                <label className="min-w-56 flex-1 text-sm font-medium">
                                    Find a product
                                    <div className="relative">
                                        <input
                                            type="search"
                                            className={`${field} pr-24`}
                                            value={productSearch}
                                            onChange={(e) =>
                                                setProductSearch(e.target.value)
                                            }
                                            placeholder="Search name or category"
                                        />
                                        {searchingCatalog && (
                                            <span role="status" className="absolute right-3 top-1/2 flex -translate-y-1/2 items-center gap-2 text-xs text-[#536137]">
                                                <Spinner /> Searching
                                            </span>
                                        )}
                                    </div>
                                </label>
                                <ActionButton
                                    onClick={() =>
                                        setProductDraft(
                                            blankProduct(
                                                categoryFilter === "all"
                                                    ? categories[0]?.id || ""
                                                    : categoryFilter,
                                            ),
                                        )
                                    }
                                >
                                    Add product
                                </ActionButton>
                            </div>
                        </article>
                        {productDraft && (
                            <AdminModal
                                label={productDraft.id ? "Edit product" : "Add product"}
                                onClose={() => setProductDraft(null)}
                            >
                                <ProductEditor
                                    draft={productDraft}
                                    setDraft={setProductDraft}
                                    categories={categories}
                                    sizes={sizes}
                                    previewUrl={previewUrl}
                                    previewValid={previewValid}
                                    saveProduct={saveProduct}
                                    busy={busy["product-save"]}
                                    auth={auth}
                                />
                            </AdminModal>
                        )}
                        {loading.menu || busy["load-menu"] ? (
                            <div
                                className="grid gap-4 md:grid-cols-2 xl:grid-cols-3"
                                aria-label="Loading products"
                                aria-busy="true"
                            >
                                {Array.from({ length: 6 }, (_, index) => (
                                    <div
                                        key={index}
                                        className="overflow-hidden rounded-xl border border-[#b9aa94] bg-[#fbf6ec]"
                                        aria-hidden="true"
                                    >
                                        <div className="h-40 animate-shimmer bg-[#e9decc]" />
                                        <div className="space-y-3 p-4">
                                            <div className="h-5 w-2/3 animate-shimmer bg-[#e9decc]" />
                                            <div className="h-4 w-1/3 animate-shimmer bg-[#e9decc]" />
                                            <div className="h-9 animate-shimmer bg-[#e9decc]" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        ) : visibleProducts.length === 0 ? (
                            <p className="rounded-xl border border-[#b9aa94] bg-[#fbf6ec] p-8 text-center text-sm text-[#756557]">
                                {productSearch || categoryFilter !== "all"
                                    ? "No products match your search and category."
                                    : "No products yet."}
                            </p>
                        ) : (
                            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                                {visibleProducts.map((product) => {
                                    const prices = (product.variants || []).map(
                                        (v) => Number(v.price),
                                    );
                                    return (
                                        <article
                                            key={product.id}
                                            className="overflow-hidden rounded-xl border border-[#b9aa94] bg-[#fbf6ec] shadow-sm transition duration-200 hover:-translate-y-1 hover:shadow-lg"
                                        >
                                            <div className="relative h-40 bg-[#e9decc]">
                                                {product.image_url ? (
                                                    <img
                                                        src={product.image_url}
                                                        alt={product.name}
                                                        className="h-full w-full object-cover"
                                                        onError={(e) => {
                                                            e.currentTarget.style.display =
                                                                "none";
                                                        }}
                                                    />
                                                ) : (
                                                    <div className="grid h-full place-items-center text-sm text-[#756557]">
                                                        No product image
                                                    </div>
                                                )}
                                            </div>
                                            <div className="p-4">
                                                <div className="flex items-start justify-between gap-3">
                                                    <div>
                                                        <span className="inline-flex rounded-full bg-[#e9decc] px-2.5 py-1 text-xs font-medium text-[#35442d]">
                                                            {product.category
                                                                ?.name ||
                                                                "Uncategorized"}
                                                        </span>
                                                        <h3 className="mt-2 font-serif text-xl">
                                                            {product.name}
                                                        </h3>
                                                        <p className="mt-1 text-xs text-[#756557]">
                                                            {prices.length
                                                                ? `${money(Math.min(...prices))} – ${money(Math.max(...prices))}`
                                                                : "No variants"}
                                                        </p>
                                                    </div>
                                                    <span
                                                        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${product.is_available ? "bg-green-100 text-green-900" : "bg-stone-200 text-stone-800"}`}
                                                    >
                                                        {product.is_available
                                                            ? "Available"
                                                            : "Hidden"}
                                                    </span>
                                                </div>
                                                <div className="mt-3 space-y-2">
                                                    {product.variants?.map(
                                                        (v) => (
                                                            <div
                                                                key={v.id}
                                                                className="flex justify-between border-t border-[#b9aa94]/50 pt-2 text-xs"
                                                            >
                                                                <span>
                                                                    {
                                                                        v.size
                                                                            ?.name
                                                                    }{" "}
                                                                    ·{" "}
                                                                    {
                                                                        v.temperature
                                                                    }
                                                                </span>
                                                                <span>
                                                                    {money(
                                                                        v.price,
                                                                    )}
                                                                    {!v.is_available &&
                                                                        " · unavailable"}
                                                                </span>
                                                            </div>
                                                        ),
                                                    )}
                                                </div>
                                                <div className="mt-4 flex flex-wrap gap-2">
                                                    <ActionButton
                                                        className={secondary}
                                                        onClick={() =>
                                                            setProductDraft({
                                                                ...product,
                                                                category_id:
                                                                    String(
                                                                        product.category_id,
                                                                    ),
                                                                variants:
                                                                    product.variants.map(
                                                                        (
                                                                            v,
                                                                        ) => ({
                                                                            size_id:
                                                                                String(
                                                                                    v.size_id,
                                                                                ),
                                                                            temperature:
                                                                                v.temperature,
                                                                            price: String(
                                                                                v.price,
                                                                            ),
                                                                            is_available:
                                                                                Boolean(
                                                                                    v.is_available,
                                                                                ),
                                                                        }),
                                                                    ),
                                                            })
                                                        }
                                                    >
                                                        Edit
                                                    </ActionButton>
                                                    <ActionButton
                                                        className={secondary}
                                                        onClick={() =>
                                                            toggleProduct(
                                                                product,
                                                            )
                                                        }
                                                        busy={
                                                            busy[
                                                                `product-toggle-${product.id}`
                                                            ]
                                                        }
                                                    >
                                                        {product.is_available
                                                            ? "Hide"
                                                            : "Show"}
                                                    </ActionButton>
                                                    <ActionButton
                                                        className="min-h-10 rounded border border-red-300 px-3 py-2 text-sm text-red-800 hover:bg-red-50 disabled:opacity-60"
                                                        onClick={() =>
                                                            deleteProduct(
                                                                product,
                                                            )
                                                        }
                                                        busy={
                                                            busy[
                                                                `product-delete-${product.id}`
                                                            ]
                                                        }
                                                    >
                                                        Delete
                                                    </ActionButton>
                                                </div>
                                            </div>
                                        </article>
                                    );
                                })}
                            </div>
                        )}
                    </section>
                )}
            </div>
            {historyDetail && (
                <HistoryOrderDialog
                    order={historyDetail}
                    onClose={() => setHistoryDetail(null)}
                />
            )}
        </main>
    );
}

function HistoryOrderDialog({ order, onClose }) {
    useEffect(() => {
        const closeOnEscape = (event) => {
            if (event.key === "Escape") onClose();
        };
        window.addEventListener("keydown", closeOnEscape);
        return () => window.removeEventListener("keydown", closeOnEscape);
    }, [onClose]);

    return (
        <div
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm animate-fade-in sm:p-6"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onClose();
            }}
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-labelledby="history-order-title"
                className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-[#b9aa94] bg-[#fbf6ec] p-5 shadow-2xl sm:p-7"
            >
                <div className="flex items-start justify-between gap-4 border-b border-[#b9aa94]/60 pb-4">
                    <div>
                        <p className="text-xs font-semibold uppercase tracking-[1.5px] text-[#667650]">
                            Archived order · {formatOrderTicket(order)}
                        </p>
                        <h2
                            id="history-order-title"
                            className="mt-1 font-serif text-2xl sm:text-3xl"
                        >
                            Order details
                        </h2>
                    </div>
                    <div className="flex items-center gap-3">
                        <StatusBadge status={order.status} />
                        <button
                            type="button"
                            autoFocus
                            onClick={onClose}
                            aria-label="Close order details"
                            className="grid h-10 w-10 place-items-center rounded-full text-xl text-[#35442d] transition hover:bg-[#e9decc] focus:outline-none focus:ring-2 focus:ring-[#71815a]"
                        >
                            ×
                        </button>
                    </div>
                </div>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-xl bg-white/70 p-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-[#667650]">
                            Customer
                        </h3>
                        <p className="mt-2 font-semibold">
                            {order.customer_name}
                        </p>
                        <p className="mt-1 text-sm text-[#756557]">
                            {order.customer_phone || "No phone provided"}
                        </p>
                        <p className="mt-1 text-sm capitalize text-[#756557]">
                            {order.order_type.replaceAll("_", " ")}
                        </p>
                    </div>
                    <div className="rounded-xl bg-white/70 p-4">
                        <h3 className="text-xs font-semibold uppercase tracking-wide text-[#667650]">
                            Order information
                        </h3>
                        <p className="mt-1 text-sm text-[#756557]">
                            Placed {new Date(order.created_at).toLocaleString()}
                        </p>
                        <p className="mt-1 text-sm text-[#756557]">
                            Order notes: {order.notes || "None"}
                        </p>
                    </div>
                </div>
                <div className="mt-5">
                    <h3 className="font-serif text-xl">Items ordered</h3>
                    {order.items?.length ? (
                        <ul className="mt-2 divide-y divide-[#b9aa94]/50 rounded-xl border border-[#b9aa94]/60 bg-white/60 px-4">
                            {order.items.map((item, index) => (
                                <li key={index} className="py-3">
                                    <div className="flex justify-between gap-4 text-sm">
                                        <span className="font-medium">
                                            {item.quantity} ×{" "}
                                            {item.product_name}{" "}
                                            {item.size_label}{" "}
                                            {item.temperature !== "none" &&
                                                `· ${item.temperature}`}
                                        </span>
                                        <strong>
                                            {money(item.line_total)}
                                        </strong>
                                    </div>
                                    <p className="mt-1 text-xs text-[#756557]">
                                        {money(item.unit_price)} each
                                        {item.notes
                                            ? ` · Note: ${item.notes}`
                                            : ""}
                                    </p>
                                    {item.addons?.map((addon, addonIndex) => (
                                        <p
                                            key={addonIndex}
                                            className="mt-1 pl-3 text-xs text-[#756557]"
                                        >
                                            + {addon.quantity} ×{" "}
                                            {addon.addon_name} (
                                            {money(addon.price)} each)
                                        </p>
                                    ))}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p className="mt-2 rounded-lg bg-white/60 p-4 text-sm text-[#756557]">
                            No item details available.
                        </p>
                    )}
                </div>
                <div className="mt-4 space-y-1 border-t border-[#b9aa94] pt-4 text-right text-sm">
                    <p className="text-[#756557]">
                        Subtotal {money(order.subtotal)}
                    </p>
                    <p className="text-[#756557]">
                        Discount {money(order.discount_amount)}
                    </p>
                    <p className="text-xl font-bold">
                        Total {money(order.total)}
                    </p>
                </div>
            </section>
        </div>
    );
}

function AdminModal({ children, label, onClose }) {
    const onCloseRef = useRef(onClose);
    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = "hidden";
        const closeOnEscape = (event) => {
            if (event.key === "Escape") onCloseRef.current();
        };
        window.addEventListener("keydown", closeOnEscape);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.removeEventListener("keydown", closeOnEscape);
        };
    }, []);

    return createPortal(
        <div
            className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm animate-fade-in sm:p-6"
            onMouseDown={(event) => {
                if (event.target === event.currentTarget) onCloseRef.current();
            }}
        >
            <section
                role="dialog"
                aria-modal="true"
                aria-label={label}
                className="max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-xl border border-[#b9aa94] bg-[#fbf6ec] shadow-2xl"
            >
                {children}
            </section>
        </div>,
        document.body,
    );
}

function ProductEditor({
    draft,
    setDraft,
    categories,
    sizes,
    previewUrl,
    previewValid,
    saveProduct,
    busy,
    auth,
}) {
    const update = (key, value) =>
        setDraft((current) => ({ ...current, [key]: value }));
    const variantUpdate = (index, key, value) =>
        setDraft((current) => ({
            ...current,
            variants: current.variants.map((variant, i) =>
                i === index ? { ...variant, [key]: value } : variant,
            ),
        }));
    return (
        <form
            onSubmit={saveProduct}
            className="rounded-xl bg-[#fbf6ec] p-5 sm:p-7"
        >
            <div className="flex items-center justify-between gap-3">
                <h3 className="font-serif text-2xl">
                    {draft.id ? "Edit product" : "Add product"}
                </h3>
                <ActionButton
                    type="button"
                    className={secondary}
                    onClick={() => setDraft(null)}
                >
                    Close
                </ActionButton>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-2">
                <label className="text-sm font-medium">
                    Category
                    <select
                        required
                        className={field}
                        value={draft.category_id}
                        onChange={(e) => update("category_id", e.target.value)}
                    >
                        <option value="">Choose category</option>
                        {categories.map((c) => (
                            <option key={c.id} value={c.id}>
                                {c.name}
                            </option>
                        ))}
                    </select>
                </label>
                <label className="text-sm font-medium">
                    Product name
                    <input
                        required
                        maxLength="120"
                        className={field}
                        value={draft.name}
                        onChange={(e) => update("name", e.target.value)}
                    />
                </label>
                <label className="text-sm font-medium md:col-span-2">
                    Description
                    <textarea
                        className={`${field} min-h-20`}
                        value={draft.description || ""}
                        onChange={(e) => update("description", e.target.value)}
                    />
                </label>
                <div className="md:col-span-2">
                    <CloudinaryImageUpload
                        auth={auth}
                        kind="products"
                        onUploaded={(url) => update("image_url", url)}
                    />
                    <label className="mt-3 block text-sm font-medium">
                        Image URL
                        <input
                            type="url"
                            className={field}
                            value={draft.image_url || ""}
                            onChange={(e) =>
                                update("image_url", e.target.value)
                            }
                            placeholder="https://res.cloudinary.com/..."
                        />
                        {!previewValid && (
                            <span className="mt-1 block text-xs text-red-800">
                                Enter a valid HTTPS URL.
                            </span>
                        )}
                        <ImagePreview
                            url={previewUrl && previewValid ? previewUrl : ""}
                            alt="Product preview"
                        />
                    </label>
                </div>
                <label className="flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={Boolean(draft.is_available)}
                        onChange={(e) =>
                            update("is_available", e.target.checked)
                        }
                    />
                    Available for sale
                </label>
                <label className="flex items-center gap-2 text-sm">
                    <input
                        type="checkbox"
                        checked={Boolean(draft.is_featured)}
                        onChange={(e) =>
                            update("is_featured", e.target.checked)
                        }
                    />
                    Featured product
                </label>
            </div>
            <div className="mt-6">
                <div className="flex items-center justify-between">
                    <h4 className="font-serif text-xl">Variants</h4>
                    <ActionButton
                        type="button"
                        className={secondary}
                        onClick={() =>
                            update("variants", [
                                ...draft.variants,
                                {
                                    size_id: "",
                                    temperature: "none",
                                    price: "",
                                    is_available: true,
                                },
                            ])
                        }
                    >
                        Add variant
                    </ActionButton>
                </div>
                <div className="mt-3 space-y-3">
                    {draft.variants.map((v, index) => (
                        <div
                            key={index}
                            className="grid gap-2 rounded-lg border border-[#b9aa94] bg-white/60 p-3 sm:grid-cols-2 lg:grid-cols-[1fr_0.8fr_1fr_auto_auto]"
                        >
                            <label className="text-xs font-medium">
                                Size
                                <select
                                    required
                                    className={field}
                                    value={v.size_id}
                                    onChange={(e) =>
                                        variantUpdate(
                                            index,
                                            "size_id",
                                            e.target.value,
                                        )
                                    }
                                >
                                    <option value="">Choose size</option>
                                    {sizes.map((size) => (
                                        <option key={size.id} value={size.id}>
                                            {size.name}
                                        </option>
                                    ))}
                                </select>
                            </label>
                            <label className="text-xs font-medium">
                                Temperature
                                <select
                                    required
                                    className={field}
                                    value={v.temperature}
                                    onChange={(e) =>
                                        variantUpdate(
                                            index,
                                            "temperature",
                                            e.target.value,
                                        )
                                    }
                                >
                                    <option value="none">None</option>
                                    <option value="hot">Hot</option>
                                    <option value="iced">Iced</option>
                                </select>
                            </label>
                            <label className="text-xs font-medium">
                                Price
                                <input
                                    required
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    className={field}
                                    value={v.price}
                                    onChange={(e) =>
                                        variantUpdate(
                                            index,
                                            "price",
                                            e.target.value,
                                        )
                                    }
                                />
                            </label>
                            <label className="flex items-center gap-2 text-xs">
                                <input
                                    type="checkbox"
                                    checked={Boolean(v.is_available)}
                                    onChange={(e) =>
                                        variantUpdate(
                                            index,
                                            "is_available",
                                            e.target.checked,
                                        )
                                    }
                                />
                                Available
                            </label>
                            <ActionButton
                                type="button"
                                className="min-h-9 self-end rounded border border-red-300 px-3 text-xs text-red-800 disabled:opacity-50"
                                disabled={draft.variants.length === 1}
                                onClick={() =>
                                    update(
                                        "variants",
                                        draft.variants.filter(
                                            (_, i) => i !== index,
                                        ),
                                    )
                                }
                            >
                                Remove
                            </ActionButton>
                        </div>
                    ))}
                </div>
                <p className="mt-2 text-xs text-[#756557]">
                    Use none for food and S/M/L sizes. The API checks duplicate
                    size and temperature pairs.
                </p>
            </div>
            <ActionButton
                type="submit"
                busy={busy}
                busyText="Saving…"
                className={`${primary} mt-5`}
                disabled={!previewValid}
            >
                {draft.id ? "Save product" : "Create product"}
            </ActionButton>
        </form>
    );
}
