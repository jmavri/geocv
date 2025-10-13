// src/components/FinetuningModal.jsx
import { useState, useEffect, useRef} from "react";
import {
    Modal, ModalContent, ModalHeader, ModalBody, ModalFooter,
    Button, Checkbox, Progress, Kbd, Slider
} from "@heroui/react";
import TuningSlider from "./TuningSlider";

import {set, resetToDefaults} from "../tuning/settings.js"

export default function FinetuningModal({
    open,
    onClose,
    onComplete
}) {

    const [renderKey, setRenderKey] = useState(0);
    const wasOpenRef = useRef(false);

    useEffect(() => {
        if (open && !wasOpenRef.current) {
        setRenderKey(k => k + 1);   // force remount on open
        }
        wasOpenRef.current = open;
    }, [open]);

    const refAimSpeed   = useRef(null);
    const refGainX      = useRef(null);
    const refGainY      = useRef(null);
    const refExp        = useRef(null);
    const refDeadzone   = useRef(null);
    const refSmoothing  = useRef(null);
    const refPinDwell   = useRef(null);
    const refPinCooldown= useRef(null);

    const allRefs = [
        refAimSpeed, refGainX, refGainY, refExp,
        refDeadzone, refSmoothing, refPinDwell, refPinCooldown
    ];

    const handleSave = () => {
        // Save all sliders that exist in the modal
        set("AIM_SPEED_PX_PER_SEC", refAimSpeed.current.getValue());
        set("GAIN_X", refGainX.current.getValue());
        set("GAIN_Y", refGainY.current.getValue());
        set("EXP", refExp.current.getValue());
        set("DEADZONE", refDeadzone.current.getValue());
        set("SMOOTH_ALPHA", refSmoothing.current.getValue());
        set("PIN_DWELL_MS", refPinDwell.current.getValue());
        set("PIN_COOLDOWN_MS", refPinCooldown.current.getValue());

        onComplete?.();
        onClose?.();
    };

    const handleStandard = () => {
        // 1) clear storage + refresh global cache/notify
        resetToDefaults();
        // 2) reset the sliders’ UI values immediately
        allRefs.forEach(r => r.current?.resetToDefault());
    };

    return (
        <Modal
            isOpen={open}
            onOpenChange={(v) => { if (!v) onClose?.(); }}
            placement="center"
            size="lg"
            backdrop="blur"
            classNames={{
            base: "bg-white/10 backdrop-blur-md border border-white/15",
            header: "border-b border-white/10",
            footer: "border-t border-white/10",
            }}>
            <ModalContent key={renderKey}>
                <ModalHeader className="flex-col items-start gap-1 mt-4">
                    <h3 className="text-lg font-semibold leading-tight">
                        Fine-tune Controls
                    </h3>
                    <p className="text-xs opacity-70">
                        Changes are saved to <code>localStorage</code> and applied on next frame.
                    </p> 
                </ModalHeader>
                <ModalBody>
                    {/* AIM SPEED */}
                    <TuningSlider
                        ref={refAimSpeed}
                        title="Base aim speed"
                        storageKey="AIM_SPEED_PX_PER_SEC"
                        min={150}
                        max={400}
                        step={5}
                        defaultValue={Number(localStorage.getItem("geocv:tuneAIM_SPEED_PX_PER_SEC")) ?? 260}
                        formatValue={(v)=>`${v} px/s`}
                        help="How fast the crosshair travels per second at full gesture."
                    />
                    {/* GAIN X / Y */}
                    <TuningSlider
                        ref={refGainX}
                        title="Horizontal gain"
                        storageKey="GAIN_X"
                        min={0.5}
                        max={2.0}
                        step={0.05}
                        defaultValue={Number(localStorage.getItem("geocv:tuneGAIN_X")) ?? 1.0}
                        formatValue={(v)=>`${v.toFixed(2)}×`}
                        help="Sensitivity for left/right hand motion."
                    />

                    <TuningSlider
                        ref={refGainY}
                        title="Vertical gain"
                        storageKey="GAIN_Y"
                        min={0.5}
                        max={2.0}
                        step={0.05}
                        defaultValue={Number(localStorage.getItem("geocv:tuneGAIN_Y")) ?? 1.0}
                        formatValue={(v)=>`${v.toFixed(2)}×`}
                        help="Sensitivity for up/down hand motion."
                    />

                    {/* Response curve */}
                    <TuningSlider
                        ref={refExp}
                        title="Response curve (exp)"
                        storageKey="EXP"
                        min={0.8}
                        max={1.5}
                        step={0.05}
                        defaultValue={Number(localStorage.getItem("geocv:tuneEXP")) ?? 1.0}
                        formatValue={(v)=>v.toFixed(2)}
                        help="Shape sensitivity: &lt;1 boosts micro-moves, &gt;1 damps small jitters."
                    />

                    {/* Deadzone */}
                    <TuningSlider
                        ref={refDeadzone}
                        title="Deadzone"
                        storageKey="DEADZONE"
                        min={0.0}
                        max={0.08}
                        step={0.005}
                        defaultValue={Number(localStorage.getItem("geocv:tuneDEADZONE")) ?? 0.02}
                        formatValue={(v)=>v.toFixed(3)}
                        help="Ignore tiny tremors around center."
                    />

                    {/* Smoothing */}
                    <TuningSlider
                        ref={refSmoothing}
                        title="Smoothing (α)"
                        storageKey="SMOOTH_ALPHA"
                        min={0.0}
                        max={0.6}
                        step={0.02}
                        defaultValue={Number(localStorage.getItem("geocv:tuneSMOOTH_ALPHA")) ?? 0.25}
                        formatValue={(v)=>v.toFixed(2)}
                        help="Higher is smoother but adds delay."
                    />

                    {/* Pin debounce */}
                    <TuningSlider
                        ref={refPinDwell}
                        title="Pin dwell"
                        storageKey="PIN_DWELL_MS"
                        min={0}
                        max={250}
                        step={10}
                        defaultValue={Number(localStorage.getItem("geocv:tunePIN_DWELL_MS")) ?? 120}
                        formatValue={(v)=>`${Math.round(v)} ms`}
                        help="Hold time required to confirm a guess."
                    />

                    <TuningSlider
                        ref={refPinCooldown}
                        title="Pin cooldown"
                        storageKey="PIN_COOLDOWN_MS"
                        min={100}
                        max={500}
                        step={10}
                        defaultValue={Number(localStorage.getItem("geocv:tunePIN_COOLDOWN_MS")) ?? 250}
                        formatValue={(v)=>`${Math.round(v)} ms`}
                        help="Minimum time between guesses."
                    />
                </ModalBody>
                <ModalFooter className="flex items-center justify-end">
                    <Button color="white" radius="sm" size="sm" variant="flat" onPress={handleStandard}>Standard</Button>
                    <Button color="primary" radius="sm" size="sm" onPress={handleSave}>Save</Button>
                </ModalFooter>
            </ModalContent>
        </Modal>
    )
}
