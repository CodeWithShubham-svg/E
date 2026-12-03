export default function QRPayment({ amount, upiId }) {
  if (!upiId) {
    return (
      <div className="flex items-center gap-3.5">
        <div className="w-24 h-24 aspect-square border border-dashed border-slate-300 rounded-xl flex items-center justify-center bg-slate-50 shrink-0">
          <span className="text-[10px] text-slate-400 text-center px-2 leading-normal">
            QR unavailable
          </span>
        </div>
        <div>
          <p className="text-xs font-semibold text-slate-700 leading-normal">
            UPI Payment
          </p>
          <p className="text-[11px] text-slate-400 leading-normal mt-0.5">
            Add UPI ID
          </p>
        </div>
      </div>
    );
  }

  const paymentUrl =
    `upi://pay?pa=${encodeURIComponent(upiId)}` +
    `&pn=${encodeURIComponent("Electricity Bill")}` +
    `&am=${Number(amount || 0).toFixed(2)}` +
    `&cu=INR`;

  const qrUrl =
    `https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=0&data=${encodeURIComponent(
      paymentUrl
    )}`;

  return (
    <div className="flex items-center gap-4">
      <div className="w-24 h-24 aspect-square bg-white border border-slate-200 rounded-xl p-2 shadow-sm shrink-0 flex items-center justify-center">
        <img
          src={qrUrl}
          crossOrigin="anonymous"
          alt="UPI Payment QR Code"
          className="w-full h-full object-contain block"
        />
      </div>

      <div className="text-left min-w-0">
        <p className="text-xs font-semibold text-slate-600 leading-normal">
          Scan to Pay
        </p>
        <p className="text-base font-bold text-slate-900 tracking-tight leading-normal">
          ₹{Number(amount || 0).toFixed(2)}
        </p>
        <p className="text-[11px] text-slate-500 leading-normal break-all max-w-[230px]">
          {upiId}
        </p>
      </div>
    </div>
  );
}
