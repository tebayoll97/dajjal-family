export function notifyStore(message, type = "success") {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent("df-store-toast", { detail: { message, type } }));
}
