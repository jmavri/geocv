import { useEffect, useRef, useState } from 'react'
import './App.css'

// I: Components
import CameraPreview from './components/CameraPreview.jsx'
import HUD from './components/HUD.jsx'
import MapPanel from './components/MapPanel.jsx'
import DebugPanel from './components/DebugPanel.jsx'
import MapOverlay from './components/MapOverlay.jsx'
import InstructionModal from './components/InstructionModal.jsx'
import GameOverModal from './components/GameOverModal.jsx'
import DebugBadge from './components/DebugBadge.jsx'

// I: Game
import { getState, setMapName, clearQueue, resetCompleted, subscribe } from './game/state.js'
import { startLoop, stopLoop } from './game/loop.js'
import { setWorldFeatures, handleGuess, finalizeGame } from './game/logic.js'

// I: CV
import { startDebugBridge, stopDebugBridge } from './services/cv/gestureBridge.debug.js'
import { startMappingBridge, stopMappingBridge } from './services/cv/gestureBridge.mapping.js'
import { startCvOrchestrator, stopCvOrchestrator } from './services/cv/orchestrator.js'

// I: Geo
import { findCountryAtLonLat } from './geo/hitTest.js'

// I: Maps
import { MAPSETS } from './constants/mapsets.js'

// I: Camera
import { wasCameraGrantedBefore } from './services/camera/manager.js'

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

// I: HeroUI
import {Select, SelectSection, SelectItem} from "@heroui/select";

/* const LogoPath = require('../public/logo.png') */

function App() {

  const [snap, setSnap] = useState(() => getState());
  useEffect(() => subscribe(setSnap), [])

  const firstVisit = getInstructionCompleted() !== true;
  const camEver    = wasCameraGrantedBefore();

  const projectionRef = useRef(null);
  const featuresRef = useRef(null);
  const width = 900, height = 540;

    // Auswahl persistieren
    const [mapset, setMapset] = useState(() => {
      const saved = localStorage.getItem("geocv:mapset");
      const found = MAPSETS.find(m => m.id === saved);
      return found || MAPSETS[0];
    });

    useEffect(() => {
      localStorage.setItem("geocv:mapset", mapset.id);
    }, [mapset]);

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
      //console.log(hit ? "Hit: " + (hit.properties?.name ?? hit.id) : "No country under crosshair");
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

  useEffect(() => {
      if (mapset?.label) setMapName(mapset.label);
  }, [mapset?.label]);

  useEffect(() => {    
    if (snap.phase === "running" && snap.timeLeft === 0) {
      finalizeGame("timeout");
    }
  }, [snap.phase, snap.timeLeft]);

  return (
    <>
{/* Container */}
  <div className="h-full w-full overflow-hidden bg-slate-950 text-white">
    <div className="h-full p-4 grid grid-cols-12 grid-rows-[auto,1fr,auto] gap-4 min-h-0 
        
        ">

      {/* Header with Picker */}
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

          {/* Mapset Picker */}
            <div className="flex items-center gap-2">
            

            <Select
              id="mapset"
              aria-label="Dataset"
              items={MAPSETS}                    // erwartet: [{ id, label, url, objects }, ...]
              selectedKeys={[mapset.id]}         // kontrolliert
              disallowEmptySelection
              label="Select a map🌍"
              size='sm'
              color="primary"
              onSelectionChange={(keys) => {
                const id = Array.from(keys)[0];
                const next = MAPSETS.find((m) => m.id === id) || MAPSETS[0];
                setMapset(next);
                setMapName(next.label);
                clearQueue();
                resetCompleted();
              }}
              // Optik
              variant="bordered"
              radius="md"
              className="w-56"
              classNames={{
                base: "text-white",
                label: "text-white/60",
                trigger:
                  "bg-black/30 border border-white/10 data-[hover=true]:bg-white/10 " +
                  "data-[focus=true]:ring-1 data-[focus=true]:ring-sky-400/40",
                value: "!text-white text-medium",
                listbox: "text-white",
                popoverContent: "bg-slate-900 border border-white/10",
              }}
            >
              {(item) => (
                <SelectItem
                  key={item.id}
                  className="text-white data-[hover=true]:bg-white/10"
                >
                  {item.label}
                </SelectItem>
              )}
            </Select>
          </div>
          
            <button 
              onClick={restartInstruction}
              className="justify-self-end flex gap-1 items-center text-xs font-thin opacity-70 whitespace-nowrap p-2 rounded-md hover:bg-white/15 hover:text-sky-300">
              <QuestionmarkIcon className="h-4 w-4" title="Instructions" />
              <p>Instructions</p>
            </button>
          
        </div>
      </header>



      {showInstruction && (
        <InstructionModal
        open={showInstruction}
        onClose={() => setShowInstruction(false)}                 // nur schließen (Flag bleibt)
        onComplete={() => {                                       // Finish
          setInstructionCompleted(true);
          setShowInstruction(false);
        }}
        />
      )}

      {/* Map View */}
      <MapPanel
        key={mapset.id}
        width={width}
        height={height}
        onProjectionChange={(p) => (projectionRef.current = p)}
        onFeaturesLoaded={(f) => { featuresRef.current = f; setWorldFeatures(f); }}
        dataSource={mapset}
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


      <GameOverModal />

      <DebugBadge/>

    </div>
  </div>

  {/* Optional: kleines Utility für die Logo-Animation */}
  <style>{`.animate-spin-slow{animation:spin 8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`}</style>

    </>
  )
}

export default App
