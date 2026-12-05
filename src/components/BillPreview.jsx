import { useEffect, useRef, useState } from "react";
import { BILL_THEMES } from "../themes";
import BillFooter from "./BillFooter";

const HEADER_THEMES = BILL_THEMES;

function formatDateDMY(value) {
  if (!value) return "-";
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(value).trim());
  if (!match) return value;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function drawRoundedPill(ctx, x, y, width, height, radius) {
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

function StatusStampCanvas({ status }) {
  const canvasRef = useRef(null);

  useEffect(() => {
    if (status !== "paid" && status !== "unpaid") return;
    let active = true;

    const drawStamp = () => {
      const canvas = canvasRef.current;
      if (!canvas || !active) return;

      const isPaid = status === "paid";
      const label = isPaid ? "PAID" : "PAYMENT DUE";
      const width = isPaid ? 64 : 108;
      const height = 22;
      const dpr = 5;

      canvas.width = width * dpr;
      canvas.height = height * dpr;

      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);

      drawRoundedPill(ctx, 0.5, 0.5, width - 1, height - 1, 10.5);
      ctx.fillStyle = isPaid ? "#34d399" : "#fcd34d";
      ctx.fill();
      ctx.lineWidth = 1;
      ctx.strokeStyle = isPaid ? "#6ee7b7" : "#fde68a";
      ctx.stroke();

      ctx.font = '700 9.5px "Outfit", system-ui, -apple-system, sans-serif';
      ctx.fillStyle = "#0f172a";
      ctx.textAlign = "center";
      ctx.textBaseline = "alphabetic";
      if ("letterSpacing" in ctx) {
        ctx.letterSpacing = "1px";
      }

      const metrics = ctx.measureText(label);
      const ascent = metrics.actualBoundingBoxAscent || 7;
      const descent = metrics.actualBoundingBoxDescent || 2;
      const textY = height / 2 + (ascent - descent) / 2;

      ctx.fillText(label, width / 2, textY);
    };

    drawStamp();
    Promise.all([
      document.fonts?.load?.('700 9.5px "Outfit"'),
      document.fonts?.ready,
    ].filter(Boolean)).then(drawStamp);

    return () => {
      active = false;
    };
  }, [status]);

  if (status !== "paid" && status !== "unpaid") return null;

  const width = status === "paid" ? 64 : 108;

  return (
    <canvas
      ref={canvasRef}
      aria-label={status === "paid" ? "Paid" : "Payment Due"}
      className="block ml-auto"
      style={{ width: `${width}px`, height: "22px" }}
    />
  );
}

function PhotoCard({ label, imageUrl }) {
  return (
    <div className="flex flex-col items-center">
      <div className="w-[88px] h-[88px] aspect-square rounded-xl overflow-hidden bg-white border border-slate-200 shadow-sm">
        <img
          src={imageUrl}
          alt={label}
          className="w-full h-full object-cover block"
        />
      </div>
      <p className="mt-1.5 text-[10.5px] font-medium text-slate-500 leading-normal">
        {label}
      </p>
    </div>
  );
}

