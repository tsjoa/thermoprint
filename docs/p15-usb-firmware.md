# P15 over USB: the patched firmware

The Pristar / Marklife P15 (YICHIP YC3121, USB ID `09c7:00d1`) does not print over USB with
its factory firmware. A patched firmware fixes that. Once it is flashed, thermoprint's USB mode
(`cli.py label --usb`, `cli.py print --usb`, `usb_print.py`, and `webserver.py`, which uses the
CLI) works on the P15 exactly as it does on the P12. Bluetooth printing and queries keep
working too, also in the same session as USB printing.

Status: confirmed on one P15 (sold as "Pristar P12", model string `P15`, bootloader `B1.x`)
on 2026-12-01, including `usb_print.py` and `cli.py label --usb` from this repo.

## Where the firmware is

The firmware image, the flasher, the build script and the step-by-step flashing guide are in
the separate `local_p12_usb_driver` project, not in this repo:

| File there | Purpose |
|---|---|
| `FLASHING.md` | How to check a printer is compatible, flash it, and recover |
| `flash_p15.py` | Flasher (Bluetooth LE, same update procedure as the Marklife app) |
| `firmware/P15_APP_V1.0.23_usbpatch_v4.bin` | The patched image (vendor V1.0.23 plus the USB patch) |
| `firmware/P15_APP_V1.0.23_stock.bin` | Unmodified vendor image, for recovery |
| `firmware/build_usbpatch_v4.py` | Rebuilds the patched image from the stock one; documents the patch |
| `p12print.py` | Minimal stand-alone USB print tool (ImageMagick only) |

In short: the flash goes over Bluetooth LE and takes about 30 seconds, and the printer must be
hard power-cycled afterwards. Only printers that report model `P15` with a `B1.x` bootloader
are known to be compatible. Flashing is at your own risk.

## What the patch does

Factory firmware reads the USB bulk-OUT endpoint but hands the bytes only to a small framed
configuration protocol. The patch (168 bytes) sends them to the print queue instead, the same
queue the Bluetooth path fills, so the printer accepts **the same L11 byte stream over USB as
over Bluetooth**:

```
1F 70 02 <density 1..5>            optional
10 FF 40                           ignored over USB
00 x15, 10 FF F1 02                ignored over USB
1D 76 30 00 0C 00 <columns LE16>   raster header (12 bytes per column)
<columns x 12 bytes>               column-major bitmap, as bitmap_to_packet() produces
1D 0C   or   1B 4A <dots>          gap feed / continuous feed
10 FF F1 45                        end of job
```

Behaviour that matters to a host program:

- **Flow control.** When the printer's buffer is full it stops accepting USB packets, and the
  write on the computer blocks until there is room. Nothing is dropped. Write with a blocking
  call and a generous timeout (stalls of several seconds are normal in a batch).
- **Jobs can be sent back to back**, with no pause between them.
- **Job size.** Columns x 12 must fit in 16 bits: at most 5461 columns (682 mm) per job.
- **End every job with `10 FF F1 45`.** If it is missing, the printer recovers when the next
  job arrives, but that is a safety net, not the protocol.
- **No replies.** The printer sends nothing on the bulk-IN endpoint. Model, firmware version,
  battery and status can only be read over Bluetooth. `usb_print.py --info` therefore reports
  only that a P15 is connected.
- **A job cut off in the middle of its bitmap** leaves the printer waiting for the missing
  columns; the start of the next job is consumed as those columns.

## Factory firmware behaviour, for reference

With factory firmware the P15 enumerates the same way and accepts the same bytes without any
error, and prints nothing. There is no way to tell the two firmwares apart over USB.

## If USB jobs are swallowed silently

- **The printer is switched off.** Plugged into USB it still shows a green LED, still appears
  as `09c7:00d1`, and still accepts data, which it discards. Switch it on.
- It has not been flashed, or was not power-cycled after flashing.
