import { useRef } from "react";
import { BILL_THEMES } from "../themes";

const THEMES = BILL_THEMES;

const FIELD_ORDER = [
  "tenant",
  "room",
  "period",
  "previous",
  "current",
  "rate",
  "upiId",
  "signature",
];

function SectionTitle({ children }) {
  return (
    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
      {children}
    </h3>
  );
}

function ImageUploadCard({
  label,
  hint = "Upload photo",
  imageUrl,
  onSelect,
  onClear,
  wide = false,
}) {
  return (
    <div className={`flex flex-col gap-1.5 ${wide ? "col-span-2" : ""}`}>
      <span className="text-[11px] font-medium text-slate-600">{label}</span>

      {imageUrl ? (
        <div className="relative group rounded-xl border border-slate-200 bg-slate-50 p-1.5">
          <img
            src={imageUrl}
            alt={label}
            className={`w-full ${wide ? "h-24" : "h-20"} object-cover rounded-lg`}
          />
          <button
            type="button"
            onClick={onClear}
            title={`Remove ${label}`}
            className="
              absolute top-2.5 right-2.5
              w-6 h-6 rounded-full
              bg-slate-900/75 hover:bg-rose-600
              text-white text-xs font-bold
              flex items-center justify-center
              shadow-sm transition-colors
            "
          >
            ×
          </button>
        </div>
      ) : (
        <label
          className="
            flex flex-col items-center justify-center
            h-20 rounded-xl
            border border-dashed border-slate-300
            bg-slate-50/60 hover:bg-slate-100/80 hover:border-slate-400
            cursor-pointer transition-colors px-2 text-center
          "
        >
          <svg
            className="w-5 h-5 text-slate-400 mb-1"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={1.8}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5m-13.5-9L12 3m0 0l4.5 4.5M12 3v13.5"
            />
          </svg>
          <span className="text-[11px] font-medium text-slate-500">
            {hint}
          </span>
          <input
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) onSelect(file);
              e.target.value = "";
            }}
          />
        </label>
      )}
    </div>
  );
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function fileToStorableImage(file, maxWidth = 2400) {
  const dataUrl = await readFileAsDataUrl(file);
  if (file.size <= 900 * 1024) return dataUrl;

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const scale = Math.min(1, maxWidth / img.width);
      const width = Math.round(img.width * scale);
      const height = Math.round(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        resolve(dataUrl);
        return;
      }
      ctx.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL("image/jpeg", 0.94));
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}

