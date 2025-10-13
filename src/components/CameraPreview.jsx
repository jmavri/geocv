// src/components/CameraPreview.jsx
import { useEffect, useRef, useState } from "react";

// CAMERA
import { startCamera, stopCamera, attachToVideo } from "../services/camera/manager";
import { useCamera } from "../services/camera/useCamera";

// CV runtime + Hub
import { startCV, stopCV, setCVMirrorX, subscribeCV } from "../services/cv/manager.js";

// Gestures
import { useGesture } from "../services/cv/useGesture";

// Components
import FinetuningModal from "./FinetuningModal.jsx";

// Icons
import { VideoIcon, RocketIcon } from "../assets/icons/icons.jsx";

// DEBUG
import { cvlog } from "../utils/cvDebug.js";
const log = cvlog('PREVIEW');

// DOT_COLORS
const DOT_STYLES = {
  cyan:    "bg-cyan-400/80 ring-cyan-300",
  rose:    "bg-rose-400/80 ring-rose-500",
  emerald: "bg-emerald-400/80 ring-emerald-300",
  amber:   "bg-amber-400/80 ring-amber-300",
  violet:  "bg-violet-400/80 ring-violet-300",
};
const PALETTE = Object.keys(DOT_STYLES);

export default function CameraPreview({
  autoStart = true,
  className = "",           // (error) => void
}) {

  const videoRef = useRef(null);
  const { status, stream } = useCamera();
  
  const [ cvStatus, setCvStatus ] = useState("off");

    
  // --- State für CV-Status + Busy-Flag ---
  const [cvOn, setCvOn] = useState(false);
  const [busy, setBusy] = useState(false);
  const [showCvLoader, setShowCvLoader] = useState(false);
  const [cvAlive, setCvAlive] = useState(false);

  // --- Toggle: Start/Stop für Kamera + CV zusammen ---
  const isCamOn = status === "granted";
  const isOn = isCamOn && cvAlive;

  const [showFinetuning, setShowFinetuning] = useState(false);

/*   const toggleAll = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (isOn) {
        // Stop: zuerst CV, dann Kamera
        stopCV();
        await Promise.resolve(stopCamera());
        setCvOn(false);
      } else {
        // Start: zuerst Kamera, dann CV
        await Promise.resolve(startCamera());
        await startCV();           // <- deine lokale async startCV (Controller + Detectors)
        setCvOn(true);
      }
    } catch (e) {
      console.error("Toggle failed:", e);
    } finally {
      setBusy(false);
    }
  }; */

  const toggleAll = async () => {
    if (busy) return;
    setBusy(true);
    try {
      if (isOn) {
        stopCV();
        await Promise.resolve(stopCamera());
      } else {
        if (!isCamOn) await Promise.resolve(startCamera());
        if (!cvAlive) await startCV();
      }
    } catch (e) {
      console.error("Toggle failed:", e);
    } finally {
      setBusy(false);
    }
  };
  

/*   const toggleAll = async () => {
    if (busy) return;
    setBusy(true);
    try {
      log('toggle', { isOn, camStatus: status, cvStatus });
      if (isOn) await stopCvOrchestrator();
      else      await startCvOrchestrator();
    } catch (e) {
      log('toggle ✗', e);
    } finally {
      setBusy(false);
    }
  }; */

  useEffect(() => {
    const unsub = subscribeCV((s) => {
      log('cv status ->', s.status);
      setCvStatus(s.status)
    });
    // fürs Front-Cam-UI: Spiegeln in der CV-Logik (overlay bleibt ungespiegelt)
    setCVMirrorX(true);
    return () => unsub();
  }, []);
  

  // Mount Stream to Video
  useEffect(() => {
    attachToVideo(videoRef.current);
  }, [stream]);

  // CAMERA AUTOSTART
  useEffect(() => {
    if (!autoStart) return;
    startCamera().catch(() => {});
    return () => stopCamera();
  }, [autoStart]);

  
  // GESTURES
  const pinch = useGesture("pinch") || { active: false, strength: 0, norm: 1 };
  const cursor = useGesture("cursor");
  const openHand = useGesture("openHand");
  const perf = useGesture("perf");
  
  // mirror latest gesture payloads into refs
  const perfRef = useRef(null);
  const cursorRef = useRef(null);
  const openHandRef = useRef(null);
  useEffect(() => { perfRef.current = perf; }, [perf]);
  useEffect(() => { cursorRef.current = cursor; }, [cursor]);
  useEffect(() => { openHandRef.current = openHand; }, [openHand]);
  
  const statsRef = useRef({ lastTs: 0, lastX: null, lastY: null, v: 0, deltas: [], dwellStart: null });
  const [overlay, setOverlay] = useState({ fps: 0, detectMs: 0, speed: 0, jitter: 0, dwellMs: 0 });

  useEffect(() => {
    let offTimer;
    const aliveNow = (cvStatus === "on") || (perf?.fps > 0) || Boolean(cursor?.active);
    if (aliveNow) {
      setCvAlive(true);
      if (offTimer) clearTimeout(offTimer);
    } else {
      offTimer = setTimeout(() => setCvAlive(false), 600); // small hysteresis
    }
    return () => clearTimeout(offTimer);
  }, [cvStatus, perf?.fps, cursor?.active]);
  
useEffect(() => {
  if ((overlay.fps ?? 0) > 0) log('fps > 0 ✓', overlay.fps);
}, [overlay.fps]);

useEffect(() => {
  const id = setInterval(() => {
    const now = performance.now();
    const dt = (now - (statsRef.current.lastTs || now)) / 1000 || 0.016;

    const p = perfRef.current;
    const c = cursorRef.current;
    const o = openHandRef.current;

    // Perf
    const fps = p?.fps ?? 0;
    const detectMs = p?.detectMs ?? 0;

    // Cursor speed + jitter
    let speed = statsRef.current.v;
    let jitter = overlay.jitter;
    if (c?.active && statsRef.current.lastX != null) {
      const dx = c.x - statsRef.current.lastX;
      const dy = c.y - statsRef.current.lastY;
      speed = Math.hypot(dx, dy) / dt;

      const d = Math.hypot(dx, dy);
      const deltas = [...statsRef.current.deltas, d].slice(-30);
      const mean = deltas.reduce((a,b)=>a+b,0)/(deltas.length||1);
      jitter = Math.sqrt(deltas.reduce((s,v)=>s+(v-mean)**2,0)/(deltas.length||1));
      statsRef.current.deltas = deltas;
    }

    // Open-hand dwell
    if (o?.edge === "rise") statsRef.current.dwellStart = now;
    if (o?.active === false) statsRef.current.dwellStart = null;
    const dwellMs = statsRef.current.dwellStart ? (now - statsRef.current.dwellStart) : 0;

    statsRef.current.lastTs = now;
    statsRef.current.lastX  = c?.x ?? null;
    statsRef.current.lastY  = c?.y ?? null;
    statsRef.current.v      = speed;

    // functional update so React always applies it
    setOverlay(s => ({ ...s, fps, detectMs, speed, jitter, dwellMs }));
  }, 120);

  return () => clearInterval(id);
}, []); // <-- no deps


/*   useEffect(() => {
    if (cvStatus === "starting") {
      setShowCvLoader(true);
    } else if (cvStatus === "on" || cvStatus === "error" || cvStatus === "off") {
      // small delay so it doesn’t flicker
      const t = setTimeout(() => setShowCvLoader(false), 200);
      return () => clearTimeout(t);
    }
  }, [cvStatus]); */

  useEffect(() => {
    setShowCvLoader(cvStatus === "starting" && !cvAlive);
  }, [cvStatus, cvAlive]);
  



  // Dot-Picker START
  const [dotColor, setDotColor] = useState(() => localStorage.getItem("dotColor") || "cyan");
  const [pickerOpen, setPickerOpen] = useState(false);
  const pickerRef = useRef(null);

  useEffect(() => localStorage.setItem("dotColor", dotColor), [dotColor]);

  useEffect(() => {
    if (!pickerOpen) return;
    const onClickAway = (e) => {
      if (!pickerRef.current) return;
      if (!pickerRef.current.contains(e.target)) setPickerOpen(false);
    };
    window.addEventListener("mousedown", onClickAway);
    return () => window.removeEventListener("mousedown", onClickAway);
  }, [pickerOpen]);
  // Dot-Picker END

  // UI-Ring
  const ringClass =
    status === "granted" ? "ring-2 ring-cyan-400/30" :
    status === "prompt"  ? "ring-2 ring-amber-400/40" :
    status === "denied"  ? "ring-2 ring-amber-500/50" :
    status === "error"   ? "ring-2 ring-rose-500/50" : "";

  const statusClass =
    status === "granted" ? "text-emerald-400"
    : status === "idle"    ? "text-emerald-100"
    : status === "prompt"  ? "text-white/70"
    : status === "denied"  ? "text-amber-400"
    : status === "error"   ? "text-rose-400"
    : "text-white";



    const isCvOn = cvStatus === "on";

  return (
    <div className={`grid grid-rows-[1fr_auto] gap-2 ${className}`}>

      {/* Video-Card */}
      <div className={`relative h-full min-h-0 rounded-md border border-white/10 bg-black/40 overflow-hidden ${ringClass}`}>
        <video
          ref={videoRef}
          className="block h-full w-full object-cover -scale-x-100" /* Anzeige flippen */
          muted
          playsInline
          autoPlay
        />

        {/* CV Loading overlay */}
          <div
            className={`absolute inset-0 grid place-items-center bg-black/50 backdrop-blur-sm transition-opacity duration-250 z-100
                        ${showCvLoader ? "opacity-100" : "opacity-0 pointer-events-none"}`}
            aria-hidden={!showCvLoader}
          >
            <div className="flex items-center gap-2 text-white text-xs font-medium">
              <span className="h-4 w-4 rounded-full border border-white/30 border-t-white animate-spin" />
              <span>{cvStatus === "starting" ? "Starting computer vision…" : "Loading…"}</span>
            </div>
          </div>

        {/* Dot-Overlay (gespiegelt wie Video) */}
        <div className="pointer-events-none absolute inset-0 z-20">
          {cursor?.active && (
            <div
              className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 shadow ${DOT_STYLES[dotColor]}`}
              style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }}
            />
          )}
        </div>

        {/* Dot-Farbpicker (nicht gespiegelt) */}
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1 pointer-events-auto">
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            title="Select Dot Color"
            className={`h-3 w-3 rounded-full ring-2 ring-white/20 shadow-sm transition hover:ring-white/40 ${DOT_STYLES[dotColor]}`}
            aria-expanded={pickerOpen}
            aria-haspopup="true"
          />
          {pickerOpen && (
            <div
              ref={pickerRef}
              className="flex items-center gap-1.5 rounded-md bg-black/50 px-1.5 py-1 backdrop-blur-sm ring-1 ring-white/10"
            >
              {PALETTE.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => { setDotColor(c); setPickerOpen(false); }}
                  title={c}
                  className={`h-4 w-4 rounded-full ring-2 transition-transform hover:scale-110 focus:scale-110 ${DOT_STYLES[c]} ${
                    c === dotColor ? "outline outline-1 outline-white/50" : ""
                  }`}
                  aria-label={`Dot color ${c}`}
                />
              ))}
            </div>
          )}
        </div>


        {/* Overlay bottom-right */}
        <div className="absolute bottom-2 right-2 rounded bg-black/50 px-2 py-1 text-[10px] font-mono z-10"> {/* CHANGE THESE STATS TO GENERAL */}
          <div></div>
          FPS {overlay.fps?.toFixed(0)} • detect {overlay.detectMs?.toFixed(1)}ms · speed {overlay.speed.toFixed(2)}
        </div>


          {/* Top-left control (below dots) */}
          <button
            type="button"
            onClick={toggleAll}
            title={isOn ? "Stop camera" : "Start camera"}
            aria-label={isOn ? "Stop camera" : "Start camera"}
            className={`absolute top-1.5 left-1.5 z-10 rounded-md bg-black/40 ring-1 ring-white/10
                        px-1.5 py-1 backdrop-blur-sm hover:bg-black/50 active:scale-[0.98]`}
          >
            <VideoIcon className={`h-4 w-4 ${statusClass}`} />
          </button>
          <button
            type="button"
            onClick={() => setShowFinetuning((v) => !v)}
            title={"Fine tune parameters"}
            aria-label={"Tuning parameters"}
            className={`absolute bottom-1.5 left-1.5 z-10 rounded-md bg-black/40 ring-1 ring-white/10
                        px-1.5 py-1 backdrop-blur-sm hover:bg-black/50 active:scale-[0.98]`}
          >
            <RocketIcon className={`h-4 w-4 text-blue-400 hover:text-blue-700`} />
          </button>
      </div>
        
      


      {/* Status + Controls */}
      <div className="text-xs opacity-70 text-center">
        Camera:&nbsp;
        {status === "idle"    && <span className="text-emerald-100">ready</span>}
        {status === "prompt"  && <span>asking for permission…</span>}
        {status === "granted" && <span className="text-emerald-400">active</span>}
        {status === "denied"  && <span className="text-amber-400">blocked</span>}
        {status === "error"   && <span className="text-rose-400">ERROR</span>}
      </div>



      {/* Controls */}
{/*       <div className="flex justify-center">
        <Button
          onClick={toggleAll}
          type="button"
          isDisabled={busy}
          radius="md"
          size="sm"
          color="primary"
        >
          {isOn ? "Stop" : "Start"}
        </Button>
      </div> */}
    <FinetuningModal
      open={showFinetuning}
      onClose={() => setShowFinetuning(false)}
      onComplete={() => {
        // optional: notify the app that settings changed
        // e.g., dispatch an event or set a version state to re-pull localStorage
        setShowFinetuning(false);
      }}
    />
    </div>
  );
}
