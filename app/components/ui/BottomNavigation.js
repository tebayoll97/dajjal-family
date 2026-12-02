export function BottomNavigation({ items = [], centerAction, ariaLabel = "Bottom navigation", fixed = false, variant = "default", className = "" }) {
  const visibleItems = Array.isArray(items) ? items.slice(0, 4) : [];
  const destinations = [...visibleItems];
  if (centerAction && destinations.length < 5) destinations.splice(Math.min(2, destinations.length), 0, { ...centerAction, key: centerAction.key || "center-action" });
  const renderItem = (item) => (
    <button key={item.key || item.label} type="button" className="ui-bottom-navigation-item"
      onClick={item.onClick} aria-label={item.label}
      aria-current={item.active ? "page" : undefined} aria-pressed={Boolean(item.active)} disabled={Boolean(item.disabled)}>
      <span className="ui-bottom-navigation-icon" aria-hidden="true">{item.icon}</span>
      <span className="ui-bottom-navigation-label">{item.label}</span>
    </button>
  );
  return (
    <nav className={["ui-bottom-navigation", fixed ? "is-fixed" : "", variant === "equal" ? "is-equal" : "", className].filter(Boolean).join(" ")} aria-label={ariaLabel}
      style={{ "--df-bottom-nav-items": Math.max(1, destinations.length) }}>
      {destinations.map(renderItem)}
    </nav>
  );
}
