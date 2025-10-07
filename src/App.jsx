import { useEffect, useRef, useState, useLayoutEffect } from 'react'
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

// V 0.5 07/10/2025 01:45

function App() {

  const [snap, setSnap] = useState(() => getState());
  useEffect(() => subscribe(setSnap), [])

  const projectionRef = useRef(null);
  const featuresRef = useRef(null);
  const width = 900, height = 540;

  
  // Auswahl persistieren
  const [mapset, setMapset] = useState(() => {
    const saved = localStorage.getItem("geocv:mapset");
    const found = MAPSETS.find(m => m.id === saved);
    return found || MAPSETS[0];
  });

  useEffect(() => { localStorage.setItem("geocv:mapset", mapset.id); }, [mapset]);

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
{/* full-viewport wrapper, no scroll */}



{/* Container */}
  <div className="h-full w-full overflow-hidden bg-slate-950 text-white">
    <div className="h-full p-4 grid grid-cols-12 grid-rows-[auto,minmax(0,1fr),auto] gap-4 min-h-0 ">
      { /* grid-rows-[auto,1fr,auto] <=> grid-rows-[auto,minmax(0,1fr),auto] */}

      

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
          onProjectionChange={(p) => (projectionRef.current = p)}
          onFeaturesLoaded={(f) => { 
            featuresRef.current = f; 
            const arr = Array.isArray(f) ? f : (f?.features ?? []);
            setWorldFeatures(arr); }}
          dataSource={mapset}
        >
        <MapOverlay 
          mapset={mapset}
          onSelectMapset={(id) => {
          const next = MAPSETS.find((m) => m.id === id) || MAPSETS[0];
          setMapset(next);
          setMapName(next.label);
          clearQueue();
          resetCompleted();
          }}
          onInstructions={restartInstruction}
          />
        </MapPanel>

      {/* Sidebar (HUD + Camera) */}
      <aside className="col-span-12 lg:col-span-3 grid grid-rows-[minmax(190px,300px)_minmax(160px,200px)_minmax(80px,1fr)] gap-4 h-[80dvh] min-h-0">
      {/* // h-full <=> h-[80dvh] */}
      {/* // grid-rows-[auto,auto,1fr] <=> grid-rows-[250px,180px,1fr] */}



                    <HUD className='h-full'/>



          <CameraPreview
            className='h-full min-h-0'
            onReady={(stream) => {}}
            onPermissionChange={(s) => {}}
            onError={(e) => console.error(e)}
          />


          <DebugPanel className="min-h-0"/>

        
      </aside>

      <footer 
          className="col-span-12 shrink-0 relative z-10
          rounded-xl border border-white/10 bg-white/5
          px-2 py-1.5 text-center text-[11px] md:text-xs opacity-80">
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            onClick={restartInstruction}
            className="inline-flex items-center gap-1 px-2 py-1 rounded-md hover:bg-white/15 hover:text-sky-300"
            aria-label="Open instructions"
          >
            <QuestionmarkIcon className="h-4 w-4" title="Instructions" />
            <span className="hidden sm:inline">Instructions</span>
          </button>
          <span>·</span>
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


    </div>
  </div>



  <DebugBadge/>
    </>
  )
}

export default App
