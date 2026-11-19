const API_URL = (import.meta.env.VITE_API_URL || "/api").replace(/\/$/, "");

export async function api(path, options = {}) {
    const headers = { Accept: "application/json", ...options.headers };
    if (!(typeof FormData !== "undefined" && options.body instanceof FormData)) {
        headers["Content-Type"] = "application/json";
    }
    const response = await fetch(`${API_URL}${path}`, {
        ...options,
        headers,
    });
    const body = response.status === 204 ? null : await response.json();
    if (!response.ok) {
        if (response.status === 401 && path.startsWith("/admin/")) {
            localStorage.removeItem("coffee-admin-token");
            window.location.assign("/admin");
        }
        const error = new Error(body?.message || "The request could not be completed.");
        error.status = response.status;
        error.errors = body?.errors || {};
        error.reason = body?.reason || null;
        throw error;
    }
    return body;
}
