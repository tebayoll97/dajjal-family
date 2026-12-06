const TOAST_TYPES = new Set(["success", "error", "warning", "info"]);

export function notifyStore(message, type = "success", options = {}) {
  if (typeof window === "undefined") return false;
  const text = typeof message === "string" ? message.trim() : String(message ?? "").trim();
  if (!text) return false;
  const safeType = TOAST_TYPES.has(type) ? type : "success";
  const duration = Number.isFinite(options.duration) ? Math.min(12000, Math.max(1500, options.duration)) : 2000;
  const link = options.link && typeof options.link.href === "string" && options.link.href.startsWith("/")
    ? { href: options.link.href, label: String(options.link.label || "Lihat pesanan").trim() }
    : null;
  window.dispatchEvent(new CustomEvent("df-store-toast", { detail: { message: text, type: safeType, duration, link } }));
  return true;
}

export function clearStoreToast() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event("df-store-toast-clear"));
}
