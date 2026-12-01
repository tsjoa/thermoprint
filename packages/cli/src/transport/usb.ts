import * as fs from "node:fs";
import * as path from "node:path";

const KNOWN_VENDOR_IDS = new Set([0x09c7]);
const USB_CHUNK_SIZE = 64;
const USB_CHUNK_DELAY_MS = 5;

export interface UsbPrinterInfo {
  path: string;
  vendorId?: number;
  productId?: number;
  model: string;
}

function readHexFile(filePath: string): number | undefined {
  try {
    const raw = fs.readFileSync(filePath, "utf-8").trim();
    const val = parseInt(raw, 16);
    return Number.isNaN(val) ? undefined : val;
  } catch {
    return undefined;
  }
}

function readSysfsIds(lpPath: string): { vendorId?: number; productId?: number } {
  const devName = path.basename(lpPath);
  const sysfsDev = `/sys/class/usbmisc/${devName}/device`;
  try {
    const realDev = fs.realpathSync(sysfsDev);
    const parent = path.dirname(realDev);
    return {
      vendorId: readHexFile(path.join(parent, "idVendor")),
      productId: readHexFile(path.join(parent, "idProduct")),
    };
  } catch {
    return {};
  }
}

function modelFromIds(vendorId?: number, productId?: number): string {
  if (vendorId === 0x09c7 && productId === 0x0011) return "P12";
  if (vendorId === 0x09c7 && productId === 0x00d1) return "P15";
  return "USB Printer";
}

/**
 * Find a connected USB thermal printer character device (/dev/usb/lp*).
 * If `devicePath` is specified, validates and inspects that exact path.
 */
export function findUsbPrinter(devicePath?: string): UsbPrinterInfo | null {
  if (devicePath) {
    if (!fs.existsSync(devicePath)) return null;
    const { vendorId, productId } = readSysfsIds(devicePath);
    return {
      path: devicePath,
      vendorId,
      productId,
      model: modelFromIds(vendorId, productId),
    };
  }

  let entries: string[];
  try {
    entries = fs
      .readdirSync("/dev/usb")
      .filter((name) => /^lp\d+$/.test(name))
      .sort();
  } catch {
    return null;
  }

  let fallback: UsbPrinterInfo | null = null;
  for (const name of entries) {
    const lpPath = `/dev/usb/${name}`;
    const { vendorId, productId } = readSysfsIds(lpPath);
    const info: UsbPrinterInfo = {
      path: lpPath,
      vendorId,
      productId,
      model: modelFromIds(vendorId, productId),
    };
    if (vendorId !== undefined && KNOWN_VENDOR_IDS.has(vendorId)) {
      return info;
    }
    if (!fallback) {
      fallback = info;
    }
  }

  return fallback;
}

/**
 * Write raw L11 protocol bytes to a /dev/usb/lp* device in small chunks.
 */
export async function writeUsbRaw(
  lpPath: string,
  data: Uint8Array,
  chunkSize = USB_CHUNK_SIZE,
  delayMs = USB_CHUNK_DELAY_MS,
): Promise<void> {
  const fd = fs.openSync(lpPath, "w");
  try {
    for (let i = 0; i < data.length; i += chunkSize) {
      const chunk = data.subarray(i, Math.min(i + chunkSize, data.length));
      let written = 0;
      while (written < chunk.length) {
        written += fs.writeSync(fd, chunk, written, chunk.length - written);
      }
      if (delayMs > 0) {
        await new Promise((r) => setTimeout(r, delayMs));
      }
    }
  } finally {
    fs.closeSync(fd);
  }
}
