export interface ToastAction {
  label: string;
  onClick: () => void;
}

export interface ToastItem {
  id: string;
  title: string;
  body?: string;
  tone?: "default" | "success" | "warning";
  action?: ToastAction;
}

export function ToastStack({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}) {
  if (!toasts.length) return null;

  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="true">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast-card toast-card-${toast.tone ?? "default"}`}>
          <div className="toast-copy">
            <strong>{toast.title}</strong>
            {toast.body ? <div>{toast.body}</div> : null}
          </div>
          <div className="toast-actions">
            {toast.action ? (
              <button
                type="button"
                className="toast-action-button"
                onClick={() => {
                  toast.action?.onClick();
                  onDismiss(toast.id);
                }}
              >
                {toast.action.label}
              </button>
            ) : null}
            <button type="button" className="toast-close-button" onClick={() => onDismiss(toast.id)}>
              Dismiss
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
