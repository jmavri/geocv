// src/components/CameraPreview.jsx
import { useEffect, useRef, useState } from "react";

// CAMERA
import { startCamera, stopCamera, attachToVideo } from "../services/camera/manager";
import { useCamera } from "../services/camera/useCamera";

// CV runtime + Hub
import { startCV, stopCV, setCVMirrorX, subscribeCV } from "../services/cv/manager.js";

// Gestures
import { useGesture } from "../services/cv/useGesture";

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

  // --- Toggle: Start/Stop für Kamera + CV zusammen ---
  const isCamOn = (status === "granted");
  const isOn    = isCamOn && cvOn;

  const toggleAll = async () => {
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
  };

  useEffect(() => {
    const unsub = subscribeCV((s) => setCvStatus(s.status));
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


    const isCvOn = cvStatus === "on";

  return (
    <div className={`flex flex-col gap-2 ${className}`}>

      {/* Video-Card */}
      <div className={`relative rounded-md border border-white/10 bg-black/40 overflow-hidden ${ringClass}`}>
        <video
          ref={videoRef}
          className="block h-40 w-full object-cover -scale-x-100" /* Anzeige flippen */
          muted
          playsInline
          autoPlay
        />

        {/* Dot-Overlay (gespiegelt wie Video) */}
        <div className="pointer-events-none absolute inset-0 ">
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
          pinch: {pinch.active ? "1" : "0"} · str: {pinch.strength.toFixed(2)} · n: {pinch.norm.toFixed(2)}
        </div>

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
      <div className="flex justify-center">
              <button
                type="button"
                onClick={toggleAll}
                disabled={busy}
                className="rounded-md border border-white/10 bg-white/10 hover:bg-white/15 disabled:opacity-60 px-3 py-1.5 text-sm"
              >
                {isOn ? "Stop" : "Start"}
              </button>
      </div>
    </div>
  );
}
