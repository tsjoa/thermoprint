# Home Assistant Lovelace Card: Label Printer Card

A custom Lovelace card for printing labels from Home Assistant to **Pristar / Marklife P15, P12**, and L11 binary protocol thermal label printers via an **ESP32-C3 BLE Gateway**.

![Label Printer Card Preview](https://raw.githubusercontent.com/tsjok/thermoprint/main/packages/ha-card/preview.png)

## ✨ Features

- **Real-Time WYSIWYG Canvas Preview**: Exact 203 DPI (8 dots/mm) rendering showing label aspect ratio, text auto-scaling, centering, and margins.
- **Embedded QR Code Generator**: Generate and embed scannable QR codes (URL, SKU, Serial) on the left or right side with zero external network dependencies.
- **Media & Paper Presets**:
  - `40 × 12 mm` (Standard P15 / P12 roll)
  - `30 × 12 mm`
  - `40 × 20 mm`
  - `50 × 15 mm`
  - `Custom Width (mm)`
- **Die-Cut vs. Continuous Paper**:
  - **Die-Cut Gap**: Uses optical notch indexing (`1D 0C`) to stop flush on label boundaries.
  - **Continuous Roll**: Uses safe line feeds (`1B 4A`) to prevent runaway feeding.
- **Print Density / Contrast**: 3-step control (`Light`, `Normal`, `Dark`).
- **Quick Templates**: Storage box, inventory SKU, cable wrap, pantry date/time.
- **Direct Actions**: **Print Label**, **Feed Gap**, and **Test Print**.
- **Dark Mode & Themes**: Automatically matches Home Assistant theme CSS variables.

---

## 🚀 Installation

### 1. Copy Card Resource
Copy `dist/label-printer-card.js` to your Home Assistant `/config/www/` directory:
```bash
scp packages/ha-card/dist/label-printer-card.js root@<homeassistant_ip>:/config/www/
```

### 2. Register Dashboard Resource
In Home Assistant: **Settings** $\rightarrow$ **Dashboards** $\rightarrow$ **Resources** (top-right menu) $\rightarrow$ **Add Resource**:
* **URL**: `/local/label-printer-card.js`
* **Resource Type**: `JavaScript Module`

---

## 📋 Dashboard Card Configuration

Add the card to any dashboard view or view page:

```yaml
type: custom:label-printer-card
title: Thermal Label Studio
default_width: 38.7
default_height: 12.0
default_density: 3
default_paper: gap
```

---

## 🛠️ Card Options

| Option | Type | Default | Description |
| :--- | :--- | :--- | :--- |
| `title` | string | `Label Printer` | Card title displayed in header |
| `default_width` | number | `38.7` | Default printable width in mm |
| `default_height` | number | `12.0` | Default printable height in mm |
| `default_density`| number | `3` | Default burn density (1=light, 3=normal, 5=dark) |
| `default_paper` | string | `gap` | Default paper mode (`gap` or `continuous`) |

---

## 🖌️ Full Label Editor as a Home Assistant Page

The full label editor from `packages/web` (multiple text, barcode, QR, image and
shape elements, a saved label library, themes) can also run as its own page in
the Home Assistant sidebar. It prints through the same ESPHome BLE gateway
services as this card, so the card keeps working alongside it.

### 1. Build

```bash
cd packages/web
bun run build:ha
```

This writes `dist-ha/thermoprint-panel.js` and `dist-ha/thermoprint-panel.css`.
Both files must sit in the same folder.

### 2. Copy to Home Assistant

```bash
ssh root@<homeassistant_ip> mkdir -p /config/www/thermoprint
scp packages/web/dist-ha/* root@<homeassistant_ip>:/config/www/thermoprint/
```

### 3. Register the panel

Add this to `configuration.yaml` and restart Home Assistant:

```yaml
panel_custom:
  - name: thermoprint-panel
    sidebar_title: Label Editor
    sidebar_icon: mdi:printer
    url_path: label-editor
    module_url: /local/thermoprint/thermoprint-panel.js
    embed_iframe: true
```

`embed_iframe: true` is required: it keeps the editor's styles from leaking
into the rest of Home Assistant.

### Using it

- Open **Label Editor** in the sidebar and click **Connect printer**. The dialog
  lists printers from the gateway's last scan (plus the P12/P15 fallbacks and
  your last-used printer). Use **Scan** to rescan, or type a MAC address.
- Choosing a printer calls `set_target_printer`; **Print** sends the label with
  `print_bitmap`. Copies are sent as one service call each.
- The selected printer is shared with this card (same browser storage key).
- Web Bluetooth and the local print server are still available from the
  connect dialog footer.
- Labels saved in the editor's library are stored in the browser, so they only
  appear on the device where you saved them.

### Updating

After rebuilding and copying the files again, Home Assistant may serve the old
cached copy. Bump a query string on `module_url` (e.g.
`/local/thermoprint/thermoprint-panel.js?v=2`), restart, and hard-reload the page.
