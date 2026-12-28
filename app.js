// Barcode & QR code scanner demo built on html5-qrcode.
// The library is loaded globally from the CDN script in index.html.

const READER_ID = "reader";
const RESUME_DELAY_MS = 500; // wait before scanning again after a detection
const MAX_HISTORY = 50;

// Formats to detect: common 2D codes and 1D barcodes
const FORMATS = [
  Html5QrcodeSupportedFormats.QR_CODE,
  Html5QrcodeSupportedFormats.DATA_MATRIX,
  Html5QrcodeSupportedFormats.PDF_417,
  Html5QrcodeSupportedFormats.CODE_128,
  Html5QrcodeSupportedFormats.CODE_39,
  Html5QrcodeSupportedFormats.EAN_13,
  Html5QrcodeSupportedFormats.EAN_8,
  Html5QrcodeSupportedFormats.UPC_A,
  Html5QrcodeSupportedFormats.UPC_E,
  Html5QrcodeSupportedFormats.ITF,
];

// DOM references
const toggleBtn = document.getElementById("toggle-btn");
const cameraSelect = document.getElementById("camera-select");
const statusEl = document.getElementById("status");
const resultBox = document.getElementById("result");
const resultFormat = document.getElementById("result-format");
const resultText = document.getElementById("result-text");
const historyList = document.getElementById("history");
const torchBtn = document.getElementById("torch-btn");

let scanner = null;     // current Html5Qrcode instance
let running = false;    // is the camera currently started?
let paused = false;     // true while showing a detection (between beep and resume)
let audioCtx = null;    // lazily created Web Audio context
let cameraLoaded = false;
let cameraList = [];     // cameras returned by Html5Qrcode.getCameras()
let torchFeature = null; // torch control for the active camera (null if unsupported)
let torchOn = false;     // current flashlight state
let resumeTimer = null;  // pending timeout that resumes scanning after a detection

function setStatus(message) {
  statusEl.textContent = message;
}

// Short beep generated with the Web Audio API (no audio file needed)
function playBeep() {
  try {
    audioCtx = audioCtx || new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    const now = audioCtx.currentTime;

    osc.type = "sine";
    osc.frequency.value = 1000;
    gain.gain.setValueAtTime(0.2, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.15); // fade out to avoid a click

    osc.connect(gain).connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  } catch (err) {
    // Audio is optional; ignore if the browser blocks it
  }
}

// Show the latest detection in the result card
function showResult(text, format) {
  resultFormat.textContent = format;
  resultText.textContent = text;
  resultBox.classList.remove("hidden");
}

// Add a timestamped entry to the top of the history list
function addToHistory(text, format) {
  const placeholder = historyList.querySelector(".empty");
  if (placeholder) placeholder.remove();

  const item = document.createElement("li");

  const meta = document.createElement("span");
  meta.className = "meta";
  meta.textContent = `${new Date().toLocaleTimeString()} · ${format}`;

  const value = document.createElement("span");
  value.className = "value";
  value.textContent = text; // textContent avoids injecting HTML from scanned data

  item.append(meta, value);
  historyList.prepend(item);

  while (historyList.children.length > MAX_HISTORY) {
    historyList.lastElementChild.remove();
  }
}

// Called by html5-qrcode for every successful decode
function onScanSuccess(decodedText, decodedResult) {
  if (paused) return;
  paused = true;

  const format = decodedResult?.result?.format?.formatName || "UNKNOWN";

  playBeep();
  showResult(decodedText, format);
  addToHistory(decodedText, format);
  setStatus("Code detected. Resuming in 0.5s...");

  // Pause scanning, then resume automatically after a short delay
  scanner.pause(true);
  resumeTimer = setTimeout(() => {
    resumeTimer = null;
    if (!running) return; // user stopped the scanner in the meantime
    scanner.resume();
    paused = false;
    setStatus("Scanning...");
  }, RESUME_DELAY_MS);
}

// Called for every frame that fails to decode. Intentionally ignored
// so that the UI and console are not flooded with errors.
function onScanFailure() {}

// Show the torch button only if the active camera supports a flashlight
function setupTorch() {
  try {
    const feature = scanner.getRunningTrackCameraCapabilities().torchFeature();
    if (!feature.isSupported()) return;
    torchFeature = feature;
    torchBtn.classList.remove("hidden");
  } catch (err) {
    // Capabilities unavailable (e.g. unsupported browser); keep the button hidden
  }
}

// Hide the torch button and turn the state back to off
function resetTorch() {
  torchFeature = null;
  torchOn = false;
  torchBtn.textContent = "Torch: Off";
  torchBtn.classList.remove("active");
  torchBtn.classList.add("hidden");
}

