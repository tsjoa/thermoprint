/**
 * Proxy transport: sends print jobs to the local `thermoprint serve` HTTP server
 * instead of using Web Bluetooth directly.
 */

const DEFAULT_URL = "http://localhost:7654";

export interface ProxyPrintOptions {
  density?: number;
  paperType?: "gap" | "continuous";
  ditherMode?: string;
  threshold?: number;
}

export async function proxyStatus(
  baseUrl = DEFAULT_URL,
): Promise<{ status: string; address: string; printing: boolean; transport?: string }> {
  const res = await fetch(`${baseUrl}/status`);
  if (!res.ok) {
    let msg = `Proxy server error: ${res.status}`;
    try {
      const body = await res.json();
      if (body?.error) msg = body.error;
    } catch {
      // ignore non-JSON body
    }
    throw new Error(msg);
  }
  return res.json();
}

export async function proxyPrint(
  imageData: { data: Uint8Array | Uint8ClampedArray | number[]; width: number; height: number },
  settings?: ProxyPrintOptions,
  baseUrl = DEFAULT_URL,
): Promise<void> {
  const payload = {
    width: imageData.width,
    height: imageData.height,
    data: Array.from(imageData.data),
    settings,
  };

  const res = await fetch(`${baseUrl}/print`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });

  const result = await res.json();
  if (!res.ok) {
    throw new Error(result.error ?? `Print failed: ${res.status}`);
  }
}
