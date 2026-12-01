import { useEffect } from "react";
import { AlertTriangle, X } from "lucide-react";
import { usePrinterStore } from "../store/printer-store.ts";

const AUTO_DISMISS_MS = 10_000;

export function PrintErrorToast() {
  const error = usePrinterStore((s) => s.printError);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => usePrinterStore.getState().setPrintError(null), AUTO_DISMISS_MS);
    return () => clearTimeout(t);
  }, [error]);

  if (!error) return null;

  return (
    <div
      role="alert"
      className="absolute top-20 right-3 z-50 w-[360px] max-w-[calc(100vw-24px)] rounded-xl bg-ink-850/95 backdrop-blur-sm border border-red-400/30 shadow-panel flex items-start gap-3 px-4 py-3"
    >
      <AlertTriangle size={18} className="text-red-400 shrink-0 mt-0.5" />
      <div className="flex-1 min-w-0">
        <div className="text-ui-base text-ink-50 font-semibold">Print failed</div>
        <div className="text-ui-sm text-ink-300 mt-0.5 break-words">{error}</div>
      </div>
      <button
        onClick={() => usePrinterStore.getState().setPrintError(null)}
        className="text-ink-400 hover:text-ink-100"
        aria-label="Dismiss"
      >
        <X size={16} />
      </button>
    </div>
  );
}
