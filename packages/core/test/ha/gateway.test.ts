import { describe, expect, test } from "bun:test";
import {
  packGatewayColumns,
  thresholdRgba,
  bytesToBase64,
  resolveGatewayPrefix,
  getDiscoveredPrinters,
  gatewayPrintBitmap,
  type HassLike,
} from "../../src/ha/gateway.ts";

/** The packing loop the Lovelace card used before it moved to the shared helper. */
function legacyCardPack(rgba: Uint8ClampedArray, w: number, h: number): number[] {
  const out: number[] = [];
  for (let x = 0; x < w; x++) {
    for (let yGroup = h - 8; yGroup >= 0; yGroup -= 8) {
      let colByte = 0;
      for (let bit = 0; bit < 8; bit++) {
        const py = yGroup + bit;
        if (py < h) {
          const i = (py * w + x) * 4;
          if ((rgba[i] + rgba[i + 1] + rgba[i + 2]) / 3 < 128) colByte |= 1 << bit;
        }
      }
      out.push(colByte);
    }
  }
  return out;
}

function randomRgba(w: number, h: number): Uint8ClampedArray {
  const a = new Uint8ClampedArray(w * h * 4);
  let seed = 42;
  for (let i = 0; i < a.length; i++) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    a[i] = i % 4 === 3 ? 255 : seed & 0xff;
  }
  return a;
}

function hass(services: string[], states: HassLike["states"] = {}): HassLike & { calls: unknown[][] } {
  const calls: unknown[][] = [];
  return {
    calls,
    states,
    services: { esphome: Object.fromEntries(services.map((s) => [s, {}])) },
    callService: async (...args) => {
      calls.push(args);
    },
  };
}

describe("packGatewayColumns", () => {
  test("matches the card's original packing when height is a multiple of 8", () => {
    const w = 37, h = 96;
    const rgba = randomRgba(w, h);
    const packed = packGatewayColumns(thresholdRgba(rgba, w, h), w, h);
    expect(Array.from(packed)).toEqual(legacyCardPack(rgba, w, h));
  });

  test("pads the height to a multiple of 8 instead of dropping rows", () => {
    // 1 column, 10 rows, only the top row black
    const pixels = new Uint8Array(10);
    pixels[0] = 1;
    const packed = packGatewayColumns(pixels, 1, 10);
    expect(packed.length).toBe(2); // 16 rows → 2 bytes per column
    // groups go bottom-up: second byte is rows 0..7, bit 0 = row 0
    expect(Array.from(packed)).toEqual([0, 1]);
  });
});

describe("bytesToBase64", () => {
  test("encodes large buffers", () => {
    const bytes = new Uint8Array(100_000).map((_, i) => i & 0xff);
    expect(Buffer.from(bytesToBase64(bytes), "base64")).toEqual(Buffer.from(bytes));
  });
});

describe("resolveGatewayPrefix", () => {
  test("prefers the known gateway names", () => {
    expect(resolveGatewayPrefix(hass(["ble_printer_gateway_print_bitmap"]))).toBe("ble_printer_gateway");
    expect(
      resolveGatewayPrefix(hass(["ble_printer_gateway_print_bitmap", "ble_water_timer_gateway_scan_printers"])),
    ).toBe("ble_water_timer_gateway");
  });

  test("falls back to any *_print_bitmap service", () => {
    expect(resolveGatewayPrefix(hass(["garage_printer_print_bitmap"]))).toBe("garage_printer");
  });
});

describe("getDiscoveredPrinters", () => {
  test("parses the sensor JSON and ignores junk", () => {
    const h = hass([], {
      "sensor.ble_thermal_printer_gateway_discovered_ble_printers": {
        state: JSON.stringify([{ name: "P15", mac: "AA:BB", rssi: -60 }, { nope: 1 }]),
      },
    });
    expect(getDiscoveredPrinters(h)).toEqual([{ name: "P15", mac: "AA:BB", rssi: -60 }]);
  });

  test("returns [] for non-JSON state", () => {
    const h = hass([], { "sensor.ble_water_timer_gateway_discovered_ble_printers": { state: "unknown" } });
    expect(getDiscoveredPrinters(h)).toEqual([]);
  });
});

describe("gatewayPrintBitmap", () => {
  test("calls the print_bitmap service with the packed bitmap", async () => {
    const h = hass(["ble_printer_gateway_print_bitmap"]);
    await gatewayPrintBitmap(h, {
      pixels: new Uint8Array([1, 0, 0, 0, 0, 0, 0, 0]),
      width: 1,
      height: 8,
      density: 2,
      paperType: "gap",
      printerMac: "AA:BB",
    });
    expect(h.calls).toEqual([
      [
        "esphome",
        "ble_printer_gateway_print_bitmap",
        { bitmap_data: "AQ==", canvas_width: 1, feed_mm: 5, density: 2, paper_type: "gap", printer_mac: "AA:BB" },
      ],
    ]);
  });
});
