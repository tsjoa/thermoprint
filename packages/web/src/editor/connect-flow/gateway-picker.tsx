import { useEffect, useRef, useState } from "react";
import { Loader2, Printer, RefreshCw } from "lucide-react";
import { gatewayScanPrinters, gatewaySetTargetPrinter } from "@thermoprint/core/ha-gateway";
import {
  getHass,
  loadSelectedGatewayPrinter,
  saveSelectedGatewayPrinter,
  useGatewayIp,
  useGatewayPrinters,
  type GatewayPrinterOption,
} from "../../store/ha-store.ts";
import { usePrinterStore } from "../../store/printer-store.ts";

/** How long the gateway scans before its "discovered printers" sensor updates. */
const SCAN_MS = 3500;
const MAC_RE = /^([0-9A-F]{2}:){5}[0-9A-F]{2}$/;

function errorMessage(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === "object" && err !== null && "message" in err) return String(err.message);
  return String(err);
}

/**
 * Printer list for the Home Assistant panel: printers the ESPHome BLE gateway
 * has discovered, a Scan button, and a custom MAC field. Choosing a printer
 * points the gateway at it and marks the editor connected.
 */
export function GatewayPicker() {
  const printers = useGatewayPrinters();
  const gatewayIp = useGatewayIp();
  const [scanning, setScanning] = useState(false);
  const [busyMac, setBusyMac] = useState<string | null>(null);
  const [customMac, setCustomMac] = useState("");
  const [error, setError] = useState<string | null>(null);
  const scanTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastUsed = loadSelectedGatewayPrinter();

  useEffect(() => () => {
    if (scanTimer.current) clearTimeout(scanTimer.current);
  }, []);

  const scan = async () => {
    const hass = getHass();
    if (!hass) return;
    setError(null);
    setScanning(true);
    try {
      await gatewayScanPrinters(hass);
    } catch (err) {
      setError(`Scan failed: ${errorMessage(err)}`);
      setScanning(false);
      return;
    }
    // Results arrive through the gateway's sensor, which updates `hass`
    scanTimer.current = setTimeout(() => setScanning(false), SCAN_MS);
  };

  const choose = async (printer: Pick<GatewayPrinterOption, "mac" | "name" | "rssi">) => {
    const hass = getHass();
    if (!hass) return;
    setError(null);
    setBusyMac(printer.mac);
    try {
      await gatewaySetTargetPrinter(hass, printer.mac);
      saveSelectedGatewayPrinter(printer.mac);
      const store = usePrinterStore.getState();
      store.setConnectionMode("gateway");
      store.setError(null);
      store.setPeripheral({
        id: printer.mac,
        name: printer.name || printer.mac,
        rssi: printer.rssi ?? 0,
        serviceUuids: [],
      });
      store.setConnected(true);
    } catch (err) {
      setError(`Could not select printer: ${errorMessage(err)}`);
    } finally {
      setBusyMac(null);
    }
  };

  const chooseCustom = () => {
    const mac = customMac.trim().toUpperCase();
    if (!MAC_RE.test(mac)) {
      setError("Enter a MAC address like 5E:55:09:26:72:D3");
      return;
    }
    void choose({ mac, name: mac });
  };

  return (
    <div className="px-5 pb-4">
      <div className="rounded-lg border border-white/5 bg-ink-800/50 overflow-hidden">
        <div className="flex items-center justify-between px-3 h-9 border-b border-white/5">
          <div className="flex items-center gap-2 text-ui-sm font-mono uppercase tracking-wider text-ink-300">
            <span className={`w-1.5 h-1.5 rounded-full ${gatewayIp !== null ? "bg-emerald-400" : "bg-ink-500"}`} />
            {gatewayIp !== null ? `Gateway ${gatewayIp || "online"}` : "Gateway"}
          </div>
          <button
            onClick={scan}
            disabled={scanning}
            className="flex items-center gap-1.5 h-6 px-2 rounded-md bg-ink-800 border border-white/5 text-ui-xs text-ink-200 hover:bg-ink-750 disabled:opacity-60"
          >
            {scanning ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
            {scanning ? "Scanning…" : "Scan"}
          </button>
        </div>
        <ul className="max-h-64 overflow-y-auto divide-y divide-white/5">
          {printers.map((p) => (
            <li key={p.mac}>
              <button
                onClick={() => void choose(p)}
                disabled={busyMac !== null}
                className="w-full flex items-center gap-3 px-3 py-2.5 text-left hover:bg-ink-750 disabled:opacity-60"
              >
                <Printer size={16} className={p.online ? "text-accent" : "text-ink-500"} />
                <div className="flex-1 min-w-0">
                  <div className="text-ui-base text-ink-100 truncate">
                    {p.name}
                    {p.mac === lastUsed && <span className="ml-2 text-ui-xs text-ink-400">last used</span>}
                  </div>
                  <div className="text-ui-xs font-mono text-ink-400">
                    {p.mac}
                    {p.online ? (p.rssi ? ` · ${p.rssi} dBm` : "") : " · not seen in last scan"}
                  </div>
                </div>
                {busyMac === p.mac && <Loader2 size={14} className="animate-spin text-accent" />}
              </button>
            </li>
          ))}
        </ul>
        <div className="flex items-center gap-2 px-3 py-2 border-t border-white/5">
          <input
            value={customMac}
            onChange={(e) => setCustomMac(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") chooseCustom();
            }}
            placeholder="Other printer MAC, e.g. 5E:55:09:26:72:D3"
            className="flex-1 min-w-0 h-7 px-2 rounded-md bg-ink-900 border border-white/5 text-ui-sm font-mono text-ink-100 placeholder:text-ink-500"
          />
          <button
            onClick={chooseCustom}
            disabled={busyMac !== null || !customMac.trim()}
            className="h-7 px-3 rounded-md bg-ink-800 border border-white/5 text-ui-sm text-ink-200 hover:bg-ink-750 disabled:opacity-60"
          >
            Use
          </button>
        </div>
      </div>
      {error && <div className="mt-3 text-ui-sm text-red-300">{error}</div>}
      <div className="mt-3 text-ui-xs text-ink-500">
        Prints are sent through the ESPHome BLE gateway, the same one the label card uses.
      </div>
    </div>
  );
}
