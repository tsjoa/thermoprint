import { usePrinterStore } from "../store/printer-store.ts";

/** Record a failed print so PrintErrorToast can show it. */
export function reportPrintError(err: unknown): void {
  let message: string;
  if (err instanceof Error) message = err.message;
  else if (typeof err === "object" && err !== null && "message" in err) message = String(err.message);
  else message = String(err);
  usePrinterStore.getState().setPrintError(message || "Unknown error");
}
