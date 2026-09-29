/**
 * GRELA quote form → Google Sheet + email notification (free, no server).
 *
 * SETUP (about 5 minutes, one time):
 *  1. Create a new Google Sheet (e.g. "GRELA Enquiries") in the Google account that should own the data.
 *  2. In the sheet: Extensions → Apps Script. Delete the sample code and paste this whole file.
 *  3. Set NOTIFY_EMAIL below to the address that should receive each enquiry. Save (disk icon).
 *  4. Click Deploy → New deployment → gear icon → "Web app".
 *       Execute as:      Me
 *       Who has access:  Anyone
 *     Click Deploy, then Authorize access and allow the permissions
 *     (Google may show "unverified app" — click Advanced → Go to project; it is your own script).
 *  5. Copy the "Web app URL" (ends in /exec) and paste it into FORM_ENDPOINT in src/js/config.js.
 *
 * If you edit this script later: Deploy → Manage deployments → edit (pencil) → Version: New version → Deploy.
 * The URL stays the same.
 */

const NOTIFY_EMAIL = 'sales@grela.in'; // where each enquiry is emailed. Leave '' to only save to the sheet.
const SHEET_NAME = 'Enquiries';
const FIELDS = ['name', 'company', 'email', 'phone', 'sector', 'location', 'area', 'message', 'page'];
const HEADERS = ['Received', 'Name', 'Company', 'Email', 'Phone', 'Sector', 'Location', 'Area', 'Message', 'Page'];

function doPost(e) {
  const p = (e && e.parameter) || {};

  // Spam trap: real visitors never see the "website" field.
  if (p.website) return json_({ result: 'ok' });
  if (!p.name || !p.email) return json_({ result: 'error', error: 'Name and email are required.' });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(HEADERS);
      sheet.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
      sheet.setFrozenRows(1);
    }
    sheet.appendRow([new Date()].concat(FIELDS.map((f) => clean_(p[f]))));
  } finally {
    lock.releaseLock();
  }

  // The row is saved; a mail problem should not make the visitor think the form failed.
  if (NOTIFY_EMAIL) {
    try {
      const body = FIELDS.map((f, i) => HEADERS[i + 1] + ': ' + (p[f] || '-')).join('\n');
      const mail = {
        to: NOTIFY_EMAIL,
        subject: 'New GRELA enquiry — ' + (p.sector || 'General') + ' — ' + p.name,
        body: body + '\n\nAll enquiries: ' + SpreadsheetApp.getActiveSpreadsheet().getUrl(),
      };
      if (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(p.email)) mail.replyTo = p.email;
      MailApp.sendEmail(mail);
    } catch (err) {
      console.error('Notification email failed: ' + err);
    }
  }

  return json_({ result: 'ok' });
}

// Lets you open the /exec URL in a browser to check the deployment is live.
function doGet() {
  return json_({ result: 'ok', message: 'GRELA form endpoint is running.' });
}

// Stop submitted text being interpreted as a spreadsheet formula.
function clean_(v) {
  const s = String(v == null ? '' : v).slice(0, 5000);
  return /^[=+\-@]/.test(s) ? "'" + s : s;
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
