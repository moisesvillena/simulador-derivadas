import fs from 'fs';
import vm from 'vm';
import assert from 'assert';

const code = fs.readFileSync('./backend/google-apps-script/Code.gs', 'utf8');

const cacheStore = new Map();
const sheetRows = [];
const sentEmails = [];
const scriptProps = new Map();

const sandbox = {
  console,
  Math,
  Date,
  JSON,
  Array,
  Object,
  String,
  Number,
  Boolean,
  Set,
  Map,
  RegExp,
  Error,
  Logger: { log: () => {} },
  Utilities: {
    getUuid: () => '12345678-1234-4123-8123-123456789abc',
    formatDate: () => '10/12/2026 18:00'
  },
  ContentService: {
    MimeType: { JSON: 'application/json' },
    createTextOutput: (txt) => ({
      _text: txt,
      setMimeType() { return this; }
    })
  },
  CacheService: {
    getScriptCache: () => ({
      put: (k, v) => cacheStore.set(k, v),
      get: (k) => cacheStore.get(k) || null,
      remove: (k) => cacheStore.delete(k)
    })
  },
  PropertiesService: {
    getScriptProperties: () => ({
      getProperty: (k) => scriptProps.get(k) || null,
      setProperty: (k, v) => scriptProps.set(k, v)
    })
  },
  SpreadsheetApp: {
    create: () => ({
      getId: () => 'mock-sheet-id',
      getSheetByName: () => null,
      getSheets: () => [{
        setName: () => {},
        appendRow: (r) => sheetRows.push(r),
        getRange: () => ({ setFontWeight: () => ({ setBackground: () => ({ setFontColor: () => {} }) }) }),
        setFrozenRows: () => {}
      }]
    }),
    openById: () => ({
      getSheetByName: () => ({
        appendRow: (r) => sheetRows.push(r)
      })
    })
  },
  MailApp: {
    sendEmail: (opts) => sentEmails.push(opts)
  }
};

vm.createContext(sandbox);
vm.runInContext(code, sandbox);

// 1. Test start_exam
const startResp = sandbox.doPost({
  postData: {
    contents: JSON.stringify({
      action: 'start_exam',
      nombre: 'María',
      apellido: 'Villena',
      email: 'estudiante@udr.edu.ec',
      paralelo: 'Nivel 1 A'
    })
  }
});

const startData = JSON.parse(startResp._text);
assert.strictEqual(startData.questions.length, 10, 'Expected 10 questions');
assert.ok(startData.examToken, 'Expected examToken');

// Security verification: ZERO answers or explanations leaked to frontend!
const serializedStart = JSON.stringify(startData);
assert.ok(!serializedStart.includes('"ans"'), 'SECURITY FAIL: ans leaked in start_exam!');
assert.ok(!serializedStart.includes('"exp"'), 'SECURITY FAIL: exp leaked in start_exam!');
assert.ok(!serializedStart.includes('"correct"'), 'SECURITY FAIL: correct flag leaked in start_exam!');

// 2. Test submit_exam (using stored session answers to simulate 8/10)
const storedSession = JSON.parse(cacheStore.get('exam_' + startData.examToken));
const simulatedAnswers = storedSession.items.map((it, idx) => (idx < 8 ? it.ans : (it.ans + 1) % 4));

const submitResp = sandbox.doPost({
  postData: {
    contents: JSON.stringify({
      action: 'submit_exam',
      examToken: startData.examToken,
      answers: simulatedAnswers,
      tabSwitches: 1,
      porTiempoAgotado: false
    })
  }
});

const submitData = JSON.parse(submitResp._text);
assert.strictEqual(submitData.nota, 80, 'Expected 80% score');
assert.strictEqual(submitData.correctas, 8, 'Expected 8 correct');
assert.strictEqual(submitData.aprobado, true, 'Expected aprobado=true');
assert.strictEqual(submitData.emailSent, true, 'Expected emailSent=true');
assert.strictEqual(sentEmails.length, 1, 'Expected 1 email sent');
assert.strictEqual(sentEmails[0].to, 'mvillenam@udr.edu.ec', 'Expected email recipient mvillenam@udr.edu.ec');
assert.strictEqual(sheetRows.length, 2, 'Expected header row + 1 student result row in Sheet');

// 3. Test replay protection (token cannot be submitted twice!)
const replayResp = sandbox.doPost({
  postData: {
    contents: JSON.stringify({
      action: 'submit_exam',
      examToken: startData.examToken,
      answers: simulatedAnswers
    })
  }
});
const replayData = JSON.parse(replayResp._text);
assert.ok(replayData.error, 'SECURITY FAIL: replay submission should be rejected!');

console.log('ALL BACKEND SECURITY, GRADING, SHEET STORAGE & EMAIL TESTS PASSED!');
