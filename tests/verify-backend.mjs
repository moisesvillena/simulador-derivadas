import fs from 'fs';
import vm from 'vm';
import assert from 'assert';

const code = fs.readFileSync('./backend/google-apps-script/Code.gs', 'utf8');

const cacheStore = new Map();
const sheetRows = [];
const sentEmails = [];
const scriptProps = new Map();
let lastCompiledTex = '';
let mockUrlFetchShouldSucceed = true;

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
  UrlFetchApp: {
    fetch: (url, opts) => {
      if (url.includes('latex.ytotech.com')) {
        const parsed = JSON.parse(opts.payload);
        lastCompiledTex = parsed.resources[0].content;
        if (mockUrlFetchShouldSucceed) {
          const fakePdfBytes = Array.from(Buffer.from('%PDF-1.4\n' + 'x'.repeat(200)));
          return {
            getResponseCode: () => 200,
            getContent: () => fakePdfBytes,
            getBlob: () => ({
              _name: '',
              _type: '',
              setName(n) { this._name = n; return this; },
              setContentType(t) { this._type = t; return this; }
            })
          };
        }
        return { getResponseCode: () => 503, getContent: () => [] };
      }
      throw new Error('Unexpected URL: ' + url);
    }
  },
  Utilities: {
    getUuid: () => '12345678-1234-4123-8123-123456789abc',
    formatDate: () => '10/12/2026 21:51',
    newBlob: (content, mime, name) => ({
      _content: content,
      _mime: mime,
      _name: name,
      getAs(targetMime) {
        return {
          _content: content,
          _mime: targetMime,
          _name: name,
          setName(n) { this._name = n; return this; }
        };
      }
    })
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
      nombre: 'Moisés',
      apellido: 'Villena',
      email: 'mvillena57@gmail.com',
      paralelo: 'Nivel 1 #A & B'
    })
  }
});

const startData = JSON.parse(startResp._text);
assert.strictEqual(startData.questions.length, 10, 'Expected 10 questions');
assert.ok(startData.examToken, 'Expected examToken');

const serializedStart = JSON.stringify(startData);
assert.ok(!serializedStart.includes('"ans"'), 'SECURITY FAIL: ans leaked in start_exam!');
assert.ok(!serializedStart.includes('"exp"'), 'SECURITY FAIL: exp leaked in start_exam!');
assert.ok(!serializedStart.includes('"correct"'), 'SECURITY FAIL: correct flag leaked in start_exam!');

// 2. Test submit_exam (pdflatex primary path)
const storedSession = JSON.parse(cacheStore.get('exam_' + startData.examToken));
const simulatedAnswers = storedSession.items.map((it, idx) => (idx < 8 ? it.ans : (it.ans + 1) % 4));

const submitResp = sandbox.doPost({
  postData: {
    contents: JSON.stringify({
      action: 'submit_exam',
      examToken: startData.examToken,
      answers: simulatedAnswers,
      tabSwitches: 0,
      porTiempoAgotado: false
    })
  }
});

const submitData = JSON.parse(submitResp._text);
assert.strictEqual(submitData.nota, 80, 'Expected 80% score');
assert.strictEqual(submitData.pdfMethod, 'pdflatex', 'Expected pdflatex PDF method');
assert.strictEqual(sentEmails.length, 1, 'Expected 1 email sent');
assert.strictEqual(sentEmails[0].to, 'mvillena@ecotec.edu.ec', 'Expected email recipient mvillena@ecotec.edu.ec');
assert.strictEqual(sentEmails[0].attachments.length, 1, 'Expected 1 PDF attachment');
assert.ok(sentEmails[0].attachments[0]._name.endsWith('.pdf'), 'Expected .pdf attachment filename');
assert.ok(lastCompiledTex.includes('\\documentclass[11pt,a4paper]{article}'), 'Expected valid LaTeX header');
assert.ok(lastCompiledTex.includes('Nivel 1 \\#A \\& B'), 'Expected escaped special chars in LaTeX');
assert.ok(sentEmails[0].htmlBody.includes('inline-table'), 'Expected visual math fractions in HTML email body');

// 3. Test replay protection
const replayResp = sandbox.doPost({
  postData: {
    contents: JSON.stringify({
      action: 'submit_exam',
      examToken: startData.examToken,
      answers: simulatedAnswers
    })
  }
});
assert.ok(JSON.parse(replayResp._text).error, 'SECURITY FAIL: replay should be rejected!');

// 4. Test HTML-to-PDF fallback path when pdflatex service returns 503
mockUrlFetchShouldSucceed = false;
const start2 = JSON.parse(sandbox.doPost({
  postData: {
    contents: JSON.stringify({ action: 'start_exam', nombre: 'Ana', apellido: 'Pérez' })
  }
})._text);
const submit2 = JSON.parse(sandbox.doPost({
  postData: {
    contents: JSON.stringify({
      action: 'submit_exam',
      examToken: start2.examToken,
      answers: new Array(10).fill(0)
    })
  }
})._text);
assert.strictEqual(submit2.pdfMethod, 'html_pdf_fallback', 'Expected fallback PDF method when remote pdflatex returns 503');
assert.strictEqual(sentEmails[1].attachments.length, 1, 'Expected fallback PDF attachment');

// Write sample .tex and HTML email to scratch for inspection
const scratchDir = '/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/396434b0-a2d8-43d0-a3d2-fc24ef9e7eba/scratch';
fs.mkdirSync(scratchDir, { recursive: true });
fs.writeFileSync(`${scratchDir}/sample_report.tex`, lastCompiledTex, 'utf8');
fs.writeFileSync(`${scratchDir}/sample_email.html`, `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Vista previa del correo</title></head><body style="margin:0;background:#e2e8f0;">${sentEmails[0].htmlBody}</body></html>`, 'utf8');

console.log('ALL BACKEND SECURITY, LATEX PDF, FALLBACK PDF & VISUAL EMAIL TESTS PASSED!');
