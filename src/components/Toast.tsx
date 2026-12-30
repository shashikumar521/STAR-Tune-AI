interface ToastProps {
  message: string | null;
}

export function Toast({message}: ToastProps) {
  if (!message) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-20 lg:bottom-6 right-4 lg:right-6 z-50 px-4 py-2.5 rounded-lg bg-sidebar text-sidebar-ink text-[13px] font-semibold shadow-lg border border-sidebar-border"
    >
      {message}
    </div>
  );
}
