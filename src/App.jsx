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

/* const LogoPath = require('../public/logo.png') */

function App() {
  const projectionRef = useRef(null);
  const featuresRef = useRef(null);
  const width = 900, height = 540;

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
          <div className="justify-self-end text-xs font-thin opacity-70 whitespace-nowrap">Instructions HERE</div>
        </div>
      </header>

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
      <footer className="col-span-12 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-center text-xs opacity-60">
        © 2025 <a target='_blank' href='https://github.com/jmavri' className='hover:text-sky-300'>Panagiotis Mavridis</a> · <a href="mailto:panagiotis.mavridis@cons-as.de?subject=GeoCV is awesome!" className='underline hover:text-sky-300'>panagiotis.mavridis@cons-as.de</a>
      </footer>

    </div>
  </div>

  {/* Optional: kleines Utility für die Logo-Animation */}
  <style>{`.animate-spin-slow{animation:spin 8s linear infinite}@keyframes spin{to{transform:rotate(360deg)}}`}</style>

    </>
  )
}

export default App
