/**
 * Home Assistant ↔ ESPHome BLE printer gateway helpers.
 *
 * Shared by the Lovelace label card (packages/ha-card) and the label editor's
 * Home Assistant panel (packages/web). Talks to the gateway firmware in
 * firmware/esp32_printer_gateway through the ESPHome services Home Assistant
 * exposes as `esphome.<prefix>_<service>`.
 *
 * Kept dependency-free so the card bundle stays small.
 */

/** The subset of Home Assistant's `hass` object these helpers use. */
export interface HassLike {
  states: Record<string, { state: string; attributes?: Record<string, unknown> } | undefined>;
  services?: Record<string, Record<string, unknown> | undefined>;
  callService: (
    domain: string,
    service: string,
    serviceData?: Record<string, unknown>,
  ) => Promise<unknown>;
}

export interface GatewayPrinter {
  name: string;
  mac: string;
  rssi?: number;
}

/** Service prefixes of known gateway builds, most specific first. */
const KNOWN_PREFIXES = ["ble_water_timer_gateway", "ble_printer_gateway"];
const DEFAULT_PREFIX = "ble_water_timer_gateway";

const IP_SENSORS = [
  "sensor.living_room_ble_water_timer_gateway_gateway_ip_address",
  "sensor.ble_water_timer_gateway_gateway_ip_address",
  "sensor.ble_thermal_printer_gateway_printer_gateway_ip",
  "sensor.living_room_ble_water_timer_printer_gateway_gateway_ip_address",
];

const DISCOVERED_SENSORS = [
  "sensor.living_room_ble_water_timer_printer_gateway_discovered_ble_printers",
  "sensor.ble_water_timer_gateway_discovered_ble_printers",
  "sensor.ble_thermal_printer_gateway_discovered_ble_printers",
];

/** Printers that are always offered, even when the last scan did not see them. */
export const FALLBACK_PRINTERS: GatewayPrinter[] = [
  { name: "Pristar P12", mac: "5E:55:09:26:72:D3" },
  { name: "Pristar P15", mac: "03:0D:7A:D6:5E:B1" },
];

/**
 * Find the ESPHome service prefix of the printer gateway, e.g.
 * `ble_water_timer_gateway` for `esphome.ble_water_timer_gateway_print_bitmap`.
 */
export function resolveGatewayPrefix(hass: HassLike | undefined): string {
  const services = hass?.services?.["esphome"] ?? {};
  for (const prefix of KNOWN_PREFIXES) {
    if (`${prefix}_print_bitmap` in services || `${prefix}_scan_printers` in services) {
      return prefix;
    }
  }
  for (const name of Object.keys(services)) {
    if (name.endsWith("_print_bitmap")) return name.slice(0, -"_print_bitmap".length);
  }
  return DEFAULT_PREFIX;
}

/** True when Home Assistant exposes a gateway `print_bitmap` service. */
export function hasGateway(hass: HassLike | undefined): boolean {
  const services = hass?.services?.["esphome"] ?? {};
  return Object.keys(services).some((name) => name.endsWith("_print_bitmap"));
}

/** The gateway's IP address sensor value ("" if unknown), or null if no such sensor exists. */
export function getGatewayIp(hass: HassLike | undefined): string | null {
  if (!hass) return null;
  for (const id of IP_SENSORS) {
    const entity = hass.states[id];
    if (entity) return entity.state;
  }
  return null;
}

/** Printers from the gateway's "discovered BLE printers" sensor (a JSON array). */
export function getDiscoveredPrinters(hass: HassLike | undefined): GatewayPrinter[] {
  if (!hass) return [];
  for (const id of DISCOVERED_SENSORS) {
    const entity = hass.states[id];
    if (!entity?.state) continue;
    try {
      const parsed: unknown = JSON.parse(entity.state);
      if (!Array.isArray(parsed)) return [];
      return parsed.filter(
        (p): p is GatewayPrinter =>
          typeof p === "object" && p !== null && typeof (p as GatewayPrinter).mac === "string",
      );
    } catch {
      return [];
    }
  }
  return [];
}

/**
 * Pack a 1-bit image (one byte per pixel, 1 = black, row-major) into the
 * column-major layout the gateway's `print_bitmap` service expects.
 *
 * For each column left→right, rows are emitted in groups of 8 from the bottom
 * of the image upwards; within a group bit N is row `group + N`. The height is
 * padded with white rows up to a multiple of 8 so no rows are dropped.
 */
export function packGatewayColumns(
  pixels: Uint8Array,
  width: number,
  height: number,
): Uint8Array {
  const paddedHeight = Math.ceil(height / 8) * 8;
  const bytesPerColumn = paddedHeight / 8;
  const out = new Uint8Array(width * bytesPerColumn);
  let i = 0;
  for (let x = 0; x < width; x++) {
    for (let group = paddedHeight - 8; group >= 0; group -= 8) {
      let byte = 0;
      for (let bit = 0; bit < 8; bit++) {
        const y = group + bit;
        if (y < height && pixels[y * width + x]) byte |= 1 << bit;
      }
      out[i++] = byte;
    }
  }
  return out;
}

/** 1-bit pixels from RGBA by plain average-brightness threshold (what the card uses). */
export function thresholdRgba(
  rgba: ArrayLike<number>,
  width: number,
  height: number,
  cutoff = 128,
): Uint8Array {
  const out = new Uint8Array(width * height);
  for (let p = 0; p < width * height; p++) {
    const o = p * 4;
    out[p] = (rgba[o] + rgba[o + 1] + rgba[o + 2]) / 3 < cutoff ? 1 : 0;
  }
  return out;
}

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

export interface GatewayPrintOptions {
  /** 1-bit pixels, one byte per pixel (1 = black), row-major, `width` along the paper feed. */
  pixels: Uint8Array;
  width: number;
  height: number;
  density: number;
  paperType: "gap" | "continuous";
  /** Paper advanced after a continuous-roll print. */
  feedMm?: number;
  /** Target printer; empty keeps the gateway's current target. */
  printerMac?: string;
}

export async function gatewayPrintBitmap(hass: HassLike, opts: GatewayPrintOptions): Promise<void> {
  const packed = packGatewayColumns(opts.pixels, opts.width, opts.height);
  await hass.callService("esphome", `${resolveGatewayPrefix(hass)}_print_bitmap`, {
    bitmap_data: bytesToBase64(packed),
    canvas_width: opts.width,
    feed_mm: opts.feedMm ?? 5,
    density: opts.density,
    paper_type: opts.paperType,
    printer_mac: opts.printerMac ?? "",
  });
}

export async function gatewayScanPrinters(hass: HassLike): Promise<void> {
  await hass.callService("esphome", `${resolveGatewayPrefix(hass)}_scan_printers`, {});
}

export async function gatewaySetTargetPrinter(hass: HassLike, mac: string): Promise<void> {
  await hass.callService("esphome", `${resolveGatewayPrefix(hass)}_set_target_printer`, {
    mac_address: mac,
  });
}

export async function gatewayFeedGap(hass: HassLike): Promise<void> {
  await hass.callService("esphome", `${resolveGatewayPrefix(hass)}_feed_gap`, {});
}
