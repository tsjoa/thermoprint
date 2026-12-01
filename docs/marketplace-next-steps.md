# Next steps: publishing to the Home Assistant Marketplace

Plan for making the label editor and the ESP32 BLE gateway installable by other
Home Assistant users. Written 2026-12-01; nothing here is implemented yet.

## Background

Since Home Assistant 2026.11, HACS is built into Home Assistant as the
**Marketplace** (Settings → Marketplace). It uses the same community catalog
HACS used, so publishing still follows the HACS process.

> The Marketplace's own publisher documentation wasn't checked when this was
> written. Confirm the submission steps there before opening the catalog PR.

The two parts need different distribution channels: the Marketplace installs
Home Assistant code, but it can't flash ESP32 firmware.

## 1. Label editor and card: a Marketplace integration

Use the **integration** type, not "Dashboard" (frontend plugin). A dashboard
plugin only installs Lovelace card JavaScript and can't add a sidebar page,
which is how the editor runs. An integration can, and it removes the manual
`panel_custom` YAML, the copy to `/config/www`, and the `?v=` cache-busting.

### `custom_components/thermoprint/`

- [ ] **Setup screen (config flow).** The user picks their ESPHome printer
      gateway from a device list. The integration derives the gateway's service
      names and sensor entities from that device and passes them to the
      frontend, replacing the hard-coded names in `packages/core/src/ha/gateway.ts`.
- [ ] **Sidebar panel.** Register the editor automatically on setup
      (`panel_custom.async_register_panel`, iframe mode) and serve the built
      files from the integration (`hass.http.async_register_static_paths`).
      Version the URL with the integration version.
- [ ] **Card.** Load the existing Lovelace card automatically
      (`frontend.add_extra_js_url`), so one install provides both.

### Packaging

- [ ] `hacs.json` at the repo root.
- [ ] `manifest.json`: `domain`, `version`, `codeowners`, `documentation`,
      `issue_tracker`, `dependencies` (`http`, `frontend`, `panel_custom`),
      `after_dependencies` (`esphome`).
- [ ] Brand icon: `custom_components/thermoprint/brand/icon.png`.
- [ ] GitHub Actions release workflow: run `bun run build:ha` and the card
      build, zip `custom_components/thermoprint` with the built files, attach
      the zip to the release, and point `hacs.json` at it (`zip_release` /
      `filename`; check the current docs for the exact format). This keeps
      built JavaScript out of git.

### Getting listed

- [ ] Repo is public (it is: `tsjoa/thermoprint`).
- [ ] `hacs/action` and `hassfest` validation pass in GitHub Actions.
- [ ] Publish full GitHub releases, not just tags.
- [ ] Open a PR adding the repo to `hacs/default` (integration list).

Until that PR is accepted, anyone can install it by adding the repo URL as a
custom repository in the Marketplace.

## 2. ESP32 gateway: distribute the ESPHome way

- [ ] **External component.** Users pull `l11_ble_printer` straight from GitHub:
      ```yaml
      external_components:
        - source: github://tsjoa/thermoprint@v1.0.0
          components: [l11_ble_printer]
      ```
- [ ] **Ready-made package.** A gateway YAML users include with `packages:`, so
      their own config is just Wi-Fi secrets and a printer MAC (as a
      substitution).
- [ ] **Optional one-click install.** A web installer page on GitHub Pages (ESP
      Web Tools) that flashes a prebuilt firmware from the browser over USB,
      plus `dashboard_import` and `project:` so the device can be adopted in
      the ESPHome dashboard.

## Before publishing

- [ ] **Remove personal setup values** from the shipped code:
  - `packages/core/src/ha/gateway.ts` (5): `living_room_ble_water_timer…`
    sensor IDs, `FALLBACK_PRINTERS` MACs
  - `packages/ha-card/src/label-printer-card.ts` (6): gateway IP
    `192.168.20.18` fallback, default printer MAC, P12/P15 MACs
  - `packages/web/src/editor/connect-flow/gateway-picker.tsx` (2): example MAC
    in placeholder and error text
  - `firmware/esp32_printer_gateway/ble_thermal_printer_gateway.yaml`: P15 MAC
    substitution

  The setup screen replaces the entity IDs; the rest become settings,
  substitutions or neutral examples.
- [ ] **Choose which gateway firmware to publish.** The gateway used day to day
      runs firmware from the private `esp32-c3-BLE-gateway_private` repo
      (combined water timer + printer), not
      `firmware/esp32_printer_gateway`. Probably publish the standalone
      printer gateway, keeping the `print_bitmap` / `scan_printers` /
      `set_target_printer` services both share.
- [ ] **Add a `LICENSE` file.** Upstream's README says MIT, but neither repo has
      a LICENSE file. Keep tomLadder's copyright alongside yours.
- [ ] **Repo layout.** The monorepo is fine: the Marketplace only downloads
      `custom_components/thermoprint`, and the rule is one integration per repo.

## Suggested order

1. Integration (biggest win; installable from this repo as a custom repository
   straight away).
2. Gateway package (external component + package YAML).
3. Tagged releases of both, then the `hacs/default` catalog PR.

## Sources

- [Home Assistant 2026.11 release notes](https://www.home-assistant.io/blog/2026/11/04/release-202611/)
- [Home Assistant embraces HACS into core as the Marketplace (Matter Alpha)](https://www.matteralpha.com/news/home-assistant-embraces-hacs-into-core-as-the-marketplace)
- [Where did HACS go in Home Assistant 2026.11? (itigic)](https://itigic.com/?p=130897)
- [HACS: Publish – general requirements](https://hacs.xyz/docs/publish/start)
- [HACS: Publish – integration](https://hacs.xyz/docs/publish/integration)
- [HACS: Include default repositories](https://hacs.xyz/docs/publish/include)
