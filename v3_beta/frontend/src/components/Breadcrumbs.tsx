interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
  current?: boolean;
}

export function Breadcrumbs({ items }: { items: BreadcrumbItem[] }) {
  return (
    <nav className="breadcrumbs" aria-label="Breadcrumb">
      {items.map((item, index) => (
        <span key={`${item.label}-${index}`} className="breadcrumb-item">
          {item.onClick && !item.current ? (
            <button type="button" className="breadcrumb-button" onClick={item.onClick}>
              {item.label}
            </button>
          ) : (
            <span className={`breadcrumb-current ${item.current ? "active" : ""}`}>{item.label}</span>
          )}
          {index < items.length - 1 ? <span className="breadcrumb-separator">/</span> : null}
        </span>
      ))}
    </nav>
  );
}