export default function BillPreview({ billData }) {
  const [invoiceNo] = useState(
    () => "INV-" + Date.now().toString().slice(-6)
  );

  const prevReading = Number(billData.previous || 0);
  const currReading = Number(billData.current || 0);
  const units = Math.max(currReading - prevReading, 0);
  const rate = Number(billData.rate || 0);
  const fixed = billData.fixedCharge ? 12 : 0;
  const energy = units * rate;
  const total = energy + fixed;

  const activeColor = billData.headerColor || "blue";
  const theme = HEADER_THEMES[activeColor] || HEADER_THEMES.blue;

  const hasMeterPhotos = Boolean(
    billData.previousImage || billData.currentImage
  );

  return (
    <div
      id="billSection"
      className="
        bg-white
        w-[210mm]
        h-[297mm]
        overflow-hidden
        mx-auto
        bill-shadow
        flex
        flex-col
        text-[12.5px]
        leading-relaxed
        text-slate-800
      "
    >
      {/* CLEAN MODERN HEADER */}
      <div
        className={`
          shrink-0
          bg-gradient-to-r
          ${theme.gradient}
          text-white
          px-8
          py-5
        `}
      >
        <div className="flex justify-between items-center gap-6">
          <div>
            <p className="text-[10px] font-semibold tracking-[0.16em] uppercase text-white/75 leading-normal mb-0.5">
              Sub-Meter Electricity Statement
            </p>
            <h2 className="text-[22px] font-bold tracking-tight leading-snug">
              ELECTRICITY CONSUMPTION BILL
            </h2>
          </div>

          <div className="text-right shrink-0 space-y-1.5">
            <div>
              <p className="text-[9.5px] uppercase tracking-[0.14em] text-white/75 font-medium leading-normal">
                Invoice No
              </p>
              <p className="font-bold text-base tracking-wider leading-normal tabular-nums">
                {invoiceNo}
              </p>
            </div>

            <StatusStampCanvas status={billData.billStatus} />
          </div>
        </div>
      </div>

      {/* BODY */}
      <div className="flex-1 flex flex-col px-8 py-5 min-h-0">
        <div className="space-y-4">
          {/* TENANT DETAILS & DATES */}
          <div className="flex justify-between items-start gap-6 pb-3.5 border-b border-slate-200/80">
            <div className="max-w-[58%]">
              <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-slate-400 leading-normal mb-0.5">
                Billed To
              </p>
              <p className="text-[16px] font-bold text-slate-900 tracking-tight leading-snug">
                {billData.tenant || "-"}
              </p>
              <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
                Room: {billData.room || "-"}
              </p>
            </div>

            <div className="text-right space-y-1 shrink-0 text-xs leading-normal tabular-nums">
              <div className="flex items-center justify-end gap-4">
                <span className="text-slate-400">Period</span>
                <span className="font-semibold text-slate-900 min-w-[78px]">
                  {billData.period || "-"}
                </span>
              </div>
              <div className="flex items-center justify-end gap-4">
                <span className="text-slate-400">Generated</span>
                <span className="font-medium text-slate-700 min-w-[78px]">
                  {formatDateDMY(billData.generated)}
                </span>
              </div>
              <div className="flex items-center justify-end gap-4">
                <span className="text-slate-400">Due Date</span>
                <span className="font-semibold text-rose-600 min-w-[78px]">
                  {formatDateDMY(billData.due)}
                </span>
              </div>
            </div>
          </div>

          {/* CONSUMPTION SNAPSHOT */}
          <div className="rounded-xl border border-slate-200/90 bg-white grid grid-cols-3 divide-x divide-slate-200/80 overflow-hidden">
            <div className="px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-normal">
                Previous Reading
              </p>
              <p className="text-[17px] font-bold text-slate-800 mt-0.5 tabular-nums leading-snug">
                {billData.previous || 0}{" "}
                <span className="text-[11px] font-medium text-slate-400">
                  Units
                </span>
              </p>
            </div>

            <div className="px-4 py-3">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 leading-normal">
                Current Reading
              </p>
              <p className="text-[17px] font-bold text-slate-800 mt-0.5 tabular-nums leading-snug">
                {billData.current || 0}{" "}
                <span className="text-[11px] font-medium text-slate-400">
                  Units
                </span>
              </p>
            </div>

            <div className={`px-4 py-3 ${theme.softBg}`}>
              <p
                className={`text-[10px] font-bold uppercase tracking-wider leading-normal ${theme.accentText}`}
              >
                Units Consumed
              </p>
              <p
                className={`text-[17px] font-extrabold mt-0.5 tabular-nums leading-snug ${theme.accentText}`}
              >
                {units}{" "}
                <span className="text-[11px] font-semibold opacity-75">
                  Units
                </span>
              </p>
            </div>
          </div>

          {/* UNIFIED CHARGES & TOTAL PAYABLE CARD */}
          <div className="rounded-xl border border-slate-200/90 overflow-hidden bg-white">
            <table className="w-full border-collapse">
              <thead className="bg-slate-50/90 border-b border-slate-200/80">
                <tr>
                  <th className="px-5 py-2.5 text-left text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                    Billing Summary
                  </th>
                  <th className="px-5 py-2.5 text-right text-[10px] font-bold uppercase tracking-[0.12em] text-slate-500">
                    Amount
                  </th>
                </tr>
              </thead>
              <tbody className="tabular-nums">
                <tr className="border-b border-slate-100">
                  <td className="px-5 py-2.5 font-medium text-slate-700">
                    Energy Consumption Charge
                  </td>
                  <td className="px-5 py-2.5 text-right font-semibold text-slate-900">
                    ₹{energy.toFixed(2)}
                  </td>
                </tr>
                <tr>
                  <td className="px-5 py-2.5 font-medium text-slate-700">
                    Fixed Meter Maintenance Charge
                  </td>
                  <td className="px-5 py-2.5 text-right font-semibold text-slate-900">
                    ₹{fixed.toFixed(2)}
                  </td>
                </tr>
              </tbody>
            </table>

            {/* TOTAL PAYABLE FOOTER BAND */}
            <div
              className={`${theme.softBg} border-t ${theme.softBorder} px-5 py-3.5 flex items-center justify-between gap-4`}
            >
              <div>
                <p className="text-sm font-bold text-slate-900 leading-snug">
                  Total Amount Payable
                </p>
                <p className="text-[11px] text-slate-500 leading-normal">
                  Includes energy consumption &amp; applicable fixed charges
                </p>
              </div>

              <span
                className={`text-[26px] font-extrabold tracking-tight tabular-nums leading-normal ${theme.accentText}`}
              >
                ₹{total.toFixed(2)}
              </span>
            </div>
          </div>

          {/* METER READING EVIDENCE (CLEAN SQUARE THUMBNAILS) */}
          {hasMeterPhotos && (
            <div className="flex items-center justify-center gap-12 pt-0.5">
              {billData.previousImage && (
                <PhotoCard
                  label="Previous Reading"
                  imageUrl={billData.previousImage}
                />
              )}
              {billData.currentImage && (
                <PhotoCard
                  label="Current Reading"
                  imageUrl={billData.currentImage}
                />
              )}
            </div>
          )}

          {/* FOOTER (QR + SIGNATURE + NOTES) */}
          <BillFooter
            amount={total}
            upiId={billData.upiId}
            signature={billData.signature}
          />
        </div>

        {/* WIDE POSTER / BANNER RECTANGULAR SPACE AT BOTTOM */}
        <div className="pt-3 mt-auto">
          {billData.posterImage ? (
            <div className="w-full h-[132px] rounded-xl overflow-hidden border border-slate-200/90 bg-slate-50">
              <img
                src={billData.posterImage}
                alt="Poster"
                className="w-full h-full object-cover block"
              />
            </div>
          ) : (
            <div
              data-html2canvas-ignore="true"
              className="w-full h-[132px] rounded-xl border border-dashed border-slate-200 bg-slate-50/50 flex flex-col items-center justify-center text-center px-4 print:hidden"
            >
              <p className="text-xs font-medium text-slate-400">
                Wide Poster / Banner Space
              </p>
              <p className="text-[11px] text-slate-400/80 mt-0.5">
                Upload a wide banner image from the sidebar (hidden in PDF if
                empty)
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
