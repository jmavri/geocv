// src/components/CameraPreview.jsx
import { useEffect, useRef, useState } from "react";

// CV runtime + Hub
import { createHandController } from "../services/cv/controller";
import { useGesture } from "../services/cv/useGesture";
import { emitGesture } from "../services/cv/gestureBus";
import { runDetectors } from "../services/cv/detectors";
import { ENABLED_GESTURES } from "../services/cv/gestures.config";

// DOT_COLORS
const DOT_STYLES = {
  cyan:    "bg-cyan-400/80 ring-cyan-300",
  rose:    "bg-rose-400/80 ring-rose-500",
  emerald: "bg-emerald-400/80 ring-emerald-300",
  amber:   "bg-amber-400/80 ring-amber-300",
  violet:  "bg-violet-400/80 ring-violet-300",
};
const PALETTE = ["cyan", "rose", "emerald", "amber", "violet"];

export default function CameraPreview({
  autoStart = true,
  constraints = { video: { facingMode: "user" } },
  className = "",
  onReady,                 // (stream) => void
  onPermissionChange,      // ('granted' | 'denied' | 'prompt' | 'error') => void
  onError,                 // (error) => void
}) {

  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const prevActiveRef = useRef(false);
  const controllerRef = useRef(null);
  
  
  const [status, setStatus] = useState("idle"); // idle | prompt | granted | denied | error
  const [cvOn, setCvOn] = useState(false);
  

  const pinch = useGesture("pinch") || { active: false, strength: 0, norm: 1 };

  const cursor = useGesture("cursor");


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


  // CAMERA START/STOP
  async function start() {
    try {
      setStatus("prompt");
      onPermissionChange?.("prompt");

      // existierende Streams sauber schließen
      stop();

      const stream = await navigator.mediaDevices.getUserMedia(constraints);
      streamRef.current = stream;

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      setStatus("granted");
      onPermissionChange?.("granted");
      onReady?.(stream);
    } catch (err) {
      // Heuristik: abgelehnt vs. kein Gerät vs. anderes
      const name = err?.name || "";
      const denied = name === "NotAllowedError" || name === "SecurityError";
      setStatus(denied ? "denied" : "error");
      onPermissionChange?.(denied ? "denied" : "error");
      onError?.(err);
    }
  }

  function stop() {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) track.stop();
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }

  useEffect(() => {
    if (autoStart) start();
    return () => stop();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [autoStart]);


  // CV an/aus (Controller feuert nur in den Hub)
  const startCV = async () => {
    const video = videoRef.current;
    if (!video) return;

    // Controller lazy erzeugen
    if (!controllerRef.current) {
      controllerRef.current = createHandController({
       /*  onPinch: (p) => emitGesture("pinch", p), */
        onFrame: (lms) => {
          const out = runDetectors(lms, {mirrorX: true});
          for (const [name, payload] of Object.entries(out)) {
            if (ENABLED_GESTURES.has(name)) emitGesture(name, payload);
          }
        }
      });
    }

    // Warten bis Videodaten vorliegen
    if (video.readyState < 2) {
      await new Promise((resolve) => {
        const onReady = () => {
          video.removeEventListener("loadeddata", onReady);
          resolve();
        };
        video.addEventListener("loadeddata", onReady, { once: true });
      });
    }

    if (video.paused) {
      try { await video.play(); } catch {}
    }

    controllerRef.current.start(video);
    setCvOn(true);
  };

  const stopCV = () => {
    controllerRef.current?.stop();
    setCvOn(false);
  };


// UI classes
  const ringClass = cvOn
    ? (pinch.active ? "ring-2 ring-emerald-400/60" : "ring-2 ring-cyan-400/30")
    : "";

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
        <div className="pointer-events-none absolute inset-0 -scale-x-100">
          {cursor?.active && (
            <div
              className={`absolute h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full ring-2 shadow ${DOT_STYLES[dotColor]}`}
              style={{ left: `${cursor.x * 100}%`, top: `${cursor.y * 100}%` }}
            />
          )}
        </div>

         {/* Toggle-Button + (optionaler) Picker — NICHT gespiegelt */}
        <div className="absolute top-1.5 right-1.5 flex items-center gap-1 pointer-events-auto">
          {/* Toggle */}
          <button
            type="button"
            onClick={() => setPickerOpen((v) => !v)}
            title="Dot-Farbe wählen"
            className={`h-6 w-6 rounded-full ring-2 ring-white/20 shadow-sm transition hover:ring-white/40 ${DOT_STYLES[dotColor]}`}
            aria-expanded={pickerOpen}
            aria-haspopup="true"
          />

          {/* Picker-Popover */}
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
        <div className="absolute bottom-2 right-2 rounded bg-black/50 px-2 py-1 text-[10px] font-mono"> {/* CHANGE THESE STATS TO GENERAL */}
          pinch: {pinch.active ? "1" : "0"} · str: {pinch.strength.toFixed(2)} · n: {pinch.norm.toFixed(2)}
        </div>
      </div>


      {/* Status */}
      <div className="text-xs opacity-70 text-center">
        Camera:&nbsp;
        {status === "idle" && <span>ready</span>}
        {status === "prompt" && <span>asking for permission…</span>}
        {status === "granted" && <span className="text-emerald-400">active</span>}
        {status === "denied" && <span className="text-amber-400">blocked</span>}
        {status === "error" && <span className="text-red-400">ERROR</span>}
      </div>


      {/* Controls */}
      <div className="flex gap-2 justify-center"> {/* DECOUPLE START STOPP AND BIND TO ONE CV START BUTTON */}
        <button type="button" onClick={start} className="rounded-md border border-1 border-white/10 hover:border-sky-900 bg-white/10 hover:bg-sky-600 px-3 py-1.5 text-sm">
          Start
        </button>
        <button type="button" onClick={stop} className="rounded-md border border-1 border-white/10 hover:border-sky-900 bg-white/10 hover:bg-sky-600 px-3 py-1.5 text-sm">
          Stop
        </button>
        <button
          type="button"
          onClick={cvOn ? stopCV : startCV}
          className="rounded-md border border-1 border-white/10 hover:border-sky-900 bg-white/10 hover:bg-sky-600 px-3 py-1.5 text-sm"
        >
          {cvOn ? "CV Stop" : "CV Start"}
        </button>
      </div>
    </div>
  );
}
