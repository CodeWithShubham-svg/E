import { useEffect, useLayoutEffect, useRef, useState } from "react";
import html2canvas from "html2canvas";
import jsPDF from "jspdf";

import BillForm from "./components/BillForm";
import BillHistory from "./components/BillHistory";
import BillPreview from "./components/BillPreview";

const STORAGE_KEY = "submeter_bill_data_v1";
const HISTORY_STORAGE_KEY = "submeter_bill_history_v1";
const MAIL_WEBHOOK_STORAGE_KEY = "submeter_mail_webhook_v1";
const TARGET_MAIL_EMAIL = "shubhamchaurasia159@gmail.com";

const APPS_SCRIPT_SNIPPET = `const DEFAULT_RECIPIENT = "shubhamchaurasia159@gmail.com";

function doPost(e) {
  try {
    const data = JSON.parse((e && e.postData && e.postData.contents) || "{}");
    const recipient = (data.to || DEFAULT_RECIPIENT).trim();
    const bytes = Utilities.base64Decode(data.pdfBase64 || "");
    const pdfBlob = Utilities.newBlob(bytes, "application/pdf", data.fileName || "Electricity-Bill.pdf");
    GmailApp.sendEmail(recipient, data.subject || "Electricity Bill", data.body || "", {
      attachments: [pdfBlob],
      name: "Electricity Bill Generator",
    });
    return ContentService.createTextOutput(JSON.stringify({ ok: true })).setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) })).setMimeType(ContentService.MimeType.JSON);
  }
}`;

const DEFAULT_BILL_DATA = {
  tenant: "Sanjeev R. Yadav",
  room: "139 [3] Mahavir dham-2 Near old kosad amroli Surat - 394107",
  period: "",
  previous: "",
  current: "",
  rate: "",
  upiId: "lalbabuchourasia9@okhdfcbank",
  signature: "",
  headerColor: "blue",
  fixedCharge: false,
  billStatus: "none",
  generated: "",
  due: "",
  previousImage: null,
  currentImage: null,
  posterImage: null,
};

function sanitizeStoredImage(value) {
  if (typeof value !== "string" || value.startsWith("blob:")) return null;
  return value;
}

function loadSavedBillData() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_BILL_DATA;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return DEFAULT_BILL_DATA;
    return {
      ...DEFAULT_BILL_DATA,
      ...parsed,
      previousImage: sanitizeStoredImage(parsed.previousImage),
      currentImage: sanitizeStoredImage(parsed.currentImage),
      posterImage: sanitizeStoredImage(parsed.posterImage),
    };
  } catch {
    return DEFAULT_BILL_DATA;
  }
}

function loadBillHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function persistBillHistory(items) {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore storage quota errors for history logs
  }
}

function createHistoryEntry(data) {
  const prev = Number(data.previous || 0);
  const curr = Number(data.current || 0);
  const units = Math.max(curr - prev, 0);
  const rate = Number(data.rate || 0);
  const total = units * rate + (data.fixedCharge ? 12 : 0);

  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    savedAt: new Date().toISOString(),
    tenant: data.tenant,
    room: data.room,
    period: data.period,
    previous: data.previous,
    current: data.current,
    units,
    rate: data.rate,
    total,
    upiId: data.upiId,
    signature: data.signature,
    headerColor: data.headerColor || "blue",
    fixedCharge: Boolean(data.fixedCharge),
    billStatus: data.billStatus || "none",
    generated: data.generated,
    due: data.due,
  };
}

function loadMailWebhookUrl() {
  const envUrl = (import.meta.env.VITE_MAIL_WEBHOOK_URL || "").trim();
  if (envUrl) return envUrl;
  try {
    return (localStorage.getItem(MAIL_WEBHOOK_STORAGE_KEY) || "").trim();
  } catch {
    return "";
  }
}

const A4_WIDTH_PX = 794;
const A4_HEIGHT_PX = 1123;

