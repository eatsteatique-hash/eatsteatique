import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";

export function ActionButton({
    busy,
    busyText = "Working…",
    children,
    className = "inline-flex min-h-11 items-center justify-center gap-2 rounded bg-[#35442d] px-4 py-2 text-sm font-semibold text-white transition hover:bg-[#526344] focus:outline-none focus:ring-2 focus:ring-[#71815a] focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60",
    ...props
}) {
    return (
        <button {...props} disabled={busy || props.disabled} className={`${className} focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#71815a] focus-visible:ring-offset-2`}>
            {busy && <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />}
            {busy ? busyText : children}
        </button>
    );
}

export function AdminModal({ children, label, onClose, className = "max-h-[92dvh] w-full max-w-3xl overflow-y-auto rounded-xl border border-[#b9aa94] bg-[#fbf6ec] shadow-2xl" }) {
    const onCloseRef = useRef(onClose);
    const dialogRef = useRef(null);
    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        const previousOverflow = document.body.style.overflow;
        const previousFocus = document.activeElement;
        document.body.style.overflow = "hidden";
        const closeOnEscape = (event) => {
            if (event.key === "Escape") {
                event.preventDefault();
                onCloseRef.current?.();
            }
            if (event.key === "Tab") {
                const focusable = dialogRef.current?.querySelectorAll('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
                if (!focusable?.length) {
                    event.preventDefault();
                    dialogRef.current?.focus();
                    return;
                }
                const first = focusable[0];
                const last = focusable[focusable.length - 1];
                if (event.shiftKey && document.activeElement === first) {
                    event.preventDefault();
                    last.focus();
                } else if (!event.shiftKey && document.activeElement === last) {
                    event.preventDefault();
                    first.focus();
                }
            }
        };
        const focusTimer = window.requestAnimationFrame(() => {
            const first = dialogRef.current?.querySelector('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])');
            (first || dialogRef.current)?.focus();
        });
        window.addEventListener("keydown", closeOnEscape);
        return () => {
            document.body.style.overflow = previousOverflow;
            window.cancelAnimationFrame(focusTimer);
            window.removeEventListener("keydown", closeOnEscape);
            if (previousFocus instanceof HTMLElement) previousFocus.focus();
        };
    }, []);

    return createPortal(
        <div className="fixed inset-0 z-[1000] flex items-center justify-center bg-black/55 p-3 backdrop-blur-sm animate-fade-in sm:p-6" onMouseDown={(event) => {
            if (event.target === event.currentTarget) onCloseRef.current?.();
        }}>
            <section ref={dialogRef} tabIndex={-1} role="dialog" aria-modal="true" aria-label={label} className={`${className} focus:outline-none`}>
                {children}
            </section>
        </div>,
        document.body,
    );
}
