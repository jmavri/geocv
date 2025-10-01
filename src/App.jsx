import { useEffect, useRef, useState } from 'react'
import reactLogo from './assets/react.svg'
import viteLogo from '/vite.svg'
import './App.css'

// I: Components
import CameraPreview from './components/CameraPreview.jsx'
import HUD from './components/HUD.jsx'
import MapPanel from './components/MapPanel.jsx'
import DebugPanel from './components/DebugPanel.jsx'
import MapOverlay from './components/MapOverlay.jsx'

// I: Game
import { getState } from './game/state.js'
import { startLoop, stopLoop } from './game/loop.js'
import { setWorldFeatures, handleGuess } from './game/logic.js'

// I: CV
import { startDebugBridge, stopDebugBridge } from './services/cv/gestureBridge.debug.js'
import { startMappingBridge, stopMappingBridge } from './services/cv/gestureBridge.mapping.js'

// I: Geo
import { findCountryAtLonLat } from './geo/hitTest.js'

// I: Input
import { enableKeyboard, disableKeyboard } from './input/keyboard.js'

// I: Icons
import { GithubIcon, QuestionmarkIcon } from './assets/icons/icons.jsx'

// I: InstructionHelpers
import {
  getInstructionCompleted,
  setInstructionCompleted,
  resetInstructionFlag,
} from "./utils/instructionFlag.js";

/* const LogoPath = require('../public/logo.png') */

function App() {
  const projectionRef = useRef(null);
  const featuresRef = useRef(null);
  const width = 900, height = 540;

  const [showInstruction, setShowInstruction] = useState(() => getInstructionCompleted() !== true);

  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "geocv:instructionCompleted") {
        setShowInstruction(e.newValue !== "true");
      }
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const completeInstruction = () => {
    setInstructionCompleted(true);
    setShowInstruction(false);
  };

  const restartInstruction = () => {
    resetInstructionFlag();
    setShowInstruction(true);
  };

  useEffect(() => {
    enableKeyboard();
    startLoop({
    onPin: () => {
      const proj = projectionRef.current;
      const feats = featuresRef.current;
      if (!proj || !feats) return;

      const { canvas, aim } = getState();
      const px = [canvas.width / 2 + aim.x, canvas.height / 2 + aim.y];
      const lonlat = proj.invert(px);
      if (!lonlat) return;

      const hit = findCountryAtLonLat(feats, lonlat);
      handleGuess(hit);
      console.log(hit ? "Hit: " + (hit.properties?.name ?? hit.id) : "No country under crosshair");
    },
    });
    startDebugBridge();
    startMappingBridge();
    return () => {
      stopDebugBridge();
      stopMappingBridge();
      stopLoop();
      disableKeyboard();
    }
  }, [])

  return (
    <>
{/* Container */}
  <div className="h-full w-full overflow-hidden bg-slate-950 text-white">
    <div className="h-full p-4 grid grid-cols-12 grid-rows-[auto,1fr,auto] gap-4 min-h-0 
        
        ">

      {/* Header */}
      <header id="header" className="col-span-12 rounded-xl border border-white/10 bg-white/5 px-3 py-2
        
      ">
        <div className="grid grid-cols-[auto_1fr_auto] items-center gap-3
          
        ">
          <div className="flex items-center gap-2 min-w-0">
            <a href="/" aria-label="Home">
              <img src="/logo.png" alt="GeoCV Logo" className="h-10 w-10 rounded-md object-contain" draggable="false" />
            </a>
            <h1 className="truncate text-lg font-semibold tracking-tight">GeoCV</h1>
          </div>
          
            <button className="justify-self-end flex gap-1 items-center text-xs font-thin opacity-70 whitespace-nowrap p-2 rounded-md hover:bg-white/15 hover:text-sky-300">
              <QuestionmarkIcon className="h-4 w-4" title="Instructions" />
              <p>Instructions</p>
            </button>
          
        </div>
      </header>



      {showInstruction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
          <div className="w-full max-w-md rounded-xl bg-white/10 p-4 ring-1 ring-white/15">
            <h2 className="text-lg font-semibold mb-2">Kurz-Intro</h2>
            <p className="text-sm opacity-85">
              Bewege den Cursor mit der Hand, zoome später per Geste, und &quot;Open Hand&quot; setzt den Guess.
            </p>
            <div className="mt-4 flex justify-end gap-2">
              <button
                className="rounded-md px-3 py-1.5 text-sm bg-white/10 hover:bg-white/15"
                onClick={() => setShowInstruction(false)} // nur schließen (ohne Flag)
              >
                Später
              </button>
              <button
                className="rounded-md px-3 py-1.5 text-sm bg-emerald-500/80 hover:bg-emerald-500 text-black"
                onClick={completeInstruction} // Flag setzen
              >
                Verstanden
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Map View */}
      <MapPanel
        width={width}
        height={height}
        onProjectionChange={(p) => (projectionRef.current = p)}
        onFeaturesLoaded={(f) => { featuresRef.current = f; setWorldFeatures(f); }}
      >
        <MapOverlay />
      </MapPanel>

      {/* Sidebar (HUD + Camera) */}
      <aside className="col-span-12 lg:col-span-3 grid grid-rows-[auto,auto,1fr] gap-4 h-full min-h-0">

        <HUD className='shrink-0'/>

        
          <CameraPreview
            className=''
            onReady={(stream) => {}}
            onPermissionChange={(s) => {}}
            onError={(e) => console.error(e)}
          />

          <DebugPanel className="min-h-0"/>
        
      </aside>

      {/* Footer / Docs Placeholder (optional) */}
      { /* Move into dedic file */}
      <footer className="col-span-12 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center text-xs opacity-80">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <span>© {new Date().getFullYear()}</span>
        <span>·</span>
        <a
          href="https://github.com/jmavri"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 hover:text-sky-300"
          aria-label="Panagiotis Mavridis auf GitHub"
        >
          <GithubIcon className="h-6 w-6" title="GitHub" />
          <span>Panagiotis Mavridis</span>
        </a>
        <span>·</span>
        <a
          href="mailto:panagiotis.mavridis@cons-as.de?subject=GeoCV%20is%20awesome!"
          className="underline hover:text-sky-300"
        >
          panagiotis.mavridis@cons-as.de
        </a>
      </div>
    </footer>


    </div>
  </div>

  {/* Optional: kleines Utility für die Logo-Animation */}
  <style>{`.animate-spin-slow{animation:spin 8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`}</style>

    </>
  )
}

export default App
