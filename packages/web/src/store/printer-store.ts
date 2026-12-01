import { create } from "zustand";
import type { BlePeripheral, PrinterStatus } from "@thermoprint/core";
import { getDevice } from "@thermoprint/core";
import type { PrintSettings } from "./types.ts";
import { useEditorStore } from "./editor-store.ts";
import { mmToPx } from "../utils/px-mm.ts";

/** bluetooth: Web Bluetooth; proxy: local `thermoprint serve`; gateway: ESPHome BLE gateway via Home Assistant */
export type ConnectionMode = "bluetooth" | "proxy" | "gateway";

interface PrinterState {
  connectionMode: ConnectionMode;
  peripheral: BlePeripheral | null;
  isConnected: boolean;
  isConnecting: boolean;
  isScanning: boolean;
  isPrinting: boolean;
  status: PrinterStatus | null;
  battery: number;
  printProgress: { bytesSent: number; totalBytes: number } | null;
  error: string | null;
  /** Last print failure, shown by PrintErrorToast. */
  printError: string | null;

  modelId: string | null;
  autoDetectedModelId: string | null;
  deviceModel: string | null;
  deviceInfo: {
    firmware: string | null;
    serial: string | null;
    mac: string | null;
    btVersion: string | null;
    btName: string | null;
    speed: string | null;
  };
  printerStatus: string | null;

  settings: PrintSettings;

  setConnectionMode: (mode: ConnectionMode) => void;
  setPeripheral: (p: BlePeripheral | null) => void;
  setConnected: (v: boolean) => void;
  setConnecting: (v: boolean) => void;
  setScanning: (v: boolean) => void;
  setPrinting: (v: boolean) => void;
  setStatus: (s: PrinterStatus | null) => void;
  setBattery: (b: number) => void;
  setPrintProgress: (p: { bytesSent: number; totalBytes: number } | null) => void;
  setError: (e: string | null) => void;
  setPrintError: (e: string | null) => void;
  setModelId: (id: string | null) => void;
  updateSettings: (patch: Partial<PrintSettings>) => void;
}

export function applyModelDefaults(modelId: string): void {
  const profile = getDevice(modelId);
  const lc = profile?.labelConfig;
  if (!lc) return;

  usePrinterStore.getState().updateSettings({
    paperType: lc.defaultPaperType,
  });

  const { widthMm, heightMm } = lc.defaultSize;
  useEditorStore.setState({
    label: { widthMm, heightMm, widthPx: mmToPx(widthMm), heightPx: mmToPx(heightMm) },
  });
}

export const usePrinterStore = create<PrinterState>((set) => ({
  connectionMode: "proxy",
  peripheral: null,
  isConnected: false,
  isConnecting: false,
  isScanning: false,
  isPrinting: false,
  status: null,
  battery: -1,
  printProgress: null,
  error: null,
  printError: null,

  modelId: null,
  autoDetectedModelId: null,
  deviceModel: null,
  deviceInfo: {
    firmware: null,
    serial: null,
    mac: null,
    btVersion: null,
    btName: null,
    speed: null,
  },
  printerStatus: null,

  settings: {
    density: 2,
    paperType: "gap",
    ditherMode: "floyd-steinberg",
    threshold: 128,
    printWidth: 384,
  },

  setConnectionMode: (connectionMode) => set({ connectionMode }),
  setPeripheral: (peripheral) => set({ peripheral }),
  setConnected: (isConnected) => set({ isConnected }),
  setConnecting: (isConnecting) => set({ isConnecting }),
  setScanning: (isScanning) => set({ isScanning }),
  setPrinting: (isPrinting) => set({ isPrinting }),
  setStatus: (status) => set({ status }),
  setBattery: (battery) => set({ battery }),
  setPrintProgress: (printProgress) => set({ printProgress }),
  setError: (error) => set({ error }),
  setPrintError: (printError) => set({ printError }),
  setModelId: (modelId) => set({ modelId }),
  updateSettings: (patch) =>
    set((s) => ({ settings: { ...s.settings, ...patch } })),
}));
