// src/services/camera/useCamera.js
import { useEffect, useState } from "react";
import { subscribeCamera, getCameraState } from "./manager";

export function useCamera() {
    const [snap, setSnap] = useState(() => getCameraState());
    useEffect(() => {
        const unsub = subscribeCamera(setSnap);
        return () => unsub();
    }, []);
    return snap; // { status, stream, constraints, error }
}
