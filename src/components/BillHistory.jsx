import { useState } from "react";
import { BILL_THEMES } from "../themes";

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleDateString(undefined, {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

export default function BillHistory({
  history,
  onLoadBill,
  onNextMonth,
  onDeleteEntry,
  onClearHistory,
  onSaveCurrentToHistory,
  onClose,
  themeColor = "blue",
}) {
  const [query, setQuery] = useState("");
  const [pendingDeleteEntry, setPendingDeleteEntry] = useState(null);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [confirmText, setConfirmText] = useState("");

  const handleOpenClearConfirm = () => {
    setConfirmText("");
    setShowClearConfirm(true);
  };

  const handleConfirmClear = (e) => {
    e.preventDefault();
    if (confirmText.trim() !== "DELETE") return;
    onClearHistory();
    setShowClearConfirm(false);
    setConfirmText("");
  };

  const filtered = history.filter((item) => {
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      (item.tenant || "").toLowerCase().includes(q) ||
      (item.period || "").toLowerCase().includes(q) ||
      (item.room || "").toLowerCase().includes(q)
    );
  });

  const totalUnits = history.reduce((sum, item) => sum + (item.units || 0), 0);
  const totalAmount = history.reduce((sum, item) => sum + (item.total || 0), 0);

  const chartItems = history.slice(0, 6).reverse();
  const maxChartUnits = Math.max(
    1,
    ...chartItems.map((item) => item.units || 0)
  );
  const barColor = (BILL_THEMES[themeColor] || BILL_THEMES.blue).bar;

  return (
    <div className="flex flex-col h-full bg-white">
      {/* PINNED HISTORY HEADER */}
      <div className="shrink-0 px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2 bg-white">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shadow-sm">
            <svg
              className="w-[18px] h-[18px]"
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
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-slate-900 leading-tight">
                Bill History
              </h2>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                {history.length}
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Saved &amp; downloaded bills
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors"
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
              d="M15 19l-7-7 7-7"
            />
          </svg>
          Editor
        </button>
      </div>

      {/* SCROLLABLE CONTENT */}
      <div className="flex-1 overflow-y-auto min-h-0 px-5 py-4 space-y-4">
        {/* VISUAL STATS & MINI CHART */}
        {history.length > 0 && (
          <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3.5 space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div className="bg-white rounded-xl border border-slate-200/70 px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Total Units
                </p>
                <p className="text-sm font-extrabold text-slate-800 mt-0.5">
                  {totalUnits} kWh
                </p>
              </div>
              <div className="bg-white rounded-xl border border-slate-200/70 px-3 py-2">
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  Total Billed
                </p>
                <p className="text-sm font-extrabold text-emerald-700 mt-0.5">
                  ₹{totalAmount.toFixed(0)}
                </p>
              </div>
            </div>

            {chartItems.length > 1 && (
              <div>
                <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 mb-2">
                  Recent Usage Trend (kWh)
                </p>
                <div className="flex items-end gap-2 h-14 px-1">
                  {chartItems.map((item) => {
                    const heightPct = Math.max(
                      18,
                      Math.round(((item.units || 0) / maxChartUnits) * 100)
                    );
                    return (
                      <div
                        key={item.id}
                        title={`${item.period || "Bill"}: ${item.units} kWh`}
                        className="flex-1 flex flex-col items-center gap-1 h-full justify-end"
                      >
                        <div
                          className={`w-full rounded-t-md ${barColor} opacity-85 transition-all`}
                          style={{ height: `${heightPct}%` }}
                        />
                        <span className="text-[9px] font-medium text-slate-400 truncate max-w-[44px]">
                          {item.period || item.units}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}

        {/* SNAPSHOT & SEARCH */}
        <div className="space-y-2.5">
          <button
            type="button"
            onClick={onSaveCurrentToHistory}
            className="w-full py-2 px-3 rounded-xl border border-dashed border-slate-300 bg-slate-50/70 hover:bg-slate-100 hover:border-slate-400 text-xs font-semibold text-slate-700 flex items-center justify-center gap-1.5 transition-colors"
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
                d="M12 4v16m8-8H4"
              />
            </svg>
            Add Current Bill to History
          </button>

          {history.length > 0 && (
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tenant or period..."
              className="w-full bg-slate-50/70 border border-slate-200 rounded-xl px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 outline-none focus:bg-white focus:border-slate-400"
            />
          )}
        </div>

        {/* LIST */}
        {filtered.length === 0 ? (
          <div className="text-center py-10 px-4 rounded-2xl border border-dashed border-slate-200 bg-slate-50/50">
            <svg
              className="w-8 h-8 text-slate-300 mx-auto mb-2"
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
              strokeWidth={1.6}
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p className="text-xs font-semibold text-slate-500">
              {history.length === 0
                ? "No bills in history yet"
                : "No matching bills found"}
            </p>
            <p className="text-[11px] text-slate-400 mt-1">
              Bills are logged automatically when you download a PDF, or click
              above to save a snapshot.
            </p>
          </div>
        ) : (
          <div className="space-y-2.5">
            {filtered.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200/90 bg-white p-3.5 shadow-sm hover:border-slate-300 transition-colors space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`w-2 h-2 rounded-full shrink-0 ${
                          (BILL_THEMES[item.headerColor] || BILL_THEMES.blue).dot
                        }`}
                      />
                      <p className="text-xs font-bold text-slate-900 truncate">
                        {item.tenant || "Unnamed Tenant"}
                      </p>
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      {item.period || "No period"} · {formatDate(item.savedAt)}
                    </p>
                  </div>

                  <span className="text-sm font-extrabold text-slate-900 shrink-0">
                    ₹{Number(item.total || 0).toFixed(2)}
                  </span>
                </div>

                <div className="flex items-center justify-between text-[11px] bg-slate-50 rounded-lg px-2.5 py-1.5 text-slate-600">
                  <span>
                    {item.previous || 0} → {item.current || 0} kWh
                  </span>
                  <span className="font-bold text-slate-800">
                    {item.units || 0} units
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onLoadBill(item)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold transition-colors"
                  >
                    Load Bill
                  </button>
                  <button
                    type="button"
                    onClick={() => onNextMonth(item)}
                    title="Start next month using current reading as previous"
                    className="flex-1 py-1.5 px-2.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-[11px] font-semibold transition-colors"
                  >
                    Next Month →
                  </button>
                  <button
                    type="button"
                    onClick={() => setPendingDeleteEntry(item)}
                    title="Delete entry"
                    className="p-1.5 rounded-lg border border-slate-200 text-slate-400 hover:text-rose-600 hover:border-rose-200 hover:bg-rose-50 transition-colors"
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
                        d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                      />
                    </svg>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* FOOTER */}
      {history.length > 0 && (
        <div className="shrink-0 border-t border-slate-100 px-5 py-3 bg-slate-50/70">
          <button
            type="button"
            onClick={handleOpenClearConfirm}
            className="w-full py-2 rounded-xl text-xs font-semibold text-rose-600 hover:bg-rose-50 border border-transparent hover:border-rose-200 transition-colors"
          >
            Clear All History
          </button>
        </div>
      )}

      {/* CONFIRM DELETE SINGLE ENTRY MODAL */}
      {pendingDeleteEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4 text-center">
            <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-rose-50 text-rose-600 border border-rose-200">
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
                  d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"
                />
              </svg>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-base font-bold text-slate-900">
                Are you sure?
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                Do you want to delete{" "}
                <span className="font-semibold text-slate-700">
                  {pendingDeleteEntry.tenant || "this bill"}
                </span>
                {pendingDeleteEntry.period
                  ? ` (${pendingDeleteEntry.period})`
                  : ""}{" "}
                from history?
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setPendingDeleteEntry(null)}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteEntry(pendingDeleteEntry.id);
                  setPendingDeleteEntry(null);
                }}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold shadow-sm transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* CONFIRM CLEAR ALL HISTORY MODAL */}
      {showClearConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-[2px] p-4">
          <form
            onSubmit={handleConfirmClear}
            className="w-full max-w-sm rounded-2xl bg-white border border-slate-200 shadow-2xl p-6 space-y-4"
          >
            <div className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center bg-rose-50 text-rose-600 border border-rose-200">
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
                  d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                />
              </svg>
            </div>

            <div className="text-center space-y-1.5">
              <h3 className="text-base font-bold text-slate-900">
                Are you sure you want to delete?
              </h3>
              <p className="text-xs text-slate-500 leading-relaxed">
                This will permanently clear all{" "}
                <span className="font-semibold text-slate-700">
                  {history.length}
                </span>{" "}
                saved bill{history.length === 1 ? "" : "s"} from history. Type{" "}
                <span className="font-bold text-rose-600">DELETE</span> to
                confirm.
              </p>
            </div>

            <div>
              <input
                type="text"
                autoFocus
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="Type DELETE to confirm"
                className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2.5 text-sm text-center font-semibold tracking-wider text-slate-800 placeholder:font-normal placeholder:tracking-normal placeholder:text-slate-400 outline-none focus:bg-white focus:border-rose-500 focus:ring-4 focus:ring-rose-500/15"
              />
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setShowClearConfirm(false);
                  setConfirmText("");
                }}
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={confirmText.trim() !== "DELETE"}
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:bg-rose-200 disabled:text-rose-400 disabled:cursor-not-allowed text-white text-xs font-semibold shadow-sm transition-colors"
              >
                Confirm Delete
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
