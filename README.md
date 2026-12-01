<h1 align="center">🖨️ thermoprint</h1>

<p align="center">
  <strong>Design and print labels on Marklife P15, P12, P7 and other Bluetooth thermal printers</strong>
</p>

<p align="center">
  Visual label editor in the browser, powerful CLI for automation and AI agents, and a platform-agnostic TypeScript core.<br/>
  No server required — everything runs locally via Web Bluetooth or Noble.
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Marklife_P15-supported-009688.svg" alt="Marklife P15">
  <img src="https://img.shields.io/badge/Marklife_P12-supported-009688.svg" alt="Marklife P12">
  <img src="https://img.shields.io/badge/Marklife_P7-supported-009688.svg" alt="Marklife P7">
  <img src="https://img.shields.io/badge/L11_protocol-compatible-lightgrey.svg" alt="L11 Compatible">
</p>

<p align="center">
  <a href="https://tomladder.github.io/thermoprint/">🌐 Web Editor</a> •
  <a href="#-windows-python-cli">Windows</a> •
  <a href="#features">Features</a> •
  <a href="#packages">Packages</a> •
  <a href="#quick-start">Quick Start</a> •
  <a href="#supported-printers">Printers</a> •
  <a href="#architecture">Architecture</a> •
  <a href="#support-the-project">Sponsor</a>
</p>

<p align="center">
  <a href="https://github.com/sponsors/tomLadder"><img src="https://img.shields.io/badge/sponsor-%E2%9D%A4-ff69b4.svg" alt="Sponsor"></a>
  <a href="https://tomladder.github.io/thermoprint/"><img src="https://img.shields.io/badge/web_editor-online-005F59.svg" alt="Web Editor"></a>
  <img src="https://img.shields.io/badge/version-0.1.0-blue.svg" alt="Version">
  <img src="https://img.shields.io/badge/license-MIT-green.svg" alt="License">
  <img src="https://img.shields.io/badge/bun-%3E%3D1.0-black.svg" alt="Bun">
  <img src="https://img.shields.io/badge/TypeScript-5.9-blue.svg" alt="TypeScript">
  <img src="https://img.shields.io/badge/platform-macOS%20%7C%20Linux%20%7C%20Windows%20%7C%20Browser-lightgrey.svg" alt="Platform">
</p>

---

## 🐧 Linux Printing Workarounds

Due to a bug in how Linux (BlueZ) handles dual-mode BLE devices like the P15, connecting can fail with `br-connection-profile-unavailable`.

**The Python CLI handles this by itself on recent systems.** Before connecting, `thermoprint` (and `firmware/p15_usb/flash_p15.py`) set BlueZ's per-device `PreferredBearer` to `le`. No root, and other Bluetooth devices are unaffected. It needs BlueZ 5.78+ with `Experimental = true` under `[General]` in `/etc/bluetooth/main.conf` (to enable it: add that line, then `sudo systemctl restart bluetooth`; details in [P15-PRINTING.md](P15-PRINTING.md)). Chrome Web Bluetooth, the Bun CLI, and older BlueZ still need one of the options below:

**Option 1: Disable BR/EDR (Native Web Bluetooth)**
Force your adapter into LE-only mode. Chrome Web Bluetooth will then connect flawlessly.
```bash
sudo btmgmt power off && sudo btmgmt bredr off && sudo btmgmt power on
```
Use the Web Editor with the **BLE** setting. *(Restore normal Bluetooth later with `bredr on`)*.

**Option 2: Use the Local Proxy Server**
Bypass BlueZ's profile manager entirely using our local proxy.
```bash
# Terminal 1: Start the proxy with your printer's MAC address
thermoprint serve -a 03:0D:7A:D6:5E:B1

# Terminal 2: Run the web UI locally
cd packages/web && bun run dev
```
Open the web UI, click **Connect printer**, and choose **Local server**.
*(See [P15-PRINTING.md](P15-PRINTING.md) and [p15_printing_chrome_linux.md](p15_printing_chrome_linux.md) for full context).*

