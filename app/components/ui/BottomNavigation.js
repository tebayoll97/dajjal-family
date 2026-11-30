export function BottomNavigation({ items = [], centerAction, ariaLabel = "Bottom navigation", fixed = false, variant = "default", className = "" }) {
  const visibleItems = Array.isArray(items) ? items.slice(0, 4) : [];
  const threeItemLayout = Boolean(centerAction) && visibleItems.length === 2;
  const equalLayout = variant === "equal" && !centerAction && visibleItems.length === 3;
  const renderItem = (item) => (
    <button key={item.key || item.label} type="button" className="ui-bottom-navigation-item"
      onClick={item.onClick} aria-label={item.label}
      aria-current={item.active ? "page" : undefined} aria-pressed={Boolean(item.active)}>
      <span className="ui-bottom-navigation-icon" aria-hidden="true">{item.icon}</span>
      <span className="ui-bottom-navigation-label">{item.label}</span>
    </button>
  );
  const renderCenter = () => centerAction ? (
    <button type="button" className="ui-bottom-navigation-center" onClick={centerAction.onClick}
      aria-label={centerAction.label} aria-pressed={Boolean(centerAction.active)} disabled={Boolean(centerAction.disabled)}>
      <span aria-hidden="true">{centerAction.icon}</span>
      <span className="ui-bottom-navigation-center-label">{centerAction.label}</span>
    </button>
  ) : null;
  return (
    <nav className={["ui-bottom-navigation", fixed ? "is-fixed" : "", threeItemLayout ? "is-three-item" : "", equalLayout ? "is-equal" : "", className].filter(Boolean).join(" ")} aria-label={ariaLabel}>
      {threeItemLayout ? <>{renderItem(visibleItems[0])}{renderCenter()}{renderItem(visibleItems[1])}</> : <>
        {visibleItems.slice(0, 2).map(renderItem)}
        {renderCenter()}
        {visibleItems.slice(2).map(renderItem)}
      </>}
    </nav>
  );
}