export default function BillForm({
  billData,
  setBillData,
  onDownload,
  isDownloading = false,
  onSave,
  saveState = "idle",
  historyCount = 0,
  onOpenHistory,
}) {
  const formRef = useRef(null);

  const activeColor = billData.headerColor || "blue";
  const theme = THEMES[activeColor] || THEMES.blue;

  const updateField = (field, value) => {
    setBillData((prev) => ({
      ...prev,
      [field]: value,
    }));
  };

  const handleKeyDown = (e, key) => {
    if (e.key !== "Enter") return;
    e.preventDefault();
    const nextKey = FIELD_ORDER[FIELD_ORDER.indexOf(key) + 1];
    if (nextKey) {
      formRef.current
        ?.querySelector(`[data-field="${nextKey}"]`)
        ?.focus();
    }
  };

  const handleImageSelect = async (field, file) => {
    const prevUrl = billData[field];
    if (prevUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(prevUrl);
    }
    const maxWidth = field === "posterImage" ? 2400 : 1400;
    const storableUrl = await fileToStorableImage(file, maxWidth);
    updateField(field, storableUrl);
  };

  const handleImageClear = (field) => {
    const prevUrl = billData[field];
    if (prevUrl?.startsWith("blob:")) {
      URL.revokeObjectURL(prevUrl);
    }
    updateField(field, null);
  };

  const prevReading = Number(billData.previous || 0);
  const currReading = Number(billData.current || 0);
  const hasReadingWarning =
    billData.previous !== "" &&
    billData.current !== "" &&
    currReading < prevReading;

  const units = Math.max(currReading - prevReading, 0);
  const estimatedBill =
    units * Number(billData.rate || 0) + (billData.fixedCharge ? 12 : 0);

  const inputClass = `
    w-full bg-slate-50/70 border border-slate-200 rounded-xl
    px-3 py-2 text-sm text-slate-800 placeholder:text-slate-400
    transition-all outline-none focus:bg-white focus:ring-4
    ${theme.focus}
  `;

  return (
    <aside className="w-full h-full lg:w-[360px] lg:min-w-[360px] flex flex-col bg-white border-b lg:border-b-0 lg:border-r border-slate-200/90 shadow-sm min-h-0">
      {/* PINNED HEADER */}
      <div className="shrink-0 px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-3 bg-white">
        <div className="flex items-center gap-3">
          <div
            className={`w-9 h-9 rounded-xl ${theme.iconBg} text-white flex items-center justify-center shadow-sm transition-colors`}
          >
            <svg
              className="w-5 h-5"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M13 10V3L4 14h7v7l9-11h-7z"
              />
            </svg>
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900 leading-tight">
              Bill Generator
            </h2>
            <p className="text-[11px] text-slate-500">
              Sub-meter electricity billing
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={onOpenHistory}
            title="View bill history"
            className="relative inline-flex items-center justify-center w-8 h-8 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 transition-colors"
          >
            <svg
              className="w-4 h-4"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={2}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            {historyCount > 0 && (
              <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-4 px-1 rounded-full bg-slate-900 text-white text-[9px] font-bold flex items-center justify-center">
                {historyCount > 99 ? "99+" : historyCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onSave}
            title="Save data locally so it stays after refresh"
            className={`
              inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl
              text-xs font-semibold border transition-all shrink-0
              ${
                saveState === "saved"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : saveState === "saved-no-images"
                  ? "bg-amber-50 text-amber-700 border-amber-200"
                  : saveState === "error"
                  ? "bg-rose-50 text-rose-700 border-rose-200"
                  : `${theme.badge} hover:opacity-90 active:scale-95`
              }
            `}
          >
            {saveState === "saved" ? (
              <>
                <svg
                  className="w-3.5 h-3.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.5}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M5 13l4 4L19 7"
                  />
                </svg>
                <span>Saved</span>
              </>
            ) : saveState === "saved-no-images" ? (
              <span>Saved (text)</span>
            ) : saveState === "error" ? (
              <span>Failed</span>
            ) : (
              <>
                <svg
                  className="w-3.5 h-3.5"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M17 21H7a2 2 0 01-2-2V5a2 2 0 012-2h7l5 5v11a2 2 0 01-2 2z"
                  />
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M17 21v-8H7v8M7 3v4h8"
                  />
                </svg>
                <span>Save</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* SCROLLABLE FORM BODY */}
      <div
        ref={formRef}
        className="flex-1 overflow-y-auto min-h-0 px-5 py-4 space-y-5"
      >
        {/* TENANT DETAILS */}
        <section className="space-y-2.5">
          <SectionTitle>Tenant &amp; Period</SectionTitle>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Tenant Name
            </label>
            <input
              data-field="tenant"
              onKeyDown={(e) => handleKeyDown(e, "tenant")}
              type="text"
              placeholder="e.g. Sanjeev R. Yadav"
              value={billData.tenant}
              onChange={(e) => updateField("tenant", e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Room / Address
            </label>
            <input
              data-field="room"
              onKeyDown={(e) => handleKeyDown(e, "room")}
              type="text"
              placeholder="Room number or address"
              value={billData.room}
              onChange={(e) => updateField("room", e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Billing Period
            </label>
            <input
              data-field="period"
              onKeyDown={(e) => handleKeyDown(e, "period")}
              type="text"
              placeholder="e.g. May 2026"
              value={billData.period}
              onChange={(e) => updateField("period", e.target.value)}
              className={inputClass}
            />
          </div>
        </section>

        {/* METER READINGS & RATE */}
        <section className="space-y-2.5 pt-4 border-t border-slate-100">
          <SectionTitle>Meter &amp; Tariff</SectionTitle>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Previous (kWh)
              </label>
              <input
                data-field="previous"
                onKeyDown={(e) => handleKeyDown(e, "previous")}
                type="number"
                placeholder="0"
                value={billData.previous}
                onChange={(e) => updateField("previous", e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Current (kWh)
              </label>
              <input
                data-field="current"
                onKeyDown={(e) => handleKeyDown(e, "current")}
                type="number"
                placeholder="0"
                value={billData.current}
                onChange={(e) => updateField("current", e.target.value)}
                className={inputClass}
              />
            </div>
          </div>

          {hasReadingWarning && (
            <p className="text-[11px] font-medium text-amber-600 bg-amber-50 border border-amber-200 rounded-lg px-2.5 py-1.5">
              Current reading is lower than previous reading.
            </p>
          )}

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Per Unit Rate (₹)
            </label>
            <input
              data-field="rate"
              onKeyDown={(e) => handleKeyDown(e, "rate")}
              type="number"
              step="0.01"
              placeholder="e.g. 8.50"
              value={billData.rate}
              onChange={(e) => updateField("rate", e.target.value)}
              className={inputClass}
            />
          </div>

          <label className="flex items-center justify-between rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2.5 cursor-pointer select-none hover:bg-slate-100/70 transition-colors">
            <div>
              <span className="block text-xs font-semibold text-slate-700">
                Fixed Meter Charge
              </span>
              <span className="block text-[11px] text-slate-500">
                Adds ₹12.00 to total bill
              </span>
            </div>

            <div className="relative inline-flex items-center">
              <input
                type="checkbox"
                checked={billData.fixedCharge}
                onChange={(e) => updateField("fixedCharge", e.target.checked)}
                className="sr-only peer"
              />
              <div
                className={`w-9 h-5 rounded-full transition-colors ${
                  billData.fixedCharge ? theme.toggle : "bg-slate-300"
                }`}
              />
              <div
                className={`absolute left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform ${
                  billData.fixedCharge ? "translate-x-4" : "translate-x-0"
                }`}
              />
            </div>
          </label>
        </section>

        {/* DATES */}
        <section className="space-y-2.5 pt-4 border-t border-slate-100">
          <SectionTitle>Billing Dates</SectionTitle>

          <div className="grid grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Generated
              </label>
              <input
                type="date"
                value={billData.generated}
                onChange={(e) => updateField("generated", e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                Due Date
              </label>
              <input
                type="date"
                value={billData.due}
                onChange={(e) => updateField("due", e.target.value)}
                className={inputClass}
              />
            </div>
          </div>
        </section>

        {/* PAYMENT & SIGNATURE */}
        <section className="space-y-2.5 pt-4 border-t border-slate-100">
          <SectionTitle>Payment &amp; Sign-off</SectionTitle>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              UPI ID
            </label>
            <input
              data-field="upiId"
              onKeyDown={(e) => handleKeyDown(e, "upiId")}
              type="text"
              placeholder="example@upi"
              value={billData.upiId}
              onChange={(e) => updateField("upiId", e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Signature Name
            </label>
            <input
              data-field="signature"
              onKeyDown={(e) => handleKeyDown(e, "signature")}
              type="text"
              placeholder="Owner / Authorized name"
              value={billData.signature}
              onChange={(e) => updateField("signature", e.target.value)}
              className={inputClass}
            />
          </div>
        </section>

        {/* HEADER THEME */}
        <section className="space-y-2.5 pt-4 border-t border-slate-100">
          <div className="flex items-center justify-between">
            <SectionTitle>Bill Theme Color</SectionTitle>
            <span className="text-[11px] font-medium text-slate-500">
              {theme.label}
            </span>
          </div>

          <div className="grid grid-cols-6 gap-2.5">
            {Object.entries(THEMES).map(([name, item]) => {
              const isSelected = activeColor === name;
              return (
                <button
                  key={name}
                  type="button"
                  title={item.label}
                  onClick={() => updateField("headerColor", name)}
                  className={`
                    w-8 h-8 rounded-full ${item.swatch}
                    flex items-center justify-center mx-auto
                    transition-all
                    ${
                      isSelected
                        ? `ring-2 ring-offset-2 ${item.ring} scale-105 shadow-md`
                        : "opacity-85 hover:opacity-100 hover:scale-105"
                    }
                  `}
                >
                  {isSelected && (
                    <svg
                      className="w-4 h-4 text-white"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                      strokeWidth={3}
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        d="M5 13l4 4L19 7"
                      />
                    </svg>
                  )}
                </button>
              );
            })}
          </div>
        </section>

        {/* METER READING IMAGES & BANNER */}
        <section className="space-y-2.5 pt-4 border-t border-slate-100 pb-1">
          <SectionTitle>Images &amp; Wide Banner</SectionTitle>

          <div className="grid grid-cols-2 gap-2.5">
            <ImageUploadCard
              label="Previous Photo"
              imageUrl={billData.previousImage}
              onSelect={(file) => handleImageSelect("previousImage", file)}
              onClear={() => handleImageClear("previousImage")}
            />
            <ImageUploadCard
              label="Current Photo"
              imageUrl={billData.currentImage}
              onSelect={(file) => handleImageSelect("currentImage", file)}
              onClear={() => handleImageClear("currentImage")}
            />
            <ImageUploadCard
              wide
              label="Wide Footer Poster / Banner"
              hint="Upload wide banner image (optional)"
              imageUrl={billData.posterImage}
              onSelect={(file) => handleImageSelect("posterImage", file)}
              onClear={() => handleImageClear("posterImage")}
            />
          </div>
        </section>
      </div>

      {/* PINNED FOOTER: SUMMARY + DOWNLOAD */}
      <div className="shrink-0 border-t border-slate-200/80 bg-slate-50/95 backdrop-blur px-5 py-3.5 space-y-3">
        <div
          className={`rounded-xl border px-3.5 py-2.5 flex items-center justify-between ${theme.summary}`}
        >
          <div>
            <p className="text-[11px] font-medium text-slate-500">
              Units Consumed
            </p>
            <p className="text-sm font-bold text-slate-900">{units} kWh</p>
          </div>

          <div className="text-right">
            <p className="text-[11px] font-medium text-slate-500">
              Estimated Bill
            </p>
            <p className={`text-base font-extrabold ${theme.amountText}`}>
              ₹{estimatedBill.toFixed(2)}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onDownload}
          disabled={isDownloading}
          className={`
            w-full ${theme.button}
            text-white py-2.5 px-4 rounded-xl
            font-semibold text-sm shadow-md
            transition-all duration-150
            flex items-center justify-center gap-2
            disabled:opacity-70 disabled:cursor-wait
          `}
        >
          <svg
            className={`w-4 h-4 ${isDownloading ? "animate-bounce" : ""}`}
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            strokeWidth={2.2}
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"
            />
          </svg>
          {isDownloading ? "Rendering Ultra UHD PDF..." : "Download Ultra UHD PDF"}
        </button>
      </div>
    </aside>
  );
}
