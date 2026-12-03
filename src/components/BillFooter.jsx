import { useEffect, useRef } from "react";
import QRPayment from "./QRPayment";

const BILL_NOTES = [
  "Computer-generated sub-meter electricity statement.",
  "Issued strictly for billing & informational reference.",
  "Please verify meter readings before making payment.",
  "Not valid as legal proof of ownership or tenancy.",
];

function drawRoundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

function VerifiedSignatureBadge() {
  const canvasRef = useRef(null);

  useEffect(() => {
    let active = true;

    const drawBadge = () => {
      const canvas = canvasRef.current;
      if (!canvas || !active) return;

      const width = 204;
      const height = 24;
      const dpr = 5;

      canvas.width = width * dpr;
      canvas.height = height * dpr;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      drawRoundedRect(ctx, 0.5, 0.5, width - 1, height - 1, 11.5);
      ctx.fillStyle = "#ecfdf5";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = "#a7f3d0";
      ctx.stroke();

      const label = "✓ Verified by Digital Signature";
      ctx.font = '600 10.5px "Outfit", system-ui, -apple-system, sans-serif';
      ctx.fillStyle = "#065f46";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";

      const metrics = ctx.measureText(label);
      const ascent = metrics.actualBoundingBoxAscent || 7.5;
      const descent = metrics.actualBoundingBoxDescent || 2.5;
      const textY = height / 2 + (ascent - descent) / 2;

      ctx.fillText(label, width / 2, textY);
    };

    drawBadge();
    document.fonts?.ready?.then(drawBadge);

    return () => {
      active = false;
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-label="Verified by Digital Signature"
      className="block shrink-0"
      style={{ width: "204px", height: "24px" }}
    />
  );
}

function SignatureCanvas({ signature }) {
  const canvasRef = useRef(null);
  const displayName = signature?.trim() || "Owner Signature";

  useEffect(() => {
    let active = true;

    const drawSignature = () => {
      const canvas = canvasRef.current;
      if (!canvas || !active) return;

      const width = 196;
      const height = 66;
      const dpr = 5;

      canvas.width = width * dpr;
      canvas.height = height * dpr;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      // Handwritten signature (auto-scaled to stay inside canvas width)
      let fontSize = 30;
      ctx.font = `${fontSize}px "Sacramento", "Brush Script MT", cursive`;
      while (fontSize > 18 && ctx.measureText(displayName).width > width - 16) {
        fontSize -= 2;
        ctx.font = `${fontSize}px "Sacramento", "Brush Script MT", cursive`;
      }

      ctx.save();
      ctx.translate(width / 2, 26);
      ctx.rotate(-0.03);
      ctx.fillStyle = "#1e293b";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(displayName, 0, 0);
      ctx.restore();

      // Smooth curved pen-stroke underline
      ctx.beginPath();
      ctx.moveTo(12, 45);
      ctx.quadraticCurveTo(width / 2, 40, width - 12, 44);
      ctx.strokeStyle = "#94a3b8";
      ctx.lineWidth = 1.2;
      ctx.lineCap = "round";
      ctx.stroke();

      // Authorized Signatory label centered below the line
      const subtitle = "AUTHORIZED SIGNATORY";
      ctx.font = '600 9.5px "Outfit", system-ui, -apple-system, sans-serif';
      ctx.fillStyle = "#94a3b8";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      if ("letterSpacing" in ctx) {
        ctx.letterSpacing = "1.2px";
      }

      const metrics = ctx.measureText(subtitle);
      const ascent = metrics.actualBoundingBoxAscent || 7;
      const descent = metrics.actualBoundingBoxDescent || 2;
      const labelY = 57 + (ascent - descent) / 2;

      ctx.fillText(subtitle, width / 2, labelY);
    };

    drawSignature();
    Promise.all([
      document.fonts?.load?.('30px "Sacramento"'),
      document.fonts?.load?.('600 9.5px "Outfit"'),
      document.fonts?.ready,
    ].filter(Boolean)).then(drawSignature);

    return () => {
      active = false;
    };
  }, [displayName]);

  return (
    <canvas
      ref={canvasRef}
      aria-label={`${displayName} - Authorized Signatory`}
      className="block shrink-0"
      style={{ width: "196px", height: "66px" }}
    />
  );
}

export default function BillFooter({ amount, upiId, signature }) {
  return (
    <div className="pt-1 space-y-3 text-[12px]">
      {/* QR + SIGNATURE */}
      <div className="flex justify-between items-end pt-3 border-t border-slate-200/80">
        <QRPayment amount={amount} upiId={upiId} />

        <SignatureCanvas signature={signature} />
      </div>

      {/* CLEAN EDITORIAL NOTES & VERIFICATION CARD */}
      <div className="rounded-xl border border-slate-200/80 bg-slate-50/70 px-4 py-3">
        <div className="flex items-center justify-between gap-3 mb-2 pb-1.5 border-b border-slate-200/70">
          <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-600 leading-normal">
            Notes &amp; Terms
          </p>

          <VerifiedSignatureBadge />
        </div>

        <ul className="grid grid-cols-2 gap-x-6 gap-y-1 text-[10.5px] text-slate-500 leading-normal list-none m-0 p-0">
          {BILL_NOTES.map((note) => (
            <li key={note} className="leading-normal">
              <span className="text-slate-400 mr-1.5 font-bold">•</span>
              <span>{note}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
