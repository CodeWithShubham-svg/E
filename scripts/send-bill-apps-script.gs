/**
 * Google Apps Script — Silent PDF Email Sender for Sub-Meter Bill Generator
 *
 * Setup (takes ~1 minute):
 * 1. Open https://script.google.com and create a New Project.
 * 2. Paste this entire file into Code.gs and save.
 * 3. Click Deploy -> New deployment -> Select type: Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 4. Authorize Gmail access when prompted, copy the Web App URL,
 *    and paste it into the "Mailed Me" setup box (or VITE_MAIL_WEBHOOK_URL in .env).
 */

const DEFAULT_RECIPIENT = "shubhamchaurasia159@gmail.com";

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents ? e.postData.contents : "{}";
    const data = JSON.parse(raw);

    const recipient = (data.to || DEFAULT_RECIPIENT).trim();
    const subject = data.subject || "Electricity Consumption Bill";
    const body = data.body || "Please find attached your electricity consumption bill.";
    const fileName = data.fileName || "Electricity-Bill.pdf";
    const pdfBase64 = data.pdfBase64 || "";

    if (!pdfBase64) {
      return jsonResponse({ ok: false, error: "Missing pdfBase64 payload." });
    }

    const bytes = Utilities.base64Decode(pdfBase64);
    const pdfBlob = Utilities.newBlob(bytes, "application/pdf", fileName);

    GmailApp.sendEmail(recipient, subject, body, {
      attachments: [pdfBlob],
      name: "Electricity Bill Generator",
    });

    return jsonResponse({ ok: true, sentTo: recipient, fileName });
  } catch (err) {
    return jsonResponse({
      ok: false,
      error: err && err.message ? err.message : String(err),
    });
  }
}

function doGet() {
  return jsonResponse({
    ok: true,
    service: "Sub-Meter Bill Silent Mailer",
    recipient: DEFAULT_RECIPIENT,
  });
}

function jsonResponse(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
    ContentService.MimeType.JSON
  );
}