// Start the camera with the given config (facingMode or deviceId)
async function startCamera(cameraConfig) {
  scanner = new Html5Qrcode(READER_ID, {
    formatsToSupport: FORMATS,
    useBarCodeDetectorIfSupported: true, // use the native engine when the browser has one
    verbose: false,
  });

  // Higher resolution helps small 1D barcodes on thermal paper
  const supported = navigator.mediaDevices?.getSupportedConstraints?.() || {};
  // Higher resolution keeps thin 1D barcode bars sharp on thermal paper
  const videoConstraints = {
    ...cameraConfig,
    width: { ideal: 1920 },
    height: { ideal: 1080 },
  };
  // Continuous autofocus; only added where the browser reports support for it
  if (supported.focusMode) {
    videoConstraints.advanced = [{ focusMode: "continuous" }];
  }

  await scanner.start(
    cameraConfig,
    {
      fps: 15,
      videoConstraints,
      // Scan area: a square, 70% of the smaller viewport side
      qrbox: (w, h) => {
        const size = Math.floor(Math.min(w, h) * 0.7);
        return { width: size, height: size };
      },
    },
    onScanSuccess,
    onScanFailure
  );
  running = true;
  paused = false;
  setupTorch();
}

// Fill the camera dropdown once permission has been granted.
// Lists every camera (nothing is filtered out) and returns the list.
async function loadCameraList() {
  if (cameraLoaded) return cameraList;
  try {
    const cameras = await Html5Qrcode.getCameras();
    cameras.forEach((cam, i) => {
      const option = document.createElement("option");
      option.value = cam.id;
      option.textContent = cam.label || `Camera ${i + 1}`;
      cameraSelect.append(option);
    });
    cameraSelect.disabled = cameras.length === 0;
    cameraList = cameras;
    cameraLoaded = true;
  } catch (err) {
    console.warn("Could not list cameras:", err);
  }
  return cameraList;
}

// Pick the main (1x) rear camera by its label, avoiding ultrawide, tele, macro and virtual cameras
function pickPreferredCamera(cameras) {
  const excluded = ["wide", "ultra", "macro", "tele", "virtual"];
  const labelOf = (cam) => (cam.label || "").toLowerCase();

  // Rear cameras that are not special-purpose lenses or virtual devices
  const rear = cameras.filter((cam) => {
    const label = labelOf(cam);
    return (label.includes("back") || label.includes("rear")) && !excluded.some((w) => label.includes(w));
  });

  // Android labels the main lens as "camera2 0, facing back"
  const main = rear.find((cam) => labelOf(cam).includes("0")) || rear[0];
  if (main) return main;

  return cameras.find((cam) => !labelOf(cam).includes("virtual")) || cameras[0];
}

async function startScanner() {
  toggleBtn.disabled = true;
  setStatus("Starting camera...");

  // Resume the audio context here, since this runs from a user click
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();

  try {
    // No camera chosen yet: default to the preferred main rear camera
    if (!cameraSelect.value) {
      const preferred = pickPreferredCamera(await loadCameraList());
      if (preferred) cameraSelect.value = preferred.id;
    }

    // Without a camera list (e.g. permission not granted), let the browser pick the rear camera
    const selectedId = cameraSelect.value;
    const config = selectedId ? { deviceId: { exact: selectedId } } : { facingMode: "environment" };
    await startCamera(config);

    await loadCameraList();
    toggleBtn.textContent = "Stop Scanner";
    setStatus("Scanning...");
  } catch (err) {
    console.error("Failed to start camera:", err);
    setStatus("Could not access the camera. Check permissions and try again.");
  } finally {
    toggleBtn.disabled = false;
  }
}

async function stopScanner() {
  toggleBtn.disabled = true;
  running = false;
  paused = false;
  // Cancel a pending resume so it can't run against a new scanner instance
  clearTimeout(resumeTimer);
  resumeTimer = null;
  try {
    if (scanner) {
      await scanner.stop();
      scanner.clear();
    }
  } catch (err) {
    // Scanner may already be stopped; nothing to do
  } finally {
    scanner = null;
    resetTorch();
    toggleBtn.textContent = "Start Scanner";
    toggleBtn.disabled = false;
    setStatus("Scanner stopped. Press \"Start Scanner\" to resume.");
  }
}

// Switching cameras while running: restart with the new selection
cameraSelect.addEventListener("change", async () => {
  if (!running) return;
  await stopScanner();
  await startScanner();
});

toggleBtn.addEventListener("click", () => {
  if (running) {
    stopScanner();
  } else {
    startScanner();
  }
});

// Toggle the flashlight; keep the current state if the browser rejects the change
torchBtn.addEventListener("click", async () => {
  if (!torchFeature) return;
  const nextState = !torchOn;
  try {
    await torchFeature.apply(nextState);
    torchOn = nextState;
    torchBtn.textContent = torchOn ? "Torch: On" : "Torch: Off";
    torchBtn.classList.toggle("active", torchOn);
  } catch (err) {
    console.warn("Could not toggle torch:", err);
  }
});
