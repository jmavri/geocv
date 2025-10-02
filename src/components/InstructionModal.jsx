// src/components/InstructionModal.jsx
import { useEffect, useMemo, useState } from "react";
import {
    Modal, ModalContent, ModalHeader, ModalBody, ModalFooter,
    Button, Checkbox, Progress, Kbd
} from "@heroui/react";
import { setInstructionCompleted } from "../utils/instructionFlag.js";

import InstructionCameraStep from "./InstructionCameraStep.jsx";
import InstructionAimStep from "./InstructionAimStep.jsx";
import InstructionMoveIntoFormStep from "./InstructionMoveIntoFormStep.jsx";
import InstructionOpenHandStep from "./InstructionOpenHandStep.jsx";
import InstructionMiniChallengeStep from "./InstructionMiniChallengeStep.jsx";

import { VideoIcon } from "../assets/icons/icons.jsx";

export default function InstructionModal({
    open,
    onClose,        // () => void    — schließt ohne Flag
    onComplete,     // () => void    — nach Finish
}) {

    const [idx, setIdx] = useState(0);
    const [dontShow, setDontShow] = useState(false);


    const [canNext, setCanNext] = useState(true);
    useEffect(() => { setCanNext(true); }, [idx] )



    const steps = useMemo(() => ([
        // 1: WELCOME
        {
        title: "Welcome to GeoCV",
        body: (
            <p className="text-sm opacity-90">
            <strong>GeoCV</strong> is a lightweight, browser-based geography game you control with your webcam. This quick intro shows how to move the aim, zoom, and place a guess. You can skip it now and start playing, or redo the tips anytime from the header (Instrcutions). All processing runs locally in your browser.
            </p>
        ),
        },

        // 2: CAMERA ACCESS
        {
            title: "Allow Acces to Camera TEST",
            body: (
                <InstructionCameraStep
                    onReadyChange={setCanNext}
                    keepAliveAfter={true}
                />
            )
        },

        // 3: AIM GESTURE
        {
        title: "Aim Gesture",
        body: (
            <InstructionAimStep mirrorX={true} />

        ),
        },

        // 4: AIM INTO FORM
        {
        title: "Move the Aim into the form",
        body: (
            <InstructionMoveIntoFormStep/>
        ),
        },

        // 5: OPENHAND GESTURE
        {
        title: "Open Hand Gesture",
        body: (
            <InstructionOpenHandStep mirrorX={true} />
        ),
        },

        // 6: GIVE IT A TRY
        {
        title: "Give it a Try",
        body: (
            <InstructionMiniChallengeStep mirrorX={true} onSuccess={() => {/* e.g. auto-advance */}} />
        ),
        },

        {
        title: "Let's go",
        body: (
            <div className="space-y-2 text-sm opacity-90">
                <p>
                Give it a whirl! You’ve got <span className="font-semibold">60 seconds</span> per country.
                Hit the target to boost your score and keep your streak alive—misses shave time off the clock.
                Feedback is super welcome. 🙌
                </p>
            </div>
        ),
        },

    ]), []);

    const isFirst = idx === 0;
    const isLast  = idx === steps.length - 1;
    const goPrev = () => setIdx((i) => Math.max(0, i - 1));
    const goNext = () => setIdx((i) => Math.min(steps.length - 1, i + 1));

    const handleFinish = () => {
        if (dontShow) setInstructionCompleted(true);
        onComplete?.();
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
        }}
        >
        <ModalContent>
            {() => (
            <>
                <ModalHeader className="flex-col items-start gap-1 mt-4">
                <div className="flex w-full items-center justify-between">
                    <h3 className="text-lg font-semibold leading-tight">
                        {steps[idx].title}
                    </h3>    
                    <span className="text-xs opacity-60">
                    {idx + 1} / {steps.length}
                    </span>
                </div>
                </ModalHeader>

                <ModalBody className="p-8">

                {steps[idx].body}
                </ModalBody>

                <ModalFooter className="flex items-center justify-end">
{/*                 <Button
                    variant="light"
                    onPress={onClose}
                    color="white"
                >
                    Skip
                </Button> */}
                <div className="flex items-center justify-center gap-2">
                    {!isFirst && ( 
                    <Button
                    variant="flat"
                    isDisabled={isFirst}
                    onPress={goPrev}
                    radius="sm"
                    size="sm"
                    >
                    Back
                    </Button>
                    )}

                    {!isLast ? (
                    <Button color="primary" radius="sm" size="sm" onPress={goNext} isDisabled={!canNext}>
                        Next
                    </Button>
                    ) : (
                    <Button color="success" radius="sm" size="sm" onPress={handleFinish} className="text-white">
                        Let's Go
                    </Button>
                    )}
                </div>
                </ModalFooter>
            </>
            )}
        </ModalContent>
        </Modal>
    );
    }
