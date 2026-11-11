// Bound to EMAIL INQUIRIES. Enable the Google Sheets API under Apps Script > Services.
const SPREADSHEET_ID = '1Ry-vLx7Wh4HqFof0ip199kVREVckS4idUZFDCUf4XF4';
const INQUIRIES_TAB_ID = 0;
const INQUIRY_HEADERS = ['ID', 'Full Name', 'Email Address', 'Phone Number', 'Business Name', 'Message', 'Date and Time'];

function doPost(e) {
  let body;
  try {
    body = JSON.parse(e && e.postData && e.postData.contents);
  } catch (_) {
    return reply_({ ok: false, error: 'invalid_request' });
  }
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return reply_({ ok: false, error: 'invalid_request' });
  }

  try {
    return receiveInquiry_(body, e);
  } catch (error) {
    const safeErrors = ['sheet_missing', 'sheet_headers', 'sheets_service', 'sheet_access', 'sheet_busy'];
    const code = error && error.message;
    return reply_({ ok: false, error: safeErrors.includes(code) ? code : 'script_failed' });
  }
}

function receiveInquiry_(body, e) {
  const token = PropertiesService.getScriptProperties().getProperty('INQUIRY_WEBHOOK_TOKEN');
  // POST to the deployment's bare /exec URL. Some Google endpoints reject extra path segments.
  // The secret is added by our server, never by the browser. Legacy paths remain supported.
  const suppliedToken = Object.prototype.hasOwnProperty.call(body, 'webhook_token')
    ? body.webhook_token : e.pathInfo;
  if (!token || !/^[a-f0-9]{64}$/.test(token) || suppliedToken !== token) {
    return reply_({ ok: false, error: 'unauthorized' });
  }

  const submission = body.payload || body;
  if (typeof submission !== 'object' || Array.isArray(submission)) {
    return reply_({ ok: false, error: 'invalid_request' });
  }
  if (submission.form_name === 'configuration-check') {
    inquiryTab_();
    requireSheetsService_();
    try {
      const metadata = Sheets.Spreadsheets.get(SPREADSHEET_ID, { fields: 'spreadsheetId' });
      if (metadata.spreadsheetId !== SPREADSHEET_ID) throw new Error('Unexpected spreadsheet.');
    } catch (_) {
      throw new Error('sheet_access');
    }
    return reply_({ ok: true, ready: true });
  }
  if (submission.form_name !== 'contact') return reply_({ ok: true, ignored: true });

  const data = submission.data || {};
  const received = Date.parse(submission.created_at);
  if (![submission.id, data.name, data.email, data.message].every(value => typeof value === 'string' && value.trim()) ||
      (data.phone !== undefined && typeof data.phone !== 'string') ||
      (data.business !== undefined && typeof data.business !== 'string') ||
      !Number.isFinite(received)) {
    return reply_({ ok: false, error: 'invalid submission' });
  }

  // Serialize the ID check and append, including when Netlify redelivers an event.
  requireSheetsService_();
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(10000);
  } catch (_) {
    throw new Error('sheet_busy');
  }
  try {
    const tab = inquiryTab_();

    const lastRow = tab.getLastRow();
    const existing = lastRow > 1 && tab.getRange(2, 1, lastRow - 1, 1)
      .createTextFinder(submission.id).matchEntireCell(true).matchCase(true).findNext();
    if (!existing) {
      const fields = [submission.id, data.name, data.email, data.phone || '', data.business || '', data.message];
      // Explicit string values preserve +63, leading zeros and literal text starting with '='.
      const values = fields.map(text => ({ userEnteredValue: { stringValue: text } }));
      // Sheets dates count days since 1899-12-30. Philippine wall time is UTC+08:00.
      const manilaDate = 25569 + received / 86400000 + 8 / 24;
      values.push({
        userEnteredValue: { numberValue: manilaDate },
        userEnteredFormat: { numberFormat: { type: 'DATE_TIME', pattern: 'yyyy-mm-dd hh:mm:ss' } },
      });
      Sheets.Spreadsheets.batchUpdate({
        requests: [{ appendCells: {
          sheetId: INQUIRIES_TAB_ID,
          rows: [{ values }],
          fields: 'userEnteredValue,userEnteredFormat.numberFormat',
        } }],
      }, SPREADSHEET_ID);
    }
  } finally {
    lock.releaseLock();
  }
  return reply_({ ok: true, id: submission.id });
}

function inquiryTab_() {
  let tab;
  let headers;
  try {
    tab = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetById(INQUIRIES_TAB_ID);
    if (tab) headers = tab.getRange(1, 1, 1, INQUIRY_HEADERS.length).getDisplayValues()[0];
  } catch (_) {
    throw new Error('sheet_access');
  }
  if (!tab) throw new Error('sheet_missing');
  if (!INQUIRY_HEADERS.every((expected, index) => String(headers[index] || '').trim() === expected)) {
    throw new Error('sheet_headers');
  }
  return tab;
}

function requireSheetsService_() {
  if (typeof Sheets === 'undefined' || !Sheets.Spreadsheets ||
      typeof Sheets.Spreadsheets.get !== 'function' || typeof Sheets.Spreadsheets.batchUpdate !== 'function') {
    throw new Error('sheets_service');
  }
}

function reply_(body) {
  return ContentService.createTextOutput(JSON.stringify(body)).setMimeType(ContentService.MimeType.JSON);
}
