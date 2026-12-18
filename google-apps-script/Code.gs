/**
 * My Fish - Jobs API (bound to spreadsheet "My Fish Jobs")
 *
 * Deploy: Deploy > New deployment > Web app
 *   Execute as: Me
 *   Who has access: Anyone
 * Then copy the Web App URL into js/jobs-remote.js (APPS_SCRIPT_URL).
 */

var SHEET_NAME = 'Jobs';

var HEADERS = [
  'id', 'type', 'reward', 'title', 'story', 'prompt', 'mode',
  'choice1', 'choice2', 'choice3', 'choice4', 'answer', 'answers'
];

/**
 * GET → JSON { ok, jobs: [...] }
 * CORS enabled for browser game.
 */
function doGet(e) {
  try {
    var jobs = readJobsFromSheet_();
    return jsonResponse_({ ok: true, updatedAt: new Date().toISOString(), jobs: jobs });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message || err) }, 500);
  }
}

/** Menu in Sheets UI */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('My Fish')
      .addItem('Đảm bảo header + tab Jobs', 'ensureSheetSetup')
      .addToUi();
  } catch (e) { /* no UI in editor/web */ }
}

function safeAlert_(msg) {
  try {
    SpreadsheetApp.getUi().alert(msg);
  } catch (e) {
    Logger.log(msg);
  }
}

function ensureSheetSetup() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
  }
  var first = sheet.getRange(1, 1, 1, HEADERS.length).getValues()[0];
  var empty = first.every(function (c) { return c === '' || c == null; });
  if (empty) {
    sheet.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]);
    sheet.getRange(1, 1, 1, HEADERS.length)
      .setFontWeight('bold')
      .setBackground('#1aa6c4')
      .setFontColor('#ffffff');
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, HEADERS.length);
  }
  // Rename default sheet if still named Trang tính1 / Sheet1 and unused
  var legacy = ss.getSheetByName('Trang tính1') || ss.getSheetByName('Sheet1');
  if (legacy && legacy.getName() !== SHEET_NAME && legacy.getLastRow() <= 1) {
    try { ss.deleteSheet(legacy); } catch (e) { /* keep if only sheet */ }
  }
  safeAlert_('Tab "' + SHEET_NAME + '" đã sẵn sàng.');
}

function readJobsFromSheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) throw new Error('Không tìm thấy tab "' + SHEET_NAME + '"');

  var values = sheet.getDataRange().getValues();
  if (!values.length) return [];

  var headers = values[0].map(function (h) { return String(h).trim().toLowerCase(); });
  var jobs = [];
  for (var r = 1; r < values.length; r++) {
    var row = values[r];
    if (!row[0]) continue;
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      obj[headers[c]] = row[c];
    }
    var job = normalizeJob_(obj);
    if (job) jobs.push(job);
  }
  return jobs;
}

function normalizeJob_(obj) {
  var id = String(obj.id || '').trim();
  if (!id) return null;
  var type = String(obj.type || 'quiz').trim().toLowerCase();
  var mode = String(obj.mode || 'choice').trim().toLowerCase();
  var reward = Number(obj.reward);
  if (!reward) {
    reward = type === 'translate' ? 20 : (type === 'quiz' || type === 'vietnamese' || type === 'science') ? 18 : 15;
  }
  var choices = [obj.choice1, obj.choice2, obj.choice3, obj.choice4]
    .map(function (x) { return String(x == null ? '' : x).trim(); })
    .filter(Boolean);
  var answer = String(obj.answer || '').trim();
  var answers = String(obj.answers || '')
    .split('|')
    .map(function (s) { return s.trim(); })
    .filter(Boolean);
  if (!answers.length && answer) answers = [answer];

  var job = {
    id: id,
    type: type,
    reward: reward,
    title: String(obj.title || id).trim(),
    story: String(obj.story || '').trim(),
    prompt: String(obj.prompt || '').trim(),
    mode: mode === 'type' ? 'type' : 'choice',
    answer: answer || answers[0] || '',
  };
  if (job.mode === 'choice') job.choices = choices.length ? choices : answers;
  if (answers.length > 1) job.answers = answers;
  return job;
}

function jsonResponse_(payload, status) {
  var out = ContentService.createTextOutput(JSON.stringify(payload));
  out.setMimeType(ContentService.MimeType.JSON);
  // Apps Script Web App: CORS is allowed for simple GET from browsers when deployed as Anyone
  return out;
}
