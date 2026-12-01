import { Editor } from "./editor/editor.tsx";
import { usePrinterStore } from "./store/printer-store.ts";

function BluetoothUnsupportedBanner() {
  return (
    <div
      style={{
        background: "#dc2626",
        color: "white",
        padding: "12px 16px",
        fontSize: "14px",
        textAlign: "center",
      }}
    >
      Your browser does not support the Web Bluetooth API, which is needed to
      connect to the printer over Bluetooth. Please use a supported browser such as{" "}
      <strong>Google Chrome</strong>, <strong>Microsoft Edge</strong>, or{" "}
      <strong>Opera</strong> on desktop, or <strong>Chrome for Android</strong>.
    </div>
  );
}

export function App() {
  const isBluetoothSupported = "bluetooth" in navigator;
  // The local print server (USB or bluepy BLE) does not need Web Bluetooth
  const usesBluetooth = usePrinterStore((s) => s.connectionMode === "bluetooth");

  return (
    <>
      {usesBluetooth && !isBluetoothSupported && <BluetoothUnsupportedBanner />}
      <Editor />
    </>
  );
}
