import { useRef, useCallback, useEffect } from "react";
import type Konva from "konva";
import { TopChrome } from "./top-chrome/top-chrome.tsx";
import { Canvas } from "./canvas/canvas.tsx";
import { Inspector } from "./inspector/inspector.tsx";
import { StatusBar } from "./status-bar.tsx";
import { Dock } from "./dock/dock.tsx";
import { PrintProgressToast } from "./print-progress-toast.tsx";
import { Palette } from "./palette/palette.tsx";
import { ConnectFlow } from "./connect-flow/connect-flow.tsx";
import { useKeyboardShortcuts, setPrintFn } from "../lib/keyboard.ts";
import { useEditorV2Store } from "../store/editor-store.ts";
import { getPrinter } from "../hooks/use-web-bluetooth.ts";
import { usePrinterStore } from "../store/printer-store.ts";
import { proxyPrint } from "../transport/proxy.ts";
import type { RawImageData } from "@thermoprint/core";

function captureLabel(
  stage: Konva.Stage,
  widthPx: number,
  heightPx: number,
): HTMLCanvasElement {
  // The paper+elements layer is the second layer (index 1)
  const layer = stage.getLayers()[1];
  const origStageW = stage.width();
  const origStageH = stage.height();
  const origLayerX = layer.x();
  const origLayerY = layer.y();
  const displayScale = layer.scaleX();

  const displayW = widthPx * displayScale;
  const displayH = heightPx * displayScale;

  // Temporarily resize so toCanvas captures only the label
  stage.width(displayW);
  stage.height(displayH);
  layer.x(0);
  layer.y(0);

  const canvas = stage.toCanvas({ pixelRatio: 1 / displayScale });

  // Restore
  stage.width(origStageW);
  stage.height(origStageH);
  layer.x(origLayerX);
  layer.y(origLayerY);
  stage.batchDraw();

  return canvas;
}

function rotateCanvas90CW(src: HTMLCanvasElement): HTMLCanvasElement {
  const dst = document.createElement("canvas");
  dst.width = src.height;
  dst.height = src.width;
  const ctx = dst.getContext("2d")!;
  ctx.translate(dst.width, 0);
  ctx.rotate(Math.PI / 2);
  ctx.drawImage(src, 0, 0);
  return dst;
}

export function Editor() {
  const stageRef = useRef<Konva.Stage>(null);

  useKeyboardShortcuts();

  // Warn on close with unsaved changes
  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => {
      if (useEditorV2Store.getState().currentLabelDirty) {
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", h);
    return () => window.removeEventListener("beforeunload", h);
  }, []);

  const print = useCallback(async (copies: number): Promise<boolean> => {
    const mode = usePrinterStore.getState().connectionMode;
    const printer = mode === "bluetooth" ? getPrinter() : null;
    const stage = stageRef.current;

    // Need a print target (BLE printer or local print server) and a stage to print for real
    if (!stage) return false;
    if (mode === "bluetooth" && !printer) return false;
    if (mode === "proxy" && !usePrinterStore.getState().isConnected) return false;

    const { label, printSettings, paperType, rollDirection } = useEditorV2Store.getState();

    // Deselect to avoid selection handles in the capture
    useEditorV2Store.getState().clearSelection();

    // Wait a frame for Konva to re-render without selection handles
    await new Promise((r) => requestAnimationFrame(r));

    // Capture the label region at 1:1 pixel resolution. The local print server
    // (`thermoprint serve`) takes the label as drawn and handles orientation itself.
    // For Bluetooth with a horizontal roll the label is drawn landscape, so rotate
    // 90° CW to put its width along the feed direction; with a vertical roll it is
    // already in feed orientation.
    const raw = captureLabel(stage, label.widthPx, label.heightPx);
    const rotate = mode === "bluetooth" && rollDirection !== "vertical";
    const canvas = rotate ? rotateCanvas90CW(raw) : raw;

    // Send at the label's natural pixel size — no padding to print head width.
    // The printer handles positioning; padding would 4x the data for narrow labels.
    const ctx = canvas.getContext("2d")!;
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const imageData: RawImageData = { data: imgData.data, width: canvas.width, height: canvas.height };

    const dither = printSettings.ditherMode as "floyd-steinberg" | "threshold" | "none";

    if (mode === "proxy") {
      // The local print server handles one copy per request
      const total = imageData.data.length * copies;
      for (let i = 0; i < copies; i++) {
        await proxyPrint({ ...imageData, data: new Uint8Array(imageData.data.buffer) }, {
          density: printSettings.density,
          paperType,
          ditherMode: dither,
          threshold: printSettings.threshold,
        });
        useEditorV2Store.setState({
          printProgress: { bytesSent: imageData.data.length * (i + 1), totalBytes: total },
        });
      }
      return true;
    }

    // Listen for real progress events from the printer
    const offProgress = (p: { bytesSent: number; totalBytes: number }) => {
      useEditorV2Store.setState({ printProgress: p });
    };
    printer!.on("progress", offProgress);

    try {
      // Send to the real printer
      await printer!.print(imageData, {
        density: printSettings.density,
        paperType,
        copies,
        dither,
        threshold: printSettings.threshold,
      });
    } finally {
      printer!.off("progress", offProgress);
    }

    return true;
  }, []);

  // Register print fn for keyboard shortcut
  useEffect(() => {
    setPrintFn(print);
    return () => setPrintFn(null);
  }, [print]);

  return (
    <div className="w-screen h-screen flex flex-col overflow-hidden bg-ink-950 text-ink-100">
      <TopChrome onPrint={print} />
      <div className="relative flex-1 min-h-0 flex flex-col">
        <Canvas ref={stageRef} />
        <Inspector />
        <Dock />
        <PrintProgressToast />
        <StatusBar />
      </div>
      <Palette />
      <ConnectFlow />
    </div>
  );
}