export default function App() {
  const [billData, setBillData] = useState(loadSavedBillData);
  const [history, setHistory] = useState(loadBillHistory);
  const [showHistory, setShowHistory] = useState(false);
  const [mobileTab, setMobileTab] = useState("form");
  const [saveState, setSaveState] = useState("idle");
  const [isDownloading, setIsDownloading] = useState(false);
  const [isMailing, setIsMailing] = useState(false);
  const [zoom, setZoom] = useState("auto");
  const [fitScale, setFitScale] = useState(1);
  const [popup, setPopup] = useState(null);
  const [mailWebhookUrl, setMailWebhookUrl] = useState(loadMailWebhookUrl);
  const [showMailSetup, setShowMailSetup] = useState(false);
  const [webhookInput, setWebhookInput] = useState("");
  const [copiedScript, setCopiedScript] = useState(false);
  const saveTimerRef = useRef(null);
  const previewStageRef = useRef(null);

  useLayoutEffect(() => {
    const el = previewStageRef.current;
    if (!el) return;

    const updateFitScale = () => {
      if (showHistory || (mobileTab !== "preview" && window.innerWidth < 1024)) {
        return;
      }
      const availableWidth = el.clientWidth;
      if (availableWidth > 0) {
        setFitScale(
          Math.min(1, Math.max(0.25, (availableWidth - 2) / A4_WIDTH_PX))
        );
      }
    };

    updateFitScale();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(updateFitScale);
      observer.observe(el);
      return () => observer.disconnect();
    }

    window.addEventListener("resize", updateFitScale);
    return () => window.removeEventListener("resize", updateFitScale);
  }, [mobileTab, showHistory]);

  useEffect(() => {
    const onResize = () => {
      const el = previewStageRef.current;
      if (!el) return;
      if (showHistory || (mobileTab !== "preview" && window.innerWidth < 1024)) {
        return;
      }
      const availableWidth = el.clientWidth;
      if (availableWidth > 0) {
        setFitScale(
          Math.min(1, Math.max(0.25, (availableWidth - 2) / A4_WIDTH_PX))
        );
      }
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [mobileTab, showHistory]);

  const effectiveScale = zoom === "auto" ? fitScale : zoom;

  const handleSaveData = () => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(billData));
      setSaveState("saved");
    } catch {
      try {
        const withoutImages = {
          ...billData,
          previousImage: null,
          currentImage: null,
          posterImage: null,
        };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(withoutImages));
        setSaveState("saved-no-images");
      } catch {
        setSaveState("error");
      }
    }

    if (saveTimerRef.current) {
      clearTimeout(saveTimerRef.current);
    }
    saveTimerRef.current = setTimeout(() => {
      setSaveState("idle");
    }, 2200);
  };

  const addBillToHistory = (data = billData) => {
    const entry = createHistoryEntry(data);
    setHistory((prev) => {
      const next = [entry, ...prev].slice(0, 50);
      persistBillHistory(next);
      return next;
    });
  };

  const handleLoadBill = (entry) => {
    setBillData((prev) => ({
      ...prev,
      tenant: entry.tenant ?? prev.tenant,
      room: entry.room ?? prev.room,
      period: entry.period ?? "",
      previous: entry.previous ?? "",
      current: entry.current ?? "",
      rate: entry.rate ?? "",
      upiId: entry.upiId ?? prev.upiId,
      signature: entry.signature ?? "",
      headerColor: entry.headerColor ?? "blue",
      fixedCharge: Boolean(entry.fixedCharge),
      billStatus: entry.billStatus ?? "none",
      generated: entry.generated ?? "",
      due: entry.due ?? "",
    }));
    setShowHistory(false);
    setMobileTab("form");
  };

  const handleNextMonth = (entry) => {
    const today = new Date().toISOString().slice(0, 10);
    setBillData((prev) => ({
      ...prev,
      tenant: entry.tenant ?? prev.tenant,
      room: entry.room ?? prev.room,
      period: "",
      previous: entry.current || entry.previous || "",
      current: "",
      rate: entry.rate ?? prev.rate,
      upiId: entry.upiId ?? prev.upiId,
      signature: entry.signature ?? prev.signature,
      headerColor: entry.headerColor ?? prev.headerColor,
      fixedCharge: Boolean(entry.fixedCharge),
      billStatus: "none",
      generated: today,
      due: "",
      previousImage: null,
      currentImage: null,
    }));
    setShowHistory(false);
    setMobileTab("form");
  };

  const handleDeleteHistory = (id) => {
    setHistory((prev) => {
      const next = prev.filter((item) => item.id !== id);
      persistBillHistory(next);
      return next;
    });
  };

  const handleClearHistory = () => {
    setHistory([]);
    persistBillHistory([]);
  };

  const buildBillSummaryLines = () => {
    const units = Math.max(
      Number(billData.current || 0) - Number(billData.previous || 0),
      0
    );
    const total =
      units * Number(billData.rate || 0) + (billData.fixedCharge ? 12 : 0);

    return [
      `Electricity Bill Statement`,
      `Tenant: ${billData.tenant || "-"}`,
      billData.period ? `Period: ${billData.period}` : null,
      `Meter: ${billData.previous || 0} -> ${billData.current || 0} (${units} kWh)`,
      `Total Payable: ₹${total.toFixed(2)}`,
      billData.due ? `Due Date: ${billData.due}` : null,
      billData.upiId ? `UPI ID: ${billData.upiId}` : null,
    ].filter(Boolean);
  };

  const handleShareTelegram = async () => {
    const lines = buildBillSummaryLines().join("\n");

    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(lines);
      }
    } catch {
      // Ignore clipboard permission failure
    }

    window.location.href = `tg://msg?text=${encodeURIComponent(lines)}`;

    setPopup({
      type: "telegram",
      title: "Ready to Send on Telegram",
      message:
        "Telegram app has been triggered and the bill summary is copied to your clipboard. If you use Telegram in the browser, open Telegram Web and paste (Ctrl+V).",
      actionLabel: "Open Telegram Web",
      actionUrl: "https://web.telegram.org/k/",
    });
  };

  const generatePdfArtifact = async () => {
    const bill = document.getElementById("billSection");
    if (!bill) {
      throw new Error("Bill preview not found.");
    }

    if (document.fonts?.ready) {
      await document.fonts.ready;
    }

    const captureAtScale = async (scale) =>
      html2canvas(bill, {
        scale,
        useCORS: true,
        allowTaint: false,
        backgroundColor: "#ffffff",
        imageTimeout: 0,
        logging: false,
        onclone: (clonedDoc) => {
          const box = clonedDoc.getElementById("previewBox");
          if (box) {
            box.style.width = "auto";
            box.style.height = "auto";
          }
          const wrapper = clonedDoc.getElementById("previewScaleWrapper");
          if (wrapper) {
            wrapper.style.transform = "none";
            wrapper.style.width = "auto";
            wrapper.style.height = "auto";
          }
        },
      });

    const buildPdfFromCanvas = (canvas, quality = 0.96) => {
      const imgData = canvas.toDataURL("image/jpeg", quality);

      const pdf = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4",
        compress: true,
      });

      const pageWidth = 210;
      const pageHeight = 297;

      const ratio = Math.min(
        pageWidth / canvas.width,
        pageHeight / canvas.height
      );

      const imgWidth = canvas.width * ratio;
      const imgHeight = canvas.height * ratio;

      const x = (pageWidth - imgWidth) / 2;
      const y = (pageHeight - imgHeight) / 2;

      pdf.addImage(
        imgData,
        "JPEG",
        x,
        y,
        imgWidth,
        imgHeight,
        undefined,
        "NONE"
      );

      return pdf;
    };

    const maxPdfBytes = 6.8 * 1024 * 1024;
    let canvas = await captureAtScale(4);
    if (!canvas || canvas.width === 0 || canvas.height === 0) {
      canvas = await captureAtScale(3);
    }

    let pdf = buildPdfFromCanvas(canvas, 0.96);
    if (pdf.output("arraybuffer").byteLength > maxPdfBytes) {
      pdf = buildPdfFromCanvas(canvas, 0.92);
    }
    if (pdf.output("arraybuffer").byteLength > maxPdfBytes) {
      const fallbackCanvas = await captureAtScale(3);
      if (fallbackCanvas && fallbackCanvas.width > 0) {
        pdf = buildPdfFromCanvas(fallbackCanvas, 0.92);
      }
    }

    const tenantName = billData.tenant?.trim() || "Tenant";
    const fileName = `Electricity-Bill-${tenantName.replace(/\s+/g, "-")}.pdf`;

    return { pdf, fileName };
  };

  const downloadPDF = async () => {
    setIsDownloading(true);

    try {
      const { pdf, fileName } = await generatePdfArtifact();
      pdf.save(fileName);
      addBillToHistory(billData);
      setPopup({
        type: "success",
        title: "PDF Downloaded Successfully",
        message: `${fileName} has been saved to your device.`,
      });
    } catch (error) {
      console.error("PDF generation failed:", error);
      setPopup({
        type: "error",
        title: "Download Failed",
        message: "Unable to generate PDF. Please try again.",
      });
    } finally {
      setIsDownloading(false);
    }
  };

  const sendPdfSilently = async (targetWebhookUrl) => {
    setIsMailing(true);

    try {
      const { pdf, fileName } = await generatePdfArtifact();
      const dataUri = pdf.output("datauristring");
      const pdfBase64 = dataUri.split(",")[1] || "";

      const subject = `Electricity Bill - ${billData.tenant || "Tenant"}${
        billData.period ? ` (${billData.period})` : ""
      }`;
      const body = buildBillSummaryLines().join("\n");

      const isAppsScript = targetWebhookUrl.includes("script.google.com");
      const response = await fetch(targetWebhookUrl, {
        method: "POST",
        redirect: "follow",
        headers: {
          "Content-Type": isAppsScript
            ? "text/plain;charset=utf-8"
            : "application/json",
        },
        body: JSON.stringify({
          to: TARGET_MAIL_EMAIL,
          subject,
          body,
          fileName,
          pdfBase64,
        }),
      });

      if (!response.ok) {
        throw new Error(`Mail service returned status ${response.status}`);
      }

      const result = await response.json().catch(() => ({ ok: true }));
      if (result && result.ok === false) {
        throw new Error(result.error || "Mail service rejected the request.");
      }

      addBillToHistory(billData);
      setPopup({
        type: "mail",
        title: "PDF Mailed Successfully",
        message: `${fileName} has been sent directly to ${TARGET_MAIL_EMAIL}.`,
      });
    } catch (error) {
      console.error("Silent mail failed:", error);
      setPopup({
        type: "error",
        title: "Unable to Send Email",
        message:
          error?.message ||
          "Could not reach the mail endpoint. Please check your Web App URL and try again.",
      });
    } finally {
      setIsMailing(false);
    }
  };

  const handleMailedMe = async () => {
    if (!mailWebhookUrl) {
      setWebhookInput("");
      setShowMailSetup(true);
      return;
    }

    await sendPdfSilently(mailWebhookUrl);
  };

  const handleSaveWebhookAndSend = async (e) => {
    e.preventDefault();
    const cleaned = webhookInput.trim();
    if (!cleaned) return;

    try {
      localStorage.setItem(MAIL_WEBHOOK_STORAGE_KEY, cleaned);
    } catch {
      // Ignore storage errors
    }
    setMailWebhookUrl(cleaned);
    setShowMailSetup(false);
    await sendPdfSilently(cleaned);
  };

  const handleCopyAppsScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_SNIPPET);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div className="h-[100dvh] lg:h-screen overflow-hidden bg-slate-100 font-outfit flex flex-col">
      {/* MOBILE & TABLET TOP TAB BAR */}
      <nav className="lg:hidden shrink-0 bg-white border-b border-slate-200 px-3 py-2 flex items-center justify-between gap-2 z-20">
        <div className="inline-flex w-full bg-slate-100 p-1 rounded-xl gap-1">
          <button
            type="button"
            onClick={() => {
              setShowHistory(false);
              setMobileTab("form");
            }}
            className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all ${
              !showHistory && mobileTab === "form"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Edit Bill
          </button>

          <button
            type="button"
            onClick={() => {
              setShowHistory(false);
              setMobileTab("preview");
            }}
            className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all ${
              !showHistory && mobileTab === "preview"
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            Preview A4
          </button>

          <button
            type="button"
            onClick={() => setShowHistory(true)}
            className={`flex-1 py-1.5 px-2.5 rounded-lg text-xs font-semibold transition-all inline-flex items-center justify-center gap-1.5 ${
              showHistory
                ? "bg-white text-slate-900 shadow-sm"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <span>History</span>
            {history.length > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-slate-900 text-white text-[10px] font-bold leading-none">
                {history.length}
              </span>
            )}
          </button>
        </div>
      </nav>

      <div className="flex-1 min-h-0 flex flex-col lg:flex-row relative">
        {/* LEFT SIDEBAR: EDITOR OR HISTORY */}
        <div
          className={`${
            showHistory || mobileTab === "form"
              ? "flex-1 min-h-0 flex flex-col"
              : "hidden"
          } lg:flex lg:flex-none lg:h-full`}
        >
          {showHistory ? (
            <aside className="w-full h-full lg:w-[360px] lg:min-w-[360px] flex flex-col bg-white border-b lg:border-b-0 lg:border-r border-slate-200/90 shadow-sm min-h-0">
              <BillHistory
                history={history}
                onLoadBill={handleLoadBill}
                onNextMonth={handleNextMonth}
                onDeleteEntry={handleDeleteHistory}
                onClearHistory={handleClearHistory}
                onSaveCurrentToHistory={() => addBillToHistory(billData)}
                onClose={() => setShowHistory(false)}
                themeColor={billData.headerColor}
              />
            </aside>
          ) : (
            <BillForm
              billData={billData}
              setBillData={setBillData}
              onDownload={downloadPDF}
              isDownloading={isDownloading}
              onSave={handleSaveData}
              saveState={saveState}
              historyCount={history.length}
              onOpenHistory={() => setShowHistory(true)}
            />
          )}
        </div>

        {/* RIGHT PREVIEW (KEPT MOUNTED OFF-SCREEN ON MOBILE EDIT TAB SO PDF EXPORT ALWAYS WORKS) */}
        <main
          className={`${
            !showHistory && mobileTab === "preview"
              ? "flex-1 min-h-0 overflow-auto p-3 sm:p-6"
              : "fixed -left-[9999px] top-0 w-[820px] -z-50 pointer-events-none"
          } lg:static lg:z-auto lg:flex-1 lg:h-full lg:w-auto lg:pointer-events-auto lg:overflow-auto lg:p-8 bg-slate-100`}
        >
          <div className="max-w-[210mm] mx-auto">
            {/* INTERACTIVE PREVIEW TOOLBAR */}
            <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3 mb-3 px-1">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                <span className="text-xs font-semibold text-slate-600">
                  Live Bill Preview
                </span>
                <span className="text-[11px] text-slate-400 hidden sm:inline">
                  · A4 (210 × 297 mm)
                </span>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                {/* STATUS STAMP */}
                <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl p-0.5 text-[11px] font-semibold">
                  {[
                    { id: "none", label: "No Stamp" },
                    { id: "unpaid", label: "Due" },
                    { id: "paid", label: "Paid" },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        setBillData((prev) => ({
                          ...prev,
                          billStatus: opt.id,
                        }))
                      }
                      className={`px-2 sm:px-2.5 py-1 rounded-lg transition-colors ${
                        (billData.billStatus || "none") === opt.id
                          ? opt.id === "paid"
                            ? "bg-emerald-600 text-white"
                            : opt.id === "unpaid"
                            ? "bg-amber-500 text-white"
                            : "bg-slate-900 text-white"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                {/* ZOOM CONTROLS */}
                <div className="inline-flex items-center bg-white border border-slate-200 rounded-xl p-0.5 text-[11px] font-semibold">
                  {[
                    { value: "auto", label: "Fit" },
                    { value: 0.75, label: "75%" },
                    { value: 0.9, label: "90%" },
                    { value: 1, label: "100%" },
                  ].map((item) => (
                    <button
                      key={item.value}
                      type="button"
                      onClick={() => setZoom(item.value)}
                      className={`px-2 py-1 rounded-lg transition-colors ${
                        zoom === item.value
                          ? "bg-slate-900 text-white"
                          : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* TELEGRAM SHARE */}
                <button
                  type="button"
                  onClick={handleShareTelegram}
                  title="Send bill summary via Telegram"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-[11px] font-semibold shadow-sm transition-colors"
                >
                  <svg
                    className="w-3.5 h-3.5"
                    fill="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
                  </svg>
                  <span>Telegram</span>
                </button>

                {/* MAILED ME */}
                <div className="inline-flex items-center">
                  <button
                    type="button"
                    onClick={handleMailedMe}
                    disabled={isMailing}
                    title={`Send PDF directly to ${TARGET_MAIL_EMAIL}`}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-70 disabled:cursor-wait text-white text-[11px] font-semibold shadow-sm transition-colors ${
                      mailWebhookUrl ? "rounded-l-xl" : "rounded-xl"
                    }`}
                  >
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
                        d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                      />
                    </svg>
                    <span>{isMailing ? "Sending..." : "Mailed Me"}</span>
                  </button>

                  {mailWebhookUrl && (
                    <button
                      type="button"
                      onClick={() => {
                        setWebhookInput(mailWebhookUrl);
                        setShowMailSetup(true);
                      }}
                      title="Configure mail webhook URL"
                      className="px-2 py-1.5 rounded-r-xl bg-blue-700 hover:bg-blue-800 border-l border-blue-500/60 text-white text-[11px] shadow-sm transition-colors"
                    >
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
                          d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"
                        />
                        <path
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"
                        />
                      </svg>
                    </button>
                  )}
                </div>
                {/* MOBILE/TABLET QUICK DOWNLOAD PDF */}
                <button
                  type="button"
                  onClick={downloadPDF}
                  disabled={isDownloading}
                  className="lg:hidden inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-70 text-white text-[11px] font-semibold shadow-sm transition-colors"
                >
                  <svg
                    className="w-3.5 h-3.5"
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
                  <span>{isDownloading ? "PDF..." : "PDF"}</span>
                </button>
              </div>
            </div>

            <div
              ref={previewStageRef}
              className="w-full overflow-x-auto pb-6"
            >
              <div
                id="previewBox"
                className="mx-auto shrink-0"
                style={{
                  width: `${Math.round(A4_WIDTH_PX * effectiveScale)}px`,
                  height: `${Math.round(A4_HEIGHT_PX * effectiveScale)}px`,
                }}
              >
                <div
                  id="previewScaleWrapper"
                  style={{
                    width: `${A4_WIDTH_PX}px`,
                    height: `${A4_HEIGHT_PX}px`,
                    transform: `scale(${effectiveScale})`,
                    transformOrigin: "top left",
                  }}
                >
                  <BillPreview billData={billData} />
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>

      {/* ONE-TIME SILENT MAIL SETUP MODAL */}
      {showMailSetup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Connect Silent Mail Sender (One-Time)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Send PDF bills straight to{" "}
                  <span className="font-semibold text-slate-700">
                    {TARGET_MAIL_EMAIL}
                  </span>{" "}
                  with one click.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowMailSetup(false)}
                className="text-slate-400 hover:text-slate-700 text-lg font-bold leading-none px-1"
              >
                ×
              </button>
            </div>

            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-2 text-xs text-slate-600">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-800">
                  Quick Google Apps Script Setup
                </span>
                <button
                  type="button"
                  onClick={handleCopyAppsScript}
                  className="px-2.5 py-1 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[11px] font-semibold text-slate-700 transition-colors"
                >
                  {copiedScript ? "✓ Copied" : "Copy Script"}
                </button>
              </div>
              <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-500">
                <li>
                  Open{" "}
                  <a
                    href="https://script.google.com"
                    target="_blank"
                    rel="noreferrer"
                    className="text-blue-600 underline"
                  >
                    script.google.com
                  </a>{" "}
                  → New Project → <strong>delete</strong>{" "}
                  <code>function myFunction() &#123;&#125;</code> and paste the
                  copied script at top level.
                </li>
                <li>
                  Click <strong>Deploy → New deployment → Web app</strong> (Execute as{" "}
                  <em>Me</em>, Access: <em>Anyone</em>).
                </li>
                <li>Paste the Web App URL below (saved locally for future clicks).</li>
              </ol>
            </div>

            <form onSubmit={handleSaveWebhookAndSend} className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                  Web App / Mail Endpoint URL
                </label>
                <input
                  type="url"
                  required
                  placeholder="https://script.google.com/macros/s/.../exec"
                  value={webhookInput}
                  onChange={(e) => setWebhookInput(e.target.value)}
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 outline-none focus:bg-white focus:border-blue-500 focus:ring-4 focus:ring-blue-500/15"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowMailSetup(false)}
                  className="flex-1 py-2.5 px-3 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 px-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold shadow-sm transition-colors"
                >
                  Save &amp; Send Now
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODERN STATUS MODAL POPUP */}
      {popup && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 text-center space-y-4">
            <div
              className={`w-12 h-12 rounded-2xl mx-auto flex items-center justify-center ${
                popup.type === "error"
                  ? "bg-rose-50 text-rose-600 border border-rose-200"
                  : popup.type === "mail"
                  ? "bg-blue-50 text-blue-600 border border-blue-200"
                  : popup.type === "telegram"
                  ? "bg-sky-50 text-sky-600 border border-sky-200"
                  : "bg-emerald-50 text-emerald-600 border border-emerald-200"
              }`}
            >
              {popup.type === "error" ? (
                <svg
                  className="w-6 h-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2.2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              ) : popup.type === "mail" ? (
                <svg
                  className="w-6 h-6"
                  fill="none"
                  viewBox="0 0 24 24"
                  stroke="currentColor"
                  strokeWidth={2}
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"
                  />
                </svg>
              ) : popup.type === "telegram" ? (
                <svg
                  className="w-6 h-6"
                  fill="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path d="M9.78 18.65l.28-4.23 7.68-6.92c.34-.31-.07-.46-.52-.19L7.74 13.3 3.64 12c-.88-.25-.89-.86.2-1.3l15.97-6.16c.73-.33 1.43.18 1.15 1.3l-2.72 12.81c-.19.91-.74 1.13-1.5.71L12.6 16.3l-1.99 1.93c-.23.23-.42.42-.83.42z" />
                </svg>
              ) : (
                <svg
                  className="w-6 h-6"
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
              )}
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-900">
                {popup.title}
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                {popup.message}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {popup.actionUrl && (
                <a
                  href={popup.actionUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setPopup(null)}
                  className="flex-1 py-2.5 px-4 rounded-xl bg-sky-500 hover:bg-sky-600 text-white text-sm font-semibold shadow-sm transition-all text-center"
                >
                  {popup.actionLabel}
                </a>
              )}
              <button
                type="button"
                onClick={() => setPopup(null)}
                className="flex-1 py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 active:scale-[0.99] text-white text-sm font-semibold shadow-sm transition-all"
              >
                Ok
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