**Option 3: Use the ESP32-C3 Wi-Fi BLE Gateway (ESPHome)**
No Linux Bluetooth setup required. Deploy our custom ESPHome firmware to stream labels over Wi-Fi (Raw TCP Port 9100) or Home Assistant native API with on-demand connection and auto-disconnect.
*(See [firmware/esp32_printer_gateway/README.md](firmware/esp32_printer_gateway/README.md))*.
The full label editor can also run as a page in the Home Assistant sidebar that prints through this gateway *(see [Home Assistant](#-home-assistant-label-editor-page--esp32-ble-gateway) below)*.

**Option 4: Print over the USB cable**
No Bluetooth at all. The P12 does this out of the box. The P15 needs a patched firmware flashed once (over BLE); after that the same commands work.
```bash
uv run thermoprint label --usb "hello"
```
*(See [docs/p15-usb-firmware.md](docs/p15-usb-firmware.md))*.
---

## 🏠 Home Assistant: Label Editor Page + ESP32 BLE Gateway

Print from Home Assistant on any device (phone, tablet, wall panel) without the
browser needing Bluetooth. A small home-made **ESP32-C3 gateway** running
ESPHome sits near the printer, holds the Bluetooth connection, and receives
print jobs over Wi-Fi through Home Assistant.

```
 Home Assistant (any browser)  ──Wi-Fi / ESPHome API──▶  ESP32-C3 gateway  ──BLE──▶  P12 / P15
```

### What you get

| | |
|---|---|
| **Label Editor page** | The full web editor as a page in the Home Assistant sidebar: text, QR codes, barcodes, images, shapes, saved label library, themes. Pick a printer the gateway has discovered, then print. |
| **Lovelace card** | A compact quick-label card for dashboards: text + optional QR code, size presets, density, feed and test-print buttons. |
| **Printer scanning** | Both scan for nearby printers through the gateway and remember the selected printer. |
| **No cloud** | Everything stays on your network. The printer is only connected while printing, so phone apps can still use it. |

### The gateway: home-made, ESP32-based, and not just for printers

- **Hardware:** an **ESP32-C3 Super Mini** (a few dollars) with an optional 0.42" OLED for status. USB power, placed within Bluetooth range of the printer.
- **Firmware:** ESPHome with the custom `l11_ble_printer` component in
  [`firmware/esp32_printer_gateway/`](firmware/esp32_printer_gateway/README.md).
  It exposes Home Assistant services (`print_bitmap`, `print_text`,
  `scan_printers`, `set_target_printer`, `feed_gap`, `print_test_label`) and a
  raw TCP print port (9100).
- **It can drive other BLE devices too.** The gateway is a general ESPHome
  Bluetooth hub, so the same board can run other BLE components alongside the
  printer. For example,
  [esp32-c3-BLE-gateway](https://github.com/tsjoa/esp32-c3-BLE-gateway)
  controls Tuya BLE dual water timers locally, and one ESP32-C3 can run both
  water timers and the label printer from a single ESPHome config.

### Setup

1. **Flash the gateway** with ESPHome and adopt it in Home Assistant
   (Settings → Devices & services → ESPHome). See the
   [gateway README](firmware/esp32_printer_gateway/README.md).
2. **Install the Label Editor page:**
   ```bash
   cd packages/web && bun run build:ha
   # copy both files to Home Assistant
   scp dist-ha/thermoprint-panel.* root@<homeassistant>:/config/www/thermoprint/
   ```
   Then add to `configuration.yaml` and restart Home Assistant:
   ```yaml
   panel_custom:
     - name: thermoprint-panel
       sidebar_title: Label Editor
       sidebar_icon: mdi:printer
       url_path: label-editor
       module_url: /local/thermoprint/thermoprint-panel.js?v=1
       embed_iframe: true
   ```
3. **Optional, the dashboard card:** `cd packages/ha-card && bun run build`, then
   add `dist/label-printer-card.js` as a dashboard resource.

Full instructions, card options and update notes are in
[packages/ha-card/README.md](packages/ha-card/README.md). One-click installs
through the Home Assistant Marketplace are planned
*(see [docs/marketplace-next-steps.md](docs/marketplace-next-steps.md))*.

---

## 🪟 Windows (Python CLI)

BlueZ/Noble-based BLE (used by the Bun CLI) isn't available on Windows, so this repo also ships a pure-Python CLI (`cli.py` / `thermoprint.py`) built on [Bleak](https://github.com/hbldh/bleak), which works natively on Windows, macOS, and Linux. It's installed as the `thermoprint` console script and is the recommended way to print from Windows.

**Requirements:** [uv](https://docs.astral.sh/uv/) and Bluetooth LE support on your machine.

**Run from Git Bash** (or PowerShell — the commands are identical):

```bash
# From the repo root
uv run thermoprint discover

# Print a text + QR code label — auto-discovers and connects to the
# first compatible printer found (P12/P15/P7/Marklife/Phomemo) if
# -a/--address is omitted
uv run thermoprint label "hello"

# Target a specific printer by BLE MAC address instead of auto-discovering
uv run thermoprint label "RELAY-16CH\n12V MODULE\nREV 2.0" -a 5E:55:09:26:72:D3

# Render only, without sending to a printer (also saves a PNG preview)
uv run thermoprint label "hello" --dry-run --save-image preview.png

# Print an existing image file
uv run thermoprint print label.png

# Configure the printer's auto-power-off timer
uv run thermoprint power-off --never
```

`uv run` automatically creates/updates the project's virtual environment from [pyproject.toml](pyproject.toml) on first use, so no separate install step is required.

**Auto-discovery:** when `-a/--address` is omitted, the CLI scans for 5 seconds and uses the first BLE device whose name starts with `P12_`, `P15_`, `P7_`, `Marklife`, or `Phomemo` (or that advertises the printer's service UUID). If no compatible printer is found in range, the command exits with an error asking you to pass `-a` explicitly.

**Troubleshooting:**
- If `discover`/`label` find nothing, make sure the printer is powered on, in range, and that Windows Bluetooth is turned on.
- If Windows prompts to "pair" the printer, you can dismiss it — Bleak talks to the printer directly over BLE GATT and does not require OS-level pairing.

---

## Features

**Web Editor** — [try it now](https://tomladder.github.io/thermoprint/)
- Drag & drop label designer with text, images, QR codes, barcodes, and shapes
- Resize, rotate, and align elements visually on a Konva.js canvas
- Live-preview with gap/continuous paper simulation and ghost labels
- Print directly from the browser via Web Bluetooth (Chrome/Edge)
- Save & load templates, dark mode, responsive layout

**CLI**
- Discover nearby printers over Bluetooth
- Print images and labels from the terminal
- Check battery and printer status
- Configure label size, density, dithering

**Core Library**
- Platform-agnostic — inject any `BleTransport` (Noble, Web Bluetooth, etc.)
- Full image pipeline: RGBA → grayscale → Floyd-Steinberg dither → 1-bit raster
- Credit-based flow control prevents printer buffer overflow
- Device profiles for easy printer support

---

## Packages

```
thermoprint/
  packages/
    core/     @thermoprint/core  — protocol, image pipeline, device profiles
    cli/      @thermoprint/cli   — command-line interface (Noble + sharp)
    web/      @thermoprint/web   — visual label editor (React + Konva.js)
```

| Package | Description | Transport |
|---------|-------------|-----------|
| `@thermoprint/core` | Shared library — protocol, imaging, profiles | Any `BleTransport` |
| `@thermoprint/cli` | Terminal interface | Noble (Node/Bun) |
| `@thermoprint/web` | Browser label editor | Web Bluetooth API |

---

## Quick Start

### Web Editor (no install needed)

Open **[tomladder.github.io/thermoprint](https://tomladder.github.io/thermoprint/)** in Chrome or Edge, connect your printer via Bluetooth, design a label, and print.

### Home Assistant

Run the same editor as a Home Assistant page that prints through a home-made ESP32 BLE gateway; see [Home Assistant](#-home-assistant-label-editor-page--esp32-ble-gateway).

### CLI

```bash
# Clone & install
git clone https://github.com/tomLadder/thermoprint.git && cd thermoprint
bun install

# Link executable globally (makes 'thermoprint' command available anywhere)
cd packages/cli && bun link

# Discover printers (requires Bluetooth)
thermoprint discover

# Print a text + QR code label directly
thermoprint label "RELAY-16CH\n12V MODULE\nREV 2.0" -a 03:0D:7A:D6:5E:B1
```

*To undo global linking later:* `cd packages/cli && bun unlink` (or `rm ~/.bun/bin/thermoprint`).

### From Release Binaries

Pre-built binaries for macOS, Linux, and Windows are available on the [Releases page](https://github.com/tomLadder/thermoprint/releases).

```bash
# macOS / Linux
thermoprint discover
thermoprint print label.png

# Check status
thermoprint status
```

---

## CLI Commands

| Command | Description |
|---------|-------------|
| `thermoprint discover` | Find nearby Bluetooth printers |
| `thermoprint print <image>` | Print an image file |
| `thermoprint status` | Show battery level and printer status |
| `thermoprint config get` | Show current configuration |
| `thermoprint config set <key> <value>` | Update a setting |

### Print Options

| Option | Description |
|--------|-------------|
| `--density <1\|2\|3>` | Print darkness (1=light, 2=normal, 3=dark) |
| `--paper <gap\|continuous>` | Paper type |
| `--dither <floyd-steinberg\|threshold\|none>` | Dithering algorithm |
| `--threshold <0-255>` | Black/white cutoff for threshold mode |
| `--width <px>` | Print head width (default: 384) |

---

## Supported Printers

> **Works out of the box** with these Bluetooth thermal label printers:

| Model | Protocol | Print Width | Status |
|-------|----------|-------------|--------|
| **Marklife P15** | L11 | 384 px (48 mm) | ✅ Fully supported |
| **Marklife P12** | L11 | 384 px (48 mm) | ✅ Fully supported |
| **Marklife P7** | L11 | 384 px (48 mm) | ✅ Fully supported |
| Other L11-compatible | L11 | Varies | Should work |

**Have a different printer?** Any label printer using the L11 protocol should work. Adding a new printer is just a [device profile](docs/adding-a-printer.md) — a plain object with BLE service/characteristic UUIDs and settings.

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│            Web Editor (React + Konva.js)                │
│   Toolbar → Canvas → Export → Print via Web Bluetooth   │
├─────────────────────────────────────────────────────────┤
│              CLI (Commander + Chalk + Ora)               │
├─────────────────────────────────────────────────────────┤
│              Printer Orchestrator (Core)                 │
│         connect · print · events · discovery            │
├──────────┬──────────────┬───────────────────────────────┤
│  Image   │   Protocol   │         Device                │
│ Pipeline │    (L11)     │        Registry               │
├──────────┴──────────────┴───────────────────────────────┤
│              FlowController                             │
│         Credit-based BLE chunking                       │
├─────────────────────────────────────────────────────────┤
│         BleTransport (injected)                         │
│     Noble · Web Bluetooth · custom                      │
└─────────────────────────────────────────────────────────┘
```

**Image pipeline:** RGBA → grayscale → Floyd-Steinberg dither → 1-bit pack → raster commands

**Flow control:** Credit-based backpressure prevents buffer overflow. The host waits for credit grants before sending each chunk.

**Protocol:** L11 is a binary raster protocol. The printer has no built-in fonts — all content is rendered to a bitmap before sending.

---

## Using the Core Library

```typescript
import { Printer, discover } from "@thermoprint/core";

const transport = new MyBleTransport();
const peripheral = await discover(transport, { timeoutMs: 5000 });
const printer = await Printer.connect(transport, peripheral);

await printer.print(myImageData, {
  density: 2,
  paperType: "gap",
  dither: "floyd-steinberg",
});

await printer.disconnect();
```

---

## Development

```bash
# Clone
git clone https://github.com/tomLadder/thermoprint.git && cd thermoprint

# Install dependencies
bun install

# Run the web editor locally
bun run --cwd packages/web dev

# Run CLI commands
bun run packages/cli/src/index.ts --help
```

---

## Documentation

- [Architecture](docs/architecture.md) — design decisions, layer diagram, data flow
- [Transport](docs/transport.md) — BleTransport interface and flow control
- [Image Pipeline](docs/image-pipeline.md) — grayscale, dithering, bit packing
- [Adding a Printer](docs/adding-a-printer.md) — how to add a new device profile
- [Reverse Engineering](REVERSE_ENGINEERING.md) — protocol analysis from the Android app
- [P15 over USB](docs/p15-usb-firmware.md) — the patched firmware that lets the P15 print over its USB cable
- [Flashing the P15 USB firmware](firmware/p15_usb/README.md) — compatibility check, flashing, recovery
- [P15 printing notes](P15-PRINTING.md) — Linux Bluetooth quirks, packet format, USB status

---

## FAQ

<details>
<summary><strong>Which browsers support Web Bluetooth?</strong></summary>

Chrome and Edge on desktop (macOS, Windows, Linux, ChromeOS). Safari and Firefox do not support Web Bluetooth. On mobile, Chrome on Android works.
</details>

<details>
<summary><strong>Why does the printer need to be "discovered" each time?</strong></summary>

Web Bluetooth requires a user gesture (click) to initiate device pairing via the browser's device picker. This is a security requirement — there's no background scanning in browsers.
</details>

<details>
<summary><strong>Can I add support for my printer?</strong></summary>

If your printer uses the L11 protocol (common for small Bluetooth label printers), it likely works already. Otherwise, create a [device profile](docs/adding-a-printer.md) with your printer's BLE service/characteristic UUIDs and settings.
</details>

<details>
<summary><strong>Why are printed images rotated?</strong></summary>

The printer feeds paper lengthwise, so the image is rotated 90° before printing. The editor handles this automatically — what you see is what you get.
</details>

---

## Tech Stack

- **Runtime:** [Bun](https://bun.sh)
- **Language:** TypeScript (strict, ESNext)
- **Web:** [React 19](https://react.dev) + [Konva.js](https://konvajs.org) + [Zustand](https://zustand.docs.pmnd.rs) + [Tailwind CSS 4](https://tailwindcss.com)
- **BLE:** [@stoprocent/noble](https://github.com/nicedoc/noble) (CLI), [Web Bluetooth API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Bluetooth_API) (Web)
- **Image:** [sharp](https://sharp.pixelplumbing.com) (CLI), Canvas API (Web)
- **CLI:** [Commander.js](https://github.com/tj/commander.js) + [Chalk](https://github.com/chalk/chalk) + [Ora](https://github.com/sindresorhus/ora)

---

## Support the Project

All sponsorship money goes directly toward buying more thermal printers so they can be reverse-engineered and supported in thermoprint. Every new printer means broader compatibility for everyone.

If you find thermoprint useful, consider [sponsoring the project](https://github.com/sponsors/tomLadder) — your contribution helps grow the list of supported printers.

---

## License

This project is licensed under the MIT License — see the [LICENSE](LICENSE) file for details.

---

<p align="center">
  <sub>Made with 🖨️ and TypeScript</sub>
</p>
