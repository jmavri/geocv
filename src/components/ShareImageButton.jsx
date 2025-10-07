// src/components/ShareImageButton.jsx
import * as htmlToImage from "html-to-image";
import { Button } from "@heroui/react";
import { ShareIcon } from "../assets/icons/icons";

const PRESETS = {
  x:        { w: 1200, h: 675,  bg: "#0b1220" }, // 16:9
  linkedin: { w: 1200, h: 627,  bg: "#0b1220" },
  square:   { w: 1080, h: 1080, bg: "#0b1220" },
  story:    { w: 1080, h: 1920, bg: "#0b1220" },
  auto:     { w: null,  h: null, bg: "#0b1220" }, // modal size + padding
};

export default function ShareImageButton({
  targetRef,
  targetSelector,
  title = "GeoCV — my score!",
  text = "",
  url = "",
  preset = "x",
  bg,                 // optional override (defaults to preset.bg)
  padding = 32,       // frame padding inside the share canvas
  pixelRatio = 2,
  filename = "geocv-score.png",
  className = "",
}) {
  async function captureAndShare() {
    const node =
      targetRef?.current ||
      (targetSelector ? document.querySelector(targetSelector) : null);
    if (!node) return;

    try {
      // Ensure fonts are ready so glyphs render
      if (document.fonts?.ready) await document.fonts.ready;

      // 1) Measure the actual modal size
      const rect = node.getBoundingClientRect();
      const modW = Math.max(1, Math.ceil(rect.width));
      const modH = Math.max(1, Math.ceil(rect.height));

      // 2) Render the REAL modal to PNG with TRANSPARENT bg (keeps glass look)
      const modalPngDataUrl = await htmlToImage.toPng(node, {
        width: modW,
        height: modH,
        pixelRatio,
        cacheBust: true,
        backgroundColor: "transparent",
        style: {
          transform: "none",
          width: `${modW}px`,
          height: `${modH}px`,
          overflow: "visible",
          boxSizing: "border-box",
        },
        filter: (el) => !(el.classList && el.classList.contains("no-export")),
        onClone: (clonedDoc) => {
          const root = clonedDoc.body;
          // Strip transforms/transitions on the cloned subtree to avoid offset/crop
          const clonedNode = clonedDoc.querySelector(`#${node.id}`) || clonedDoc.body;
          const all = clonedNode.querySelectorAll("*");
          all.forEach((el) => {
            const s = el.style;
            s.transform = "none";
            s.animation = "none";
            s.transition = "none";
            s.willChange = "auto";
            // Ensure static positioning for centers that rely on translate(-50%, -50%)
            if (getComputedStyle(el).position !== "static") s.position = "static";
          });
        },
      });

      // 3) Composite onto a share-sized canvas (centered, with underlay)
      const img = new Image();
      img.src = modalPngDataUrl;
      await img.decode();

      const p = PRESETS[preset] || PRESETS.x;
      const underlay = bg ?? p.bg;

      const baseW = p.w ?? (modW + padding * 2);
      const baseH = p.h ?? (modH + padding * 2);

      const canvas = document.createElement("canvas");
      canvas.width = baseW;
      canvas.height = baseH;
      const ctx = canvas.getContext("2d");

      // Underlay color (only in export)
      ctx.fillStyle = underlay;
      ctx.fillRect(0, 0, baseW, baseH);

      // Scale down ONLY if modal is bigger than the frame (after padding)
      const maxW = baseW - padding * 2;
      const maxH = baseH - padding * 2;
      const scale = Math.min(1, maxW / img.naturalWidth, maxH / img.naturalHeight);

      const drawW = Math.round(img.naturalWidth * scale);
      const drawH = Math.round(img.naturalHeight * scale);
      const dx = Math.round((baseW - drawW) / 2);
      const dy = Math.round((baseH - drawH) / 2);

      ctx.drawImage(img, dx, dy, drawW, drawH);

      // 4) Export final PNG
      const blob = await new Promise((res) => canvas.toBlob(res, "image/png"));
      const file = new File([blob], filename, { type: "image/png" });

      // Share / copy / download
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title, text });
        return;
      }
      try {
        if (navigator.clipboard?.write) {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          return;
        }
      } catch { /* ignore */ }

      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = filename;
      a.click();

      if (url) {
        const xUrl  = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}`;
        const liUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
        window.open(xUrl, "_blank");
        window.open(liUrl, "_blank");
      }
    } catch (e) {
      console.error("Share failed:", e);
    }
  }

  async function captureAndShareRaw(params) {
    const node =
    targetRef?.current ||
    (targetSelector ? document.querySelector(targetSelector) : null);
    if (!node) return;

    try {
      // optional: ensure custom fonts are ready so glyphs render
      if (document.fonts?.ready) await document.fonts.ready;

      // 🔹 RAW capture — no width/height/style/onClone/compositing
      const dataUrl = await htmlToImage.toPng(node, {
        cacheBust: true,
        // If you want to exclude elements (e.g. a button), uncomment:
        // filter: (el) => !(el.classList && el.classList.contains("no-export")),
        // If you want to force a solid bg in the export, uncomment:
        // backgroundColor: "#0b1220",
      });

      // Share / copy / download
      const blob = await (await fetch(dataUrl)).blob();
      const file = new File([blob], filename || "share.png", { type: "image/png" });

      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title, text });
        return;
      }

      try {
        if (navigator.clipboard?.write) {
          await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
          return;
        }
      } catch { /* fall through */ }

      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = filename || "share.png";
      a.click();

      if (url) {
        const xUrl  = `https://twitter.com/intent/tweet?text=${encodeURIComponent(text || "")}&url=${encodeURIComponent(url)}`;
        const liUrl = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(url)}`;
        window.open(xUrl, "_blank");
        window.open(liUrl, "_blank");
      }
    } catch (e) {
      console.error("Share failed:", e);
    }
  }

  return (
    <Button
      onPress={captureAndShareRaw}
      size="sm"
      color="primary"
      radius="lg"
      startContent={<ShareIcon />}
      variant="ghost"
      className={className}
    >
      Share
    </Button>
  );
}
