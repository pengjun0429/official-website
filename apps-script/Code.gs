/**
 * FUMO Discord offline summit registration sink.
 * Deploy this file as a standalone Apps Script bound to no spreadsheet.
 */
var SUMMIT_SPREADSHEET_ID = '1ebE_1cZa2nqcdPwrFq_60wmElO1GDNtoG8zFPciqHFo';
var SUMMIT_SHEET_NAME = '峰會報名';
var SUMMIT_SETUP_PROPERTY = 'FUMO_SUMMIT_SETUP_COMPLETE';
var SUMMIT_PREVIOUS_HEADERS = [
  'eventId', 'eventTitle', 'eventDate', 'eventLocation', 'guildId', 'channelId',
  'messageId', 'userId', 'userTag', 'displayName', 'country', 'submittedAt'
];
var SUMMIT_HEADERS = SUMMIT_PREVIOUS_HEADERS.concat(['是否需要引導']);
var SUMMIT_FIELD_KEYS = SUMMIT_PREVIOUS_HEADERS.concat(['needsGuidance']);
var MAX_LENGTHS = {
  eventId: 128, eventTitle: 200, eventDate: 80, eventLocation: 200,
  guildId: 64, channelId: 64, messageId: 64, userId: 64, userTag: 100,
  displayName: 100, country: 100, submittedAt: 80, needsGuidance: 1
};

/** Run once by the project owner before deploying or enabling the Bot. */
function setupSummitRegistration() {
  var properties = PropertiesService.getScriptProperties();
  var secret = properties.getProperty('FUMO_SUMMIT_SECRET');
  if (secret && secret.length < 32) {
    throw new Error('Set Script Property FUMO_SUMMIT_SECRET to a random secret of at least 32 characters first.');
  }

  var spreadsheet = SpreadsheetApp.openById(SUMMIT_SPREADSHEET_ID);
  var sheet = spreadsheet.getSheetByName(SUMMIT_SHEET_NAME);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(SUMMIT_SHEET_NAME);
    sheet.getRange(1, 1, 1, SUMMIT_HEADERS.length).setValues([SUMMIT_HEADERS]);
  } else {
    var actualColumnCount = sheet.getLastColumn();
    var actual = actualColumnCount > 0 ? sheet.getRange(1, 1, 1, actualColumnCount).getDisplayValues()[0] : [];
    if (sameArray_(actual, SUMMIT_PREVIOUS_HEADERS)) {
      // Add only the new field to the dedicated summit sheet; preserve every existing row.
      sheet.getRange(1, actual.length + 1, 1, 1).setValues([[SUMMIT_HEADERS[SUMMIT_HEADERS.length - 1]]]);
    } else if (!sameArray_(actual, SUMMIT_HEADERS)) {
      throw new Error('峰會報名 exists with an unexpected header; no data was changed.');
    }
  }
  // Text format is intentional: IDs, dates, apostrophes, and leading zeros stay literal.
  sheet.getRange(1, 1, Math.max(sheet.getMaxRows(), 1), SUMMIT_HEADERS.length).setNumberFormat('@');
  properties.setProperty(SUMMIT_SETUP_PROPERTY, '1');
  return { sheetName: SUMMIT_SHEET_NAME, headers: SUMMIT_HEADERS.slice() };
}

function doPost(e) {
  try {
    var body = parseBody_(e);
    var suppliedSecret = typeof body.secret === 'string' ? body.secret : '';
    var configuredSecret = PropertiesService.getScriptProperties().getProperty('FUMO_SUMMIT_SECRET') || '';
    if (configuredSecret.length < 32 || !constantTimeEqual_(suppliedSecret, configuredSecret)) {
      return jsonResponse_({ ok: false, error: 'unauthorized' });
    }
    if (body.action !== 'register') {
      return jsonResponse_({ ok: false, error: 'invalid_action' });
    }

    var registration = validateRegistration_(body.registration);
    var properties = PropertiesService.getScriptProperties();
    if (properties.getProperty(SUMMIT_SETUP_PROPERTY) !== '1') {
      return jsonResponse_({ ok: false, error: 'not_initialized' });
    }

    var lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try {
      var spreadsheet = SpreadsheetApp.openById(SUMMIT_SPREADSHEET_ID);
      var sheet = spreadsheet.getSheetByName(SUMMIT_SHEET_NAME);
      if (!sheet) throw new Error('configured sheet missing');
      verifyHeader_(sheet);
      var duplicateKey = registration.eventId + '\u0000' + registration.userId;
      var lastRow = sheet.getLastRow();
      if (lastRow >= 2) {
        var rows = sheet.getRange(2, 1, lastRow - 1, SUMMIT_HEADERS.length).getDisplayValues();
        for (var i = 0; i < rows.length; i++) {
          if (rows[i][0] + '\u0000' + rows[i][7] === duplicateKey) {
            return jsonResponse_({ ok: true, duplicate: true });
          }
        }
      }
      var values = SUMMIT_FIELD_KEYS.map(function (key) { return safeCell_(registration[key]); });
      sheet.getRange(lastRow + 1, 1, 1, values.length).setValues([values]);
      return jsonResponse_({ ok: true, duplicate: false });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    // Never return exception text: it can contain IDs, sheet details, or service internals.
    return jsonResponse_({ ok: false, error: 'invalid_request' });
  }
}

function parseBody_(event) {
  if (!event || !event.postData || typeof event.postData.contents !== 'string') throw new Error('missing body');
  var body = JSON.parse(event.postData.contents);
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw new Error('body must be object');
  return body;
}

function validateRegistration_(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('missing registration');
  var output = {};
  for (var i = 0; i < SUMMIT_FIELD_KEYS.length; i++) {
    var key = SUMMIT_FIELD_KEYS[i];
    if (typeof input[key] !== 'string') throw new Error('field must be string');
    var value = input[key].trim();
    if (!value || value.length > MAX_LENGTHS[key]) throw new Error('field invalid');
    if (key === 'needsGuidance' && value !== '是' && value !== '否') throw new Error('guidance choice invalid');
    output[key] = value;
  }
  return output;
}

function verifyHeader_(sheet) {
  var actual = sheet.getRange(1, 1, 1, SUMMIT_HEADERS.length).getDisplayValues()[0];
  if (!sameArray_(actual, SUMMIT_HEADERS)) throw new Error('header mismatch');
}

function sameArray_(left, right) {
  if (left.length !== right.length) return false;
  for (var i = 0; i < right.length; i++) if (left[i] !== right[i]) return false;
  return true;
}

function safeCell_(value) {
  // Prefix formula-leading characters so Sheets cannot interpret user input as a formula.
  return /^[=+\-@]/.test(value) ? "'" + value : value;
}

function constantTimeEqual_(left, right) {
  if (typeof left !== 'string' || typeof right !== 'string') return false;
  var length = Math.max(left.length, right.length);
  var mismatch = left.length ^ right.length;
  for (var i = 0; i < length; i++) mismatch |= (left.charCodeAt(i) || 0) ^ (right.charCodeAt(i) || 0);
  return mismatch === 0;
}

function jsonResponse_(payload) {
  return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(ContentService.MimeType.JSON);
}
