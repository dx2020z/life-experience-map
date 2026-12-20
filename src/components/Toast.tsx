import { useUiStore } from '../state/uiStore';

export function Toasts() {
  const toasts = useUiStore((s) => s.toasts);
  const removeToast = useUiStore((s) => s.removeToast);
  if (toasts.length === 0) return null;
  return (
    <div className="toast-wrap" role="status" aria-live="polite">
      {toasts.map((t) => (
        <button
          key={t.id}
          className={`toast toast--${t.kind === 'info' ? 'info' : t.kind}`}
          onClick={() => removeToast(t.id)}
          title="点击关闭"
        >
          {t.text}
        </button>
      ))}
    </div>
  );
}
