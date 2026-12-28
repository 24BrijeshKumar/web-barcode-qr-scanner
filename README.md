# Barcode & QR Code Scanner Demo

A simple web-based scanner that reads QR codes and common barcodes using your device's camera. It runs entirely in the browser, with no build step or installation.

## Supported formats

- QR Code
- Data Matrix
- PDF 417
- Code 128
- Code 39
- EAN-13 / EAN-8
- UPC-A / UPC-E
- ITF

## Getting started

1. Download or clone this repository.
2. Serve the folder over HTTP or HTTPS. Opening `index.html` directly from disk may block camera access in some browsers. Any of these work:
   - VS Code: install the **Live Server** extension and click **Go Live**.
   - Command line: run `npx serve` in the project folder.
   - Or publish the folder with GitHub Pages.
3. Open the page and allow camera access when prompted.

## How to use

1. Click **Start Scanner**.
2. Point the camera at a QR code or barcode. On phones, the main (1x) back camera is used by default, not the ultrawide lens.
3. When a code is detected, you will hear a beep, and the format and text appear in the **Detected** box. Scanning resumes automatically after half a second.
4. Each scan is added to the **Scan History** list with its time. The list keeps the 50 most recent scans and scrolls.
5. To use a different camera (for example, a laptop webcam), choose it from the camera dropdown. The scanner restarts with that camera.
6. If the camera has a flashlight (most phones), a **Torch** button appears. Click it to turn the light on or off. It is hidden on devices without a torch, such as most laptops.
7. Click **Stop Scanner** to turn the camera off.

## Files

- `index.html`: page layout. Loads the scanner library from a CDN.
- `style.css`: styling for desktop and mobile screens.
- `app.js`: scanner logic, beep sound, and scan history.

## License

This project is released under the [MIT License](LICENSE). You are free to use, copy, modify, and share it for any purpose.

## Built with

- [html5-qrcode](https://github.com/mebjas/html5-qrcode) v2.3.8, loaded from jsDelivr
- Web Audio API for the beep sound
- The browser's native `BarcodeDetector` is used when available, with html5-qrcode's decoder as the fallback

## Troubleshooting

- **Camera does not start:** check that the browser has camera permission for this site.
- **Nothing is detected:** move the code into the square scan area, improve the lighting, and hold the camera steady.
- **Small 1D barcodes on thermal paper are missed:** the camera requests 1920×1080 with continuous autofocus where supported. Hold the paper flat, fill the square with the barcode, and use the Torch button in dim light. Results vary by device and browser.
- **Wrong camera on a phone:** select the back camera from the dropdown.
- **Wrong camera on a laptop:** the scanner skips virtual cameras (such as OBS or ManyCam) when it picks a camera automatically. Choose your webcam from the dropdown to be sure.
