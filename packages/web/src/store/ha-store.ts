import { useMemo } from "react";
import { create } from "zustand";
import {
  FALLBACK_PRINTERS,
  getDiscoveredPrinters,
  getGatewayIp,
  type GatewayPrinter,
  type HassLike,
} from "@thermoprint/core/ha-gateway";

/**
 * Home Assistant context, set when the editor runs as a Home Assistant panel
 * (see ha-panel.tsx). `hass` stays null in the standalone web app.
 */
interface HaState {
  hass: HassLike | null;
  /** HA's "narrow" flag: the sidebar is hidden and needs a menu button. */
  narrow: boolean;
  /** Opens HA's sidebar; set by the panel element. */
  toggleMenu: (() => void) | null;
}

export const useHaStore = create<HaState>(() => ({
  hass: null,
  narrow: false,
  toggleMenu: null,
}));

export function getHass(): HassLike | null {
  return useHaStore.getState().hass;
}

/** localStorage key shared with the Lovelace card, so both default to the same printer. */
const SELECTED_PRINTER_KEY = "thermoprint_selected_printer";

export function loadSelectedGatewayPrinter(): string | null {
  try {
    return localStorage.getItem(SELECTED_PRINTER_KEY);
  } catch {
    return null;
  }
}

export function saveSelectedGatewayPrinter(mac: string): void {
  try {
    localStorage.setItem(SELECTED_PRINTER_KEY, mac);
  } catch {
    // storage unavailable: selection just isn't remembered
  }
}

export interface GatewayPrinterOption extends GatewayPrinter {
  /** Seen in the gateway's most recent scan. */
  online: boolean;
}

/**
 * Printers to offer: the gateway's last scan results, then the known fallback
 * printers and the last-used printer if the scan did not include them.
 */
export function useGatewayPrinters(): GatewayPrinterOption[] {
  // `hass` changes on every HA state update; select a string so we only
  // re-render when the discovered printer list itself changes.
  const discoveredJson = useHaStore((s) => JSON.stringify(getDiscoveredPrinters(s.hass ?? undefined)));
  return useMemo(() => {
    const discovered = JSON.parse(discoveredJson) as GatewayPrinter[];
    const options: GatewayPrinterOption[] = discovered.map((p) => ({ ...p, online: true }));
    const seen = new Set(options.map((p) => p.mac));
    const extra = [...FALLBACK_PRINTERS];
    const saved = loadSelectedGatewayPrinter();
    if (saved && !extra.some((p) => p.mac === saved)) extra.push({ name: "Last used", mac: saved });
    for (const p of extra) {
      if (!seen.has(p.mac)) options.push({ ...p, online: false });
    }
    return options;
  }, [discoveredJson]);
}

export function useGatewayIp(): string | null {
  return useHaStore((s) => getGatewayIp(s.hass ?? undefined));
}
