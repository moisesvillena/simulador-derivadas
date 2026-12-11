import fs from 'fs';
import path from 'path';

const root = path.resolve(process.cwd());
const engineSource = fs.readFileSync(path.join(root, 'math-engine.js'), 'utf8');

// Extract clean server-side engine body (strips _eval test helpers)
function buildCleanEngineBlock() {
  // Remove _eval: { ... } blocks used only by Node numerical verifier
  const lines = engineSource.split('\n');
  const out = [];
  let skippingEval = false;
  let braceDepth = 0;

  for (const line of lines) {
    if (!skippingEval && line.trim().startsWith('_eval:')) {
      skippingEval = true;
      braceDepth = 0;
      for (const ch of line) {
        if (ch === '{') braceDepth++;
        else if (ch === '}') braceDepth--;
      }
      // Remove trailing comma on previous line
      if (out.length > 0 && out[out.length - 1].trimEnd().endsWith(',')) {
        out[out.length - 1] = out[out.length - 1].replace(/,\s*$/, '');
      }
      if (braceDepth <= 0) skippingEval = false;
      continue;
    }
    if (skippingEval) {
      for (const ch of line) {
        if (ch === '{') braceDepth++;
        else if (ch === '}') braceDepth--;
      }
      if (braceDepth <= 0) skippingEval = false;
      continue;
    }
    out.push(line);
  }
  return out.join('\n');
}

const cleanEngine = buildCleanEngineBlock();

// ============ 1. GOOGLE APPS SCRIPT (Code.gs) ============
const appsScriptCode = `/**
 * ============================================================================
 * BACKEND SEGURO PARA SIMULADOR DE DERIVADAS — GOOGLE APPS SCRIPT (100% GRATIS)
 * ============================================================================
 * Qué hace este servidor:
 * 1. Genera 10 ejercicios completamente aleatorios EN EL SERVIDOR de Google.
 * 2. Nunca envía las respuestas correctas ni las explicaciones al navegador
 *    (si el estudiante presiona F12 no puede ver ninguna respuesta).
 * 3. Al terminar el examen, califica en el servidor, guarda automáticamente
 *    el registro en una Hoja de Cálculo de Google ("Resultados - Simulador de Derivadas")
 *    y envía un correo con el informe completo a mvillena@ecotec.edu.ec.
 *
 * CÓMO DESPLEGAR (2 minutos):
 * 1. Ve a https://script.google.com y crea un "Proyecto nuevo".
 * 2. Borra el código que aparece y pega TODO este archivo.
 * 3. Haz clic en "Implementar" -> "Nueva implementación" -> Tipo: "Aplicación web".
 * 4. En "Ejecutar como": "Yo (tu correo)".
 * 5. En "Quién tiene acceso": "Cualquier persona".
 * 6. Haz clic en "Implementar", autoriza los permisos y copia la URL terminada en /exec.
 * 7. Pega esa URL en config.js -> backendUrl.
 */

const CONFIG = {
  DOCENTE_EMAIL: 'mvillena@ecotec.edu.ec',
  EXAM_QUESTION_COUNT: 10,
  EXAM_DURATION_MINUTES: 25,
  PASSING_SCORE_PERCENT: 60,
  SPREADSHEET_NAME: 'Resultados - Simulador de Derivadas',
  // Opcional: si ya tienes una Hoja de Cálculo, pega su ID aquí; si queda vacío se crea automáticamente.
  SPREADSHEET_ID: ''
};

// ---------------- Motor Paramétrico de Derivadas ----------------
const __engineScope = {};
(function (root) {
${cleanEngine
  .replace(/^[\s\S]*?\(function \(root\) \{[\s\S]*?'use strict';/, '')
  .replace(/\}\)\(typeof window !== 'undefined' \? window : globalThis\);\s*$/, '')}
})(__engineScope);

const ServerMathEngine = __engineScope.MathEngine;

// ---------------- Utilidades de Servidor ----------------
function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function doGet() {
  return jsonResponse({
    status: 'ok',
    service: 'Simulador de Derivadas - Servidor Seguro',
    docenteEmail: CONFIG.DOCENTE_EMAIL
  });
}

function doPost(e) {
  try {
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const body = JSON.parse(raw);
    const action = body.action;

    if (action === 'start_exam') {
      return jsonResponse(handleStartExam(body));
    }
    if (action === 'submit_exam') {
      return jsonResponse(handleSubmitExam(body));
    }
    return jsonResponse({ error: 'Acción no reconocida.' });
  } catch (err) {
    return jsonResponse({ error: err && err.message ? err.message : String(err) });
  }
}

function handleStartExam(body) {
  const nombre = String(body.nombre || '').trim().slice(0, 60);
  const apellido = String(body.apellido || '').trim().slice(0, 60);
  const email = String(body.email || '').trim().slice(0, 100);
  const paralelo = String(body.paralelo || '').trim().slice(0, 40);

  if (nombre.length < 2 || apellido.length < 2) {
    throw new Error('Nombre y apellido son obligatorios.');
  }

  const generated = ServerMathEngine.generarConjunto(CONFIG.EXAM_QUESTION_COUNT);
  const sesion = ServerMathEngine.generarSessionId();
  const examToken = Utilities.getUuid().replace(/-/g, '') + '-' + Date.now();
  const durationSeconds = CONFIG.EXAM_DURATION_MINUTES * 60;
  const startedAt = Date.now();
  const expiresAt = startedAt + durationSeconds * 1000;

  // Guardamos las respuestas y explicaciones SOLO en caché del servidor (máx. 6 horas)
  const sessionRecord = {
    examToken: examToken,
    sesion: sesion,
    nombre: nombre,
    apellido: apellido,
    email: email,
    paralelo: paralelo,
    startedAt: startedAt,
    expiresAt: expiresAt,
    items: generated
  };

  CacheService.getScriptCache().put('exam_' + examToken, JSON.stringify(sessionRecord), 7200);

  // Al navegador enviamos ÚNICAMENTE las preguntas y las opciones mezcladas (CERO respuestas)
  const publicQuestions = generated.map(function (item) {
    return {
      cat: item.cat,
      tag: item.tag,
      q: item.q,
      opts: item.opts
    };
  });

  return {
    examToken: examToken,
    sesion: sesion,
    durationSeconds: durationSeconds,
    expiresAt: expiresAt,
    questions: publicQuestions
  };
}

function handleSubmitExam(body) {
  const examToken = String(body.examToken || '').trim();
  const answers = Array.isArray(body.answers) ? body.answers : [];
  const tabSwitches = Math.max(0, Number(body.tabSwitches) || 0);
  const porTiempoAgotado = Boolean(body.porTiempoAgotado);

  if (!examToken) {
    throw new Error('Token de examen inválido.');
  }

  const cache = CacheService.getScriptCache();
  const rawSession = cache.get('exam_' + examToken);
  if (!rawSession) {
    throw new Error('La sesión del examen expiró o ya fue enviada anteriormente.');
  }

  // Invalidar el token inmediatamente (un solo uso)
  cache.remove('exam_' + examToken);

  const session = JSON.parse(rawSession);
  const letters = ['A', 'B', 'C', 'D'];
  let correctas = 0;

  const review = session.items.map(function (ex, idx) {
    const sel = typeof answers[idx] === 'number' ? answers[idx] : -1;
    const ok = sel === ex.ans;
    if (ok) correctas++;
    return {
      numero: idx + 1,
      categoria: ex.cat,
      q: ex.q,
      opts: ex.opts,
      sel: sel,
      ans: ex.ans,
      exp: ex.exp,
      pregunta: latexATextoPlano(ex.q),
      respuestaEstudiante: (sel >= 0 && sel < ex.opts.length)
        ? (letters[sel] + ') ' + latexATextoPlano(ex.opts[sel]))
        : 'Sin responder',
      respuestaCorrecta: letters[ex.ans] + ') ' + latexATextoPlano(ex.opts[ex.ans]),
      correcta: ok
    };
  });

  const total = session.items.length;
  const nota = Math.round((correctas / total) * 100);
  const aprobado = nota >= CONFIG.PASSING_SCORE_PERCENT;
  const estado = aprobado ? 'APROBADO' : 'REPROBADO';

  const maxSec = CONFIG.EXAM_DURATION_MINUTES * 60;
  const elapsedSec = Math.min(maxSec, Math.max(1, Math.round((Date.now() - session.startedAt) / 1000)));
  const tiempoEmpleado = Math.floor(elapsedSec / 60) + ' min ' + String(elapsedSec % 60).padStart(2, '0') + ' s';
  const fecha = Utilities.formatDate(new Date(), 'America/Guayaquil', 'dd/MM/yyyy HH:mm');
  const nombreCompleto = session.nombre + ' ' + session.apellido;

  const detalleTexto = review.map(function (d) {
    return d.numero + '. [' + (d.correcta ? 'OK' : 'X') + '] (' + d.categoria + ') ' + d.pregunta +
      '\\n   Respondido: ' + d.respuestaEstudiante +
      '\\n   Correcta:   ' + d.respuestaCorrecta;
  }).join('\\n');

  const asunto = 'Resultado Examen Final de Derivadas - ' + nombreCompleto + ' (' + nota + '%)';
  const cuerpoPlano = [
    'RESULTADO DEL EXAMEN FINAL - SIMULADOR DE DERIVADAS',
    '====================================================',
    'Nombre completo:      ' + nombreCompleto,
    session.paralelo ? ('Paralelo / Curso:     ' + session.paralelo) : null,
    session.email ? ('Correo estudiante:    ' + session.email) : null,
    'Calificación:         ' + nota + '% (' + correctas + ' de ' + total + ' correctas)',
    'Estado:               ' + estado,
    'Tiempo empleado:      ' + tiempoEmpleado + (porTiempoAgotado ? ' (tiempo agotado)' : ''),
    'Cambios de pestaña:   ' + tabSwitches,
    'ID de sesión:         ' + session.sesion,
    'Fecha y hora:         ' + fecha,
    '',
    'DETALLE DE RESPUESTAS:',
    '----------------------------------------------------',
    detalleTexto
  ].filter(Boolean).join('\\n');

  // 1. Guardar en Google Sheets (Base de datos / Libro de calificaciones)
  try {
    saveResultToSheet({
      fecha: fecha,
      sesion: session.sesion,
      nombre: session.nombre,
      apellido: session.apellido,
      paralelo: session.paralelo,
      email: session.email,
      nota: nota,
      correctas: correctas + '/' + total,
      estado: estado,
      tiempoEmpleado: tiempoEmpleado,
      tabSwitches: tabSwitches,
      detalleTexto: detalleTexto
    });
  } catch (sheetErr) {
    Logger.log('Error guardando en Sheets: ' + sheetErr);
  }

  // 2. Generar informe PDF en LaTeX (con respaldo automático en PDF visual) y enviar correo
  let emailSent = false;
  let emailError = '';
  let pdfMethod = 'none';
  try {
    const safeName = (session.nombre + '_' + session.apellido)
      .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '') || 'Estudiante';
    const safeSes = String(session.sesion || '').replace(/[^a-zA-Z0-9]/g, '');
    const pdfFilename = 'Informe_Examen_' + safeName + '_' + safeSes + '.pdf';

    const reportModel = {
      nombreCompleto: nombreCompleto,
      paralelo: session.paralelo,
      emailEstudiante: session.email,
      nota: nota,
      correctas: correctas,
      total: total,
      estado: estado,
      aprobado: aprobado,
      tiempoEmpleado: tiempoEmpleado,
      porTiempoAgotado: porTiempoAgotado,
      tabSwitches: tabSwitches,
      sesion: session.sesion,
      fecha: fecha,
      review: review
    };

    const pdfResult = generateExamPdfAttachment(reportModel, pdfFilename);
    pdfMethod = pdfResult.method;

    const htmlBody = buildHtmlEmail(reportModel, Boolean(pdfResult.blob));

    const mailOptions = {
      to: CONFIG.DOCENTE_EMAIL,
      subject: asunto,
      body: cuerpoPlano,
      htmlBody: htmlBody,
      name: 'Simulador de Derivadas'
    };
    if (session.email) {
      mailOptions.replyTo = session.email;
    }
    if (pdfResult.blob) {
      mailOptions.attachments = [pdfResult.blob];
    }

    MailApp.sendEmail(mailOptions);
    emailSent = true;
  } catch (mailErr) {
    emailError = mailErr && mailErr.message ? mailErr.message : String(mailErr);
  }

  return {
    nombre: session.nombre,
    apellido: session.apellido,
    nombreCompleto: nombreCompleto,
    paralelo: session.paralelo,
    emailEstudiante: session.email,
    correctas: correctas,
    total: total,
    nota: nota,
    aprobado: aprobado,
    estado: estado,
    tiempoEmpleado: tiempoEmpleado,
    tabSwitches: tabSwitches,
    sesion: session.sesion,
    fecha: fecha,
    asunto: asunto,
    cuerpoPlano: cuerpoPlano,
    emailSent: emailSent,
    emailError: emailError,
    pdfMethod: pdfMethod,
    review: review
  };
}

function getOrCreateSpreadsheet() {
  const props = PropertiesService.getScriptProperties();
  let ssId = CONFIG.SPREADSHEET_ID || props.getProperty('AUTO_SPREADSHEET_ID');
  let ss = null;

  if (ssId) {
    try {
      ss = SpreadsheetApp.openById(ssId);
    } catch (_) {
      ss = null;
    }
  }
  if (!ss) {
    ss = SpreadsheetApp.create(CONFIG.SPREADSHEET_NAME);
    props.setProperty('AUTO_SPREADSHEET_ID', ss.getId());
  }

  let sheet = ss.getSheetByName('Resultados_Examenes');
  if (!sheet) {
    sheet = ss.getSheets()[0];
    sheet.setName('Resultados_Examenes');
    sheet.appendRow([
      'Fecha y Hora', 'Sesión', 'Nombre', 'Apellido', 'Paralelo',
      'Correo Estudiante', 'Nota (%)', 'Correctas', 'Estado',
      'Tiempo Empleado', 'Cambios de Pestaña', 'Detalle de Respuestas'
    ]);
    sheet.getRange(1, 1, 1, 12).setFontWeight('bold').setBackground('#0c1f3d').setFontColor('#ffffff');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function saveResultToSheet(row) {
  const sheet = getOrCreateSpreadsheet();
  sheet.appendRow([
    row.fecha,
    row.sesion,
    row.nombre,
    row.apellido,
    row.paralelo,
    row.email,
    row.nota,
    row.correctas,
    row.estado,
    row.tiempoEmpleado,
    row.tabSwitches,
    row.detalleTexto
  ]);
}

function esc(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// ---------------- Generador de PDF en LaTeX Real (pdflatex + respaldo PDF HTML) ----------------
function escapeLatexText(str) {
  return String(str || '')
    .replace(/\\\\/g, '\\\\textbackslash{}')
    .replace(/([#$%&_{}])/g, '\\\\$1')
    .replace(/\\^/g, '\\\\textasciicircum{}')
    .replace(/~/g, '\\\\textasciitilde{}');
}

function formatMixedToLatex(str) {
  // Conserva intactas las fórmulas entre $...$, escapando texto plano fuera de $...$
  const raw = String(str || '').replace(/<br\\s*\\/?>/gi, ' __NL__ ');
  const parts = raw.split('$');
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      const segs = parts[i].split(' __NL__ ');
      out += segs.map(escapeLatexText).join(' \\\\newline ');
    } else {
      out += '$' + parts[i] + '$';
    }
  }
  return out;
}

function buildLatexDocument(d) {
  const letters = ['A', 'B', 'C', 'D'];
  const statusColor = d.aprobado ? 'okgreen' : 'errred';

  const questionsTex = d.review.map(function (r) {
    const badge = r.correcta
      ? '\\\\textcolor{okgreen}{\\\\textbf{$\\\\checkmark$ Correcta}}'
      : '\\\\textcolor{errred}{\\\\textbf{$\\\\times$ Incorrecta}}';
    const borderCol = r.correcta ? 'okgreen' : 'errred';
    const bgCol = r.correcta ? 'okbg' : 'errbg';

    const stuLatex = (r.sel >= 0 && r.opts && r.opts[r.sel])
      ? ('\\\\textbf{' + letters[r.sel] + ')} ' + formatMixedToLatex(r.opts[r.sel]))
      : '\\\\textit{Sin responder}';
    const corrLatex = (r.opts && r.opts[r.ans])
      ? ('\\\\textbf{' + letters[r.ans] + ')} ' + formatMixedToLatex(r.opts[r.ans]))
      : escapeLatexText(r.respuestaCorrecta);

    return [
      '\\\\needspace{6\\\\baselineskip}',
      '\\\\noindent\\\\colorbox{' + bgCol + '}{\\\\parbox{\\\\dimexpr\\\\textwidth-2\\\\fboxsep\\\\relax}{%',
      '  \\\\textbf{Pregunta ' + r.numero + '} \\\\hfill \\\\textcolor{muted}{\\\\small ' + escapeLatexText(r.categoria) + '} \\\\quad ' + badge,
      '}}\\\\par\\\\vspace{4pt}',
      '\\\\noindent\\\\begin{tabular}{!{\\\\color{' + borderCol + '}\\\\vrule width 2.5pt}p{\\\\dimexpr\\\\textwidth-14pt\\\\relax}}',
      '\\\\textbf{Ejercicio:} ' + formatMixedToLatex(r.q) + ' \\\\\\\\[8pt]',
      '\\\\textbf{Respuesta del estudiante:} ' + stuLatex + ' \\\\\\\\[8pt]',
      (!r.correcta ? ('\\\\textbf{Respuesta correcta:} ' + corrLatex + ' \\\\\\\\[8pt]') : ''),
      '{\\\\small\\\\color{slate}\\\\textbf{Procedimiento:} ' + formatMixedToLatex(r.exp) + '}',
      '\\\\end{tabular}\\\\par\\\\vspace{10pt}'
    ].filter(Boolean).join('\\n');
  }).join('\\n\\n');

  const summaryRows = [
    '\\\\rowcolor{cardbg}\\\\textbf{Estudiante:} & ' + escapeLatexText(d.nombreCompleto) + ' \\\\\\\\',
    d.paralelo ? ('\\\\textbf{Paralelo / Curso:} & ' + escapeLatexText(d.paralelo) + ' \\\\\\\\') : null,
    d.emailEstudiante ? ('\\\\textbf{Correo estudiante:} & ' + escapeLatexText(d.emailEstudiante) + ' \\\\\\\\') : null,
    '\\\\rowcolor{cardbg}\\\\textbf{Calificación:} & \\\\textcolor{' + statusColor + '}{\\\\large\\\\textbf{' + d.nota + '\\\\%}} (' + d.correctas + ' de ' + d.total + ' correctas) --- \\\\textcolor{' + statusColor + '}{\\\\textbf{' + escapeLatexText(d.estado) + '}} \\\\\\\\',
    '\\\\textbf{Tiempo empleado:} & ' + escapeLatexText(d.tiempoEmpleado + (d.porTiempoAgotado ? ' (tiempo agotado)' : '')) + ' \\\\\\\\',
    '\\\\rowcolor{cardbg}\\\\textbf{Cambios de pestaña:} & ' + d.tabSwitches + ' \\\\\\\\'
  ].filter(Boolean).join('\\n');

  return [
    '\\\\documentclass[11pt,a4paper]{article}',
    '\\\\usepackage[utf8]{inputenc}',
    '\\\\usepackage[T1]{fontenc}',
    '\\\\usepackage{lmodern}',
    '\\\\usepackage[margin=1.8cm, top=2.1cm, bottom=2.1cm]{geometry}',
    '\\\\usepackage{amsmath, amssymb}',
    '\\\\usepackage[table]{xcolor}',
    '\\\\usepackage{booktabs, fancyhdr, needspace}',
    '',
    '\\\\definecolor{navy}{HTML}{0C1F3D}',
    '\\\\definecolor{slate}{HTML}{334155}',
    '\\\\definecolor{muted}{HTML}{64748B}',
    '\\\\definecolor{okgreen}{HTML}{047857}',
    '\\\\definecolor{okbg}{HTML}{ECFDF5}',
    '\\\\definecolor{errred}{HTML}{B91C1C}',
    '\\\\definecolor{errbg}{HTML}{FEF2F2}',
    '\\\\definecolor{cardbg}{HTML}{F8FAFC}',
    '\\\\definecolor{linegray}{HTML}{CBD5E1}',
    '',
    '\\\\pagestyle{fancy}',
    '\\\\fancyhf{}',
    '\\\\lhead{\\\\small\\\\color{muted}Simulador de Derivadas --- Cálculo Diferencial}',
    '\\\\rhead{\\\\small\\\\color{muted}Sesión ' + escapeLatexText(d.sesion) + '}',
    '\\\\cfoot{\\\\small\\\\color{muted}Página \\\\thepage}',
    '\\\\renewcommand{\\\\headrulewidth}{0.4pt}',
    '\\\\setlength{\\\\parindent}{0pt}',
    '',
    '\\\\begin{document}',
    '',
    '% Encabezado principal',
    '\\\\noindent\\\\colorbox{navy}{\\\\parbox{\\\\dimexpr\\\\textwidth-2\\\\fboxsep\\\\relax}{%',
    '  \\\\vspace{6pt}',
    '  {\\\\color{white}\\\\Large\\\\textbf{Informe de Examen Final --- Simulador de Derivadas}}\\\\\\\\[3pt]',
    '  {\\\\color{linegray}\\\\small Cálculo Diferencial $\\\\cdot$ Técnicas de Derivación $\\\\cdot$ Sesión ' + escapeLatexText(d.sesion) + ' $\\\\cdot$ ' + escapeLatexText(d.fecha) + '}',
    '  \\\\vspace{6pt}',
    '}}\\\\par\\\\vspace{12pt}',
    '',
    '% Resumen del estudiante',
    '\\\\noindent\\\\renewcommand{\\\\arraystretch}{1.35}',
    '\\\\begin{tabular}{p{4.3cm}p{12.1cm}}',
    '\\\\toprule',
    summaryRows,
    '\\\\bottomrule',
    '\\\\end{tabular}\\\\par\\\\vspace{14pt}',
    '',
    '\\\\vspace{14pt}',
    '{\\\\large\\\\bfseries\\\\color{navy}Detalle de Ejercicios y Procedimientos}',
    '\\\\vspace{6pt}',
    '\\\\hrule',
    '\\\\vspace{10pt}',
    '',
    questionsTex,
    '',
    '\\\\end{document}'
  ].filter(function (line) { return line !== null; }).join('\\n');
}

function generateExamPdfAttachment(d, pdfFilename) {
  // Nivel 1: Compilar PDF real en LaTeX (pdflatex) vía latex.ytotech.com
  try {
    const texSource = buildLatexDocument(d);
    const resp = UrlFetchApp.fetch('https://latex.ytotech.com/builds/sync', {
      method: 'post',
      contentType: 'application/json',
      payload: JSON.stringify({
        compiler: 'pdflatex',
        resources: [{ main: true, content: texSource }]
      }),
      muteHttpExceptions: true
    });
    const code = resp.getResponseCode();
    if (code >= 200 && code < 300) {
      const bytes = resp.getContent();
      // Verificar cabecera mágica %PDF
      if (bytes && bytes.length > 100 && bytes[0] === 37 && bytes[1] === 80 && bytes[2] === 68 && bytes[3] === 70) {
        return {
          blob: resp.getBlob().setName(pdfFilename).setContentType('application/pdf'),
          method: 'pdflatex'
        };
      }
    }
  } catch (texErr) {
    Logger.log('Aviso pdflatex remoto, usando respaldo PDF HTML: ' + texErr);
  }

  // Nivel 2: Respaldo automático local en Google Apps Script (HTML con matemáticas visuales -> PDF)
  try {
    const pdfHtml = buildVisualPdfHtml(d);
    const pdfBlob = Utilities.newBlob(pdfHtml, 'text/html', pdfFilename.replace(/\\.pdf$/i, '.html'))
      .getAs('application/pdf')
      .setName(pdfFilename);
    return { blob: pdfBlob, method: 'html_pdf_fallback' };
  } catch (pdfErr) {
    Logger.log('Error generando PDF respaldo: ' + pdfErr);
    return { blob: null, method: 'none' };
  }
}

// ---------------- Renderizador Visual de LaTeX a HTML (sin imágenes externas) ----------------
function parseLatexToVisualHtml(tex) {
  let i = 0;
  function readGroup() {
    while (i < tex.length && tex[i] === ' ') i++;
    if (tex[i] === '{') {
      i++;
      let depth = 1;
      const start = i;
      while (i < tex.length && depth > 0) {
        if (tex[i] === '{') depth++;
        else if (tex[i] === '}') depth--;
        i++;
      }
      return tex.slice(start, i - 1);
    }
    if (tex[i] === '\\\\') {
      const start = i++;
      while (i < tex.length && /[a-zA-Z]/.test(tex[i])) i++;
      return tex.slice(start, i);
    }
    return tex[i++] || '';
  }

  let out = '';
  while (i < tex.length) {
    const ch = tex[i];
    if (ch === '\\\\') {
      i++;
      let cmd = '';
      while (i < tex.length && /[a-zA-Z]/.test(tex[i])) cmd += tex[i++];
      if (cmd === 'frac' || cmd === 'dfrac') {
        const num = readGroup();
        const den = readGroup();
        out += '<table cellpadding="0" cellspacing="0" style="display:inline-table;vertical-align:middle;margin:0 3px;border-collapse:collapse;line-height:1.15;">' +
          '<tr><td style="text-align:center;border-bottom:1.2px solid #0f172a;padding:0 4px 2px;font-size:0.9em;">' + parseLatexToVisualHtml(num) + '</td></tr>' +
          '<tr><td style="text-align:center;padding:2px 4px 0;font-size:0.9em;">' + parseLatexToVisualHtml(den) + '</td></tr>' +
          '</table>';
      } else if (cmd === 'sqrt') {
        let idx = '';
        if (tex[i] === '[') {
          i++;
          while (i < tex.length && tex[i] !== ']') idx += tex[i++];
          i++;
        }
        const body = readGroup();
        out += '<span style="white-space:nowrap;">' +
          (idx ? '<sup style="font-size:0.65em;margin-right:-2px;">' + esc(idx) + '</sup>' : '') +
          '&radic;<span style="border-top:1.2px solid #0f172a;padding:1px 3px 0 2px;display:inline-block;">' + parseLatexToVisualHtml(body) + '</span></span>';
      } else if (cmd === 'boxed') {
        const body = readGroup();
        out += '<span style="border:1.3px solid #0f172a;padding:2px 6px;border-radius:4px;display:inline-block;background:#ffffff;">' + parseLatexToVisualHtml(body) + '</span>';
      } else if (cmd === 'cdot') {
        out += ' &middot; ';
      } else if (cmd === 'ln') {
        out += '<span style="font-style:normal;">ln</span>';
      } else if (cmd === 'left' || cmd === 'right') {
        // Siguiente delimitador se imprime tal cual
      } else if (cmd) {
        out += esc(cmd);
      }
    } else if (ch === '^') {
      i++;
      const sup = readGroup();
      out += '<sup style="font-size:0.74em;">' + parseLatexToVisualHtml(sup) + '</sup>';
    } else if (ch === '{' || ch === '}') {
      i++;
    } else if (ch === '-') {
      out += '&minus;';
      i++;
    } else {
      out += esc(ch);
      i++;
    }
  }
  return out;
}

function renderMixedMathHtml(text) {
  const raw = String(text || '');
  const parts = raw.split('$');
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      // Conservar saltos <br> en explicaciones y escapar el resto
      out += parts[i].split(/<br\\s*\\/?>/gi).map(esc).join('<br>');
    } else {
      out += '<span style="font-family:Cambria Math,Georgia,Times New Roman,serif;font-size:1.05em;color:#0f172a;">' +
        parseLatexToVisualHtml(parts[i]) + '</span>';
    }
  }
  return out;
}

function buildQuestionCardsHtml(d) {
  const letters = ['A', 'B', 'C', 'D'];
  return d.review.map(function (r) {
    const borderCol = r.correcta ? '#059669' : '#dc2626';
    const headBg = r.correcta ? '#ecfdf5' : '#fef2f2';
    const badgeText = r.correcta ? '&#10003; Correcta' : '&#10005; Incorrecta';

    const stuHtml = (r.sel >= 0 && r.opts && r.opts[r.sel])
      ? ('<strong>' + letters[r.sel] + ')</strong> ' + renderMixedMathHtml(r.opts[r.sel]))
      : '<em style="color:#64748b;">Sin responder</em>';
    const corrHtml = (r.opts && r.opts[r.ans])
      ? ('<strong>' + letters[r.ans] + ')</strong> ' + renderMixedMathHtml(r.opts[r.ans]))
      : esc(r.respuestaCorrecta);

    return '<div style="border:1px solid #e2e8f0;border-left:4px solid ' + borderCol + ';border-radius:8px;margin-bottom:14px;overflow:hidden;page-break-inside:avoid;">' +
      '<div style="background:' + headBg + ';padding:8px 14px;border-bottom:1px solid #e2e8f0;font-size:13px;">' +
      '<strong style="color:#0f172a;">Pregunta ' + r.numero + '</strong>' +
      '<span style="color:#64748b;margin-left:8px;">&middot; ' + esc(r.categoria) + '</span>' +
      '<span style="float:right;font-weight:700;color:' + borderCol + ';">' + badgeText + '</span>' +
      '</div>' +
      '<div style="padding:12px 14px;background:#ffffff;font-size:13.5px;line-height:1.7;">' +
      '<div style="margin-bottom:8px;"><strong style="color:#334155;">Ejercicio:</strong> ' + renderMixedMathHtml(r.q) + '</div>' +
      '<div style="margin-bottom:6px;"><strong style="color:#334155;">Respondido:</strong> ' + stuHtml + '</div>' +
      (!r.correcta ? ('<div style="margin-bottom:6px;"><strong style="color:#047857;">Respuesta correcta:</strong> ' + corrHtml + '</div>') : '') +
      '<div style="margin-top:8px;padding-top:8px;border-top:1px dashed #cbd5e1;font-size:12.5px;color:#475569;">' +
      '<strong>Procedimiento:</strong> ' + renderMixedMathHtml(r.exp) +
      '</div>' +
      '</div></div>';
  }).join('');
}

function buildVisualPdfHtml(d) {
  const badgeColor = d.aprobado ? '#047857' : '#b91c1c';
  return '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><style>' +
    'body{font-family:Helvetica,Arial,sans-serif;color:#0f172a;margin:0;padding:18px 22px;font-size:13px;}' +
    '</style></head><body>' +
    '<div style="background:#0c1f3d;color:#ffffff;padding:18px 22px;border-radius:8px;margin-bottom:16px;">' +
    '<div style="font-size:19px;font-weight:700;">Informe de Examen Final &middot; Simulador de Derivadas</div>' +
    '<div style="font-size:12px;opacity:0.85;margin-top:4px;">C&aacute;lculo Diferencial &middot; Sesi&oacute;n ' + esc(d.sesion) + ' &middot; ' + esc(d.fecha) + '</div>' +
    '</div>' +
    '<table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:13px;border:1px solid #e2e8f0;">' +
    '<tr style="background:#f8fafc;"><td style="padding:8px 12px;color:#475569;width:180px;"><strong>Estudiante:</strong></td><td style="padding:8px 12px;">' + esc(d.nombreCompleto) + '</td></tr>' +
    (d.paralelo ? '<tr><td style="padding:8px 12px;color:#475569;"><strong>Paralelo / Curso:</strong></td><td style="padding:8px 12px;">' + esc(d.paralelo) + '</td></tr>' : '') +
    (d.emailEstudiante ? '<tr style="background:#f8fafc;"><td style="padding:8px 12px;color:#475569;"><strong>Correo estudiante:</strong></td><td style="padding:8px 12px;">' + esc(d.emailEstudiante) + '</td></tr>' : '') +
    '<tr><td style="padding:8px 12px;color:#475569;"><strong>Calificaci&oacute;n:</strong></td><td style="padding:8px 12px;"><strong style="font-size:16px;color:' + badgeColor + ';">' + d.nota + '%</strong> (' + d.correctas + ' de ' + d.total + ' correctas) &mdash; <strong style="color:' + badgeColor + ';">' + esc(d.estado) + '</strong></td></tr>' +
    '<tr style="background:#f8fafc;"><td style="padding:8px 12px;color:#475569;"><strong>Tiempo empleado:</strong></td><td style="padding:8px 12px;">' + esc(d.tiempoEmpleado) + (d.porTiempoAgotado ? ' (tiempo agotado)' : '') + '</td></tr>' +
    '<tr><td style="padding:8px 12px;color:#475569;"><strong>Cambios de pesta&ntilde;a:</strong></td><td style="padding:8px 12px;">' + d.tabSwitches + '</td></tr>' +
    '</table>' +
    '<h3 style="margin:0 0 12px;font-size:15px;color:#0c1f3d;">Detalle de ejercicios y procedimientos</h3>' +
    buildQuestionCardsHtml(d) +
    '</body></html>';
}

function buildHtmlEmail(d, hasPdfAttachment) {
  const badgeColor = d.aprobado ? '#047857' : '#b91c1c';
  const badgeBg = d.aprobado ? '#ecfdf5' : '#fef2f2';

  return '<div style="font-family:Segoe UI,Helvetica,Arial,sans-serif;max-width:720px;margin:0 auto;color:#0f172a;background:#f8fafc;padding:16px;">' +
    '<div style="background:#0c1f3d;color:#ffffff;padding:22px 26px;border-radius:12px 12px 0 0;">' +
    '<h2 style="margin:0;font-size:20px;font-weight:700;">Informe de Examen Final &middot; Simulador de Derivadas</h2>' +
    '<p style="margin:5px 0 0;opacity:0.85;font-size:13px;">C&aacute;lculo Diferencial &middot; Sesi&oacute;n ' + esc(d.sesion) + ' &middot; ' + esc(d.fecha) + '</p>' +
    '</div>' +
    '<div style="border:1px solid #e2e8f0;border-top:none;padding:22px 26px;border-radius:0 0 12px 12px;background:#ffffff;">' +
    '<div style="background:' + badgeBg + ';border:1px solid ' + badgeColor + ';border-radius:10px;padding:14px 18px;margin-bottom:18px;">' +
    '<div style="font-size:13px;color:#475569;margin-bottom:2px;">Resultado obtenido por <strong>' + esc(d.nombreCompleto) + '</strong></div>' +
    '<div style="font-size:24px;font-weight:800;color:' + badgeColor + ';">' + d.nota + '% <span style="font-size:15px;font-weight:600;">(' + d.correctas + ' de ' + d.total + ' correctas &mdash; ' + esc(d.estado) + ')</span></div>' +
    '</div>' +
    '<table style="width:100%;border-collapse:collapse;margin-bottom:18px;font-size:13.5px;">' +
    '<tr><td style="padding:6px 0;color:#475569;width:170px;"><strong>Estudiante:</strong></td><td>' + esc(d.nombreCompleto) + '</td></tr>' +
    (d.paralelo ? '<tr><td style="padding:6px 0;color:#475569;"><strong>Paralelo / Curso:</strong></td><td>' + esc(d.paralelo) + '</td></tr>' : '') +
    (d.emailEstudiante ? '<tr><td style="padding:6px 0;color:#475569;"><strong>Correo estudiante:</strong></td><td>' + esc(d.emailEstudiante) + '</td></tr>' : '') +
    '<tr><td style="padding:6px 0;color:#475569;"><strong>Tiempo empleado:</strong></td><td>' + esc(d.tiempoEmpleado) + (d.porTiempoAgotado ? ' (tiempo agotado)' : '') + '</td></tr>' +
    '<tr><td style="padding:6px 0;color:#475569;"><strong>Cambios de pesta&ntilde;a:</strong></td><td>' + d.tabSwitches + '</td></tr>' +
    '</table>' +
    (hasPdfAttachment
      ? '<div style="background:#eff6ff;border:1px solid #bfdbfe;color:#1e3a8a;border-radius:8px;padding:10px 14px;font-size:13px;margin-bottom:20px;">' +
        '<strong>&#128206; PDF en LaTeX adjunto:</strong> Abre el archivo PDF adjunto en este correo para ver o imprimir el informe oficial con tipograf&iacute;a matem&aacute;tica profesional.' +
        '</div>'
      : '') +
    '<h3 style="margin:0 0 12px;font-size:15px;color:#0c1f3d;border-bottom:2px solid #e2e8f0;padding-bottom:6px;">Detalle de preguntas y procedimientos</h3>' +
    buildQuestionCardsHtml(d) +
    '</div></div>';
}

function latexATextoPlano(texto) {
  let s = String(texto).replace(/<br\\s*\\/?>/gi, ' ').replace(/<[^>]+>/g, '');
  s = s.replace(/\\$\\$/g, '').replace(/\\$/g, '');
  s = s.replace(/\\\\left/g, '').replace(/\\\\right/g, '');
  s = s.replace(/\\\\cdot/g, ' * ').replace(/\\\\ln/g, 'ln');
  function extractBrace(str, idx) {
    if (str[idx] !== '{') return null;
    let depth = 0, start = idx + 1;
    for (let i = idx; i < str.length; i++) {
      if (str[i] === '{') depth++;
      else if (str[i] === '}') {
        depth--;
        if (depth === 0) return { content: str.slice(start, i), end: i + 1 };
      }
    }
    return null;
  }
  for (let guard = 0; guard < 40; guard++) {
    let changed = false;
    const fracMatch = s.match(/\\\\d?frac\\{/);
    if (fracMatch) {
      const idx = fracMatch.index;
      const g1 = extractBrace(s, idx + fracMatch[0].length - 1);
      const g2 = g1 ? extractBrace(s, g1.end) : null;
      if (g1 && g2) {
        s = s.slice(0, idx) + '(' + g1.content + ')/(' + g2.content + ')' + s.slice(g2.end);
        changed = true;
      }
    }
    const sqrtN = s.match(/\\\\sqrt\\[(\\d+)\\]\\{/);
    if (sqrtN) {
      const idx = sqrtN.index;
      const g1 = extractBrace(s, idx + sqrtN[0].length - 1);
      if (g1) {
        s = s.slice(0, idx) + 'raiz' + sqrtN[1] + '(' + g1.content + ')' + s.slice(g1.end);
        changed = true;
      }
    }
    const sqrtMatch = s.match(/\\\\sqrt\\{/);
    if (sqrtMatch) {
      const idx = sqrtMatch.index;
      const g1 = extractBrace(s, idx + sqrtMatch[0].length - 1);
      if (g1) {
        s = s.slice(0, idx) + 'sqrt(' + g1.content + ')' + s.slice(g1.end);
        changed = true;
      }
    }
    const boxMatch = s.match(/\\\\boxed\\{/);
    if (boxMatch) {
      const idx = boxMatch.index;
      const g1 = extractBrace(s, idx + boxMatch[0].length - 1);
      if (g1) {
        s = s.slice(0, idx) + g1.content + s.slice(g1.end);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return s.replace(/\\{/g, '(').replace(/\\}/g, ')').replace(/\\s+/g, ' ').trim();
}
`;

fs.mkdirSync(path.join(root, 'backend/google-apps-script'), { recursive: true });
fs.writeFileSync(path.join(root, 'backend/google-apps-script/Code.gs'), appsScriptCode, 'utf8');

// ============ 2. SUPABASE EDGE FUNCTION (index.ts) ============
const supabaseEdgeCode = `// Supabase Edge Function: exam-api
// Genera exámenes paramétricos en el servidor (cero respuestas en F12),
// guarda sesiones y calificaciones en PostgreSQL y envía correo a mvillena@ecotec.edu.ec.
// Variables de entorno en Supabase Secrets:
//   - SUPABASE_URL (automática)
//   - SUPABASE_SERVICE_ROLE_KEY (automática)
//   - RESEND_API_KEY (gratis en resend.com; si no se configura, usa FormSubmit como respaldo)
//   - DOCENTE_EMAIL (opcional, por defecto: mvillena@ecotec.edu.ec)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const DOCENTE_EMAIL = Deno.env.get('DOCENTE_EMAIL') || 'mvillena@ecotec.edu.ec';
const EXAM_QUESTION_COUNT = 10;
const EXAM_DURATION_MINUTES = 25;
const PASSING_SCORE_PERCENT = 60;

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS'
};

// ---------------- Motor Paramétrico de Derivadas ----------------
const __engineScope: Record<string, any> = {};
(function (root: any) {
${cleanEngine
  .replace(/^[\s\S]*?\(function \(root\) \{[\s\S]*?'use strict';/, '')
  .replace(/\}\)\(typeof window !== 'undefined' \? window : globalThis\);\s*$/, '')}
})(__engineScope);

const ServerMathEngine = __engineScope.MathEngine;

function latexATextoPlano(texto: string): string {
  let s = String(texto).replace(/<br\\s*\\/?>/gi, ' ').replace(/<[^>]+>/g, '');
  s = s.replace(/\\$\\$/g, '').replace(/\\$/g, '');
  s = s.replace(/\\\\left/g, '').replace(/\\\\right/g, '');
  s = s.replace(/\\\\cdot/g, ' * ').replace(/\\\\ln/g, 'ln');
  function extractBrace(str: string, idx: number) {
    if (str[idx] !== '{') return null;
    let depth = 0;
    const start = idx + 1;
    for (let i = idx; i < str.length; i++) {
      if (str[i] === '{') depth++;
      else if (str[i] === '}') {
        depth--;
        if (depth === 0) return { content: str.slice(start, i), end: i + 1 };
      }
    }
    return null;
  }
  for (let guard = 0; guard < 40; guard++) {
    let changed = false;
    const fracMatch = s.match(/\\\\d?frac\\{/);
    if (fracMatch && fracMatch.index !== undefined) {
      const idx = fracMatch.index;
      const g1 = extractBrace(s, idx + fracMatch[0].length - 1);
      const g2 = g1 ? extractBrace(s, g1.end) : null;
      if (g1 && g2) {
        s = s.slice(0, idx) + '(' + g1.content + ')/(' + g2.content + ')' + s.slice(g2.end);
        changed = true;
      }
    }
    const sqrtN = s.match(/\\\\sqrt\\[(\\d+)\\]\\{/);
    if (sqrtN && sqrtN.index !== undefined) {
      const idx = sqrtN.index;
      const g1 = extractBrace(s, idx + sqrtN[0].length - 1);
      if (g1) {
        s = s.slice(0, idx) + 'raiz' + sqrtN[1] + '(' + g1.content + ')' + s.slice(g1.end);
        changed = true;
      }
    }
    const sqrtMatch = s.match(/\\\\sqrt\\{/);
    if (sqrtMatch && sqrtMatch.index !== undefined) {
      const idx = sqrtMatch.index;
      const g1 = extractBrace(s, idx + sqrtMatch[0].length - 1);
      if (g1) {
        s = s.slice(0, idx) + 'sqrt(' + g1.content + ')' + s.slice(g1.end);
        changed = true;
      }
    }
    const boxMatch = s.match(/\\\\boxed\\{/);
    if (boxMatch && boxMatch.index !== undefined) {
      const idx = boxMatch.index;
      const g1 = extractBrace(s, idx + boxMatch[0].length - 1);
      if (g1) {
        s = s.slice(0, idx) + g1.content + s.slice(g1.end);
        changed = true;
      }
    }
    if (!changed) break;
  }
  return s.replace(/\\{/g, '(').replace(/\\}/g, ')').replace(/\\s+/g, ' ').trim();
}

async function sendEmailReport(asunto: string, cuerpoPlano: string, replyTo?: string) {
  const resendKey = Deno.env.get('RESEND_API_KEY');
  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: \`Bearer \${resendKey}\`
      },
      body: JSON.stringify({
        from: Deno.env.get('RESEND_FROM') || 'Simulador de Derivadas <onboarding@resend.dev>',
        to: [DOCENTE_EMAIL],
        reply_to: replyTo || undefined,
        subject: asunto,
        text: cuerpoPlano
      })
    });
    if (!res.ok) {
      const errTxt = await res.text();
      throw new Error(\`Resend error (\${res.status}): \${errTxt}\`);
    }
    return true;
  }

  // Respaldo gratuito vía FormSubmit si no hay RESEND_API_KEY
  const res = await fetch(\`https://formsubmit.co/ajax/\${DOCENTE_EMAIL}\`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({
      _subject: asunto,
      _captcha: 'false',
      _replyto: replyTo || undefined,
      Mensaje: cuerpoPlano
    })
  });
  if (!res.ok) {
    throw new Error(\`FormSubmit error (\${res.status})\`);
  }
  return true;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
    );

    const body = await req.json();

    if (body.action === 'start_exam') {
      const nombre = String(body.nombre || '').trim().slice(0, 60);
      const apellido = String(body.apellido || '').trim().slice(0, 60);
      const email = String(body.email || '').trim().slice(0, 100);
      const paralelo = String(body.paralelo || '').trim().slice(0, 40);

      if (nombre.length < 2 || apellido.length < 2) {
        return new Response(JSON.stringify({ error: 'Nombre y apellido son obligatorios.' }), {
          status: 400,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      const generated = ServerMathEngine.generarConjunto(EXAM_QUESTION_COUNT);
      const sesion = ServerMathEngine.generarSessionId();
      const examToken = crypto.randomUUID();
      const durationSeconds = EXAM_DURATION_MINUTES * 60;
      const startedAt = new Date();
      const expiresAt = new Date(startedAt.getTime() + durationSeconds * 1000);

      const { error: insertErr } = await supabase.from('exam_sessions').insert({
        token: examToken,
        sesion,
        nombre,
        apellido,
        email,
        paralelo,
        questions_json: generated,
        started_at: startedAt.toISOString(),
        expires_at: expiresAt.toISOString(),
        used: false
      });

      if (insertErr) throw insertErr;

      // Devolvemos ÚNICAMENTE preguntas y opciones mezcladas (SIN ans ni exp)
      const publicQuestions = generated.map((item: any) => ({
        cat: item.cat,
        tag: item.tag,
        q: item.q,
        opts: item.opts
      }));

      return new Response(
        JSON.stringify({
          examToken,
          sesion,
          durationSeconds,
          expiresAt: expiresAt.getTime(),
          questions: publicQuestions
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (body.action === 'submit_exam') {
      const examToken = String(body.examToken || '').trim();
      const answers = Array.isArray(body.answers) ? body.answers : [];
      const tabSwitches = Math.max(0, Number(body.tabSwitches) || 0);
      const porTiempoAgotado = Boolean(body.porTiempoAgotado);

      const { data: session, error: fetchErr } = await supabase
        .from('exam_sessions')
        .select('*')
        .eq('token', examToken)
        .single();

      if (fetchErr || !session) {
        return new Response(JSON.stringify({ error: 'Sesión de examen no encontrada.' }), {
          status: 404,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }
      if (session.used) {
        return new Response(JSON.stringify({ error: 'Este examen ya fue enviado anteriormente.' }), {
          status: 409,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' }
        });
      }

      // Marcar sesión como usada (un solo uso)
      await supabase.from('exam_sessions').update({ used: true }).eq('token', examToken);

      const items: any[] = session.questions_json;
      const letters = ['A', 'B', 'C', 'D'];
      let correctas = 0;

      const review = items.map((ex: any, idx: number) => {
        const sel = typeof answers[idx] === 'number' ? answers[idx] : -1;
        const ok = sel === ex.ans;
        if (ok) correctas++;
        return {
          numero: idx + 1,
          categoria: ex.cat,
          q: ex.q,
          opts: ex.opts,
          sel,
          ans: ex.ans,
          exp: ex.exp,
          pregunta: latexATextoPlano(ex.q),
          respuestaEstudiante: sel >= 0 && sel < ex.opts.length
            ? \`\${letters[sel]}) \${latexATextoPlano(ex.opts[sel])}\`
            : 'Sin responder',
          respuestaCorrecta: \`\${letters[ex.ans]}) \${latexATextoPlano(ex.opts[ex.ans])}\`,
          correcta: ok
        };
      });

      const total = items.length;
      const nota = Math.round((correctas / total) * 100);
      const aprobado = nota >= PASSING_SCORE_PERCENT;
      const estado = aprobado ? 'APROBADO' : 'REPROBADO';

      const maxSec = EXAM_DURATION_MINUTES * 60;
      const elapsedSec = Math.min(
        maxSec,
        Math.max(1, Math.round((Date.now() - new Date(session.started_at).getTime()) / 1000))
      );
      const tiempoEmpleado = \`\${Math.floor(elapsedSec / 60)} min \${String(elapsedSec % 60).padStart(2, '0')} s\`;
      const fecha = new Date().toLocaleString('es-EC', {
        timeZone: 'America/Guayaquil',
        dateStyle: 'medium',
        timeStyle: 'short'
      });
      const nombreCompleto = \`\${session.nombre} \${session.apellido}\`;

      const detalleTexto = review
        .map(
          (d) =>
            \`\${d.numero}. [\${d.correcta ? 'OK' : 'X'}] (\${d.categoria}) \${d.pregunta}\\n\` +
            \`   Respondido: \${d.respuestaEstudiante}\\n\` +
            \`   Correcta:   \${d.respuestaCorrecta}\`
        )
        .join('\\n');

      const asunto = \`Resultado Examen Final de Derivadas - \${nombreCompleto} (\${nota}%)\`;
      const cuerpoPlano = [
        'RESULTADO DEL EXAMEN FINAL - SIMULADOR DE DERIVADAS',
        '====================================================',
        \`Nombre completo:      \${nombreCompleto}\`,
        session.paralelo ? \`Paralelo / Curso:     \${session.paralelo}\` : null,
        session.email ? \`Correo estudiante:    \${session.email}\` : null,
        \`Calificación:         \${nota}% (\${correctas} de \${total} correctas)\`,
        \`Estado:               \${estado}\`,
        \`Tiempo empleado:      \${tiempoEmpleado}\${porTiempoAgotado ? ' (tiempo agotado)' : ''}\`,
        \`Cambios de pestaña:   \${tabSwitches}\`,
        \`ID de sesión:         \${session.sesion}\`,
        \`Fecha y hora:         \${fecha}\`,
        '',
        'DETALLE DE RESPUESTAS:',
        '----------------------------------------------------',
        detalleTexto
      ]
        .filter(Boolean)
        .join('\\n');

      let emailSent = false;
      let emailError = '';
      try {
        await sendEmailReport(asunto, cuerpoPlano, session.email || undefined);
        emailSent = true;
      } catch (err: any) {
        emailError = err?.message || String(err);
      }

      await supabase.from('exam_results').insert({
        sesion: session.sesion,
        nombre: session.nombre,
        apellido: session.apellido,
        nombre_completo: nombreCompleto,
        paralelo: session.paralelo || '',
        email_estudiante: session.email || '',
        nota,
        correctas,
        total,
        estado,
        tiempo_empleado: tiempoEmpleado,
        cambios_pestana: tabSwitches,
        por_tiempo_agotado: porTiempoAgotado,
        detalle_texto: detalleTexto,
        email_enviado: emailSent
      });

      return new Response(
        JSON.stringify({
          nombre: session.nombre,
          apellido: session.apellido,
          nombreCompleto,
          paralelo: session.paralelo,
          emailEstudiante: session.email,
          correctas,
          total,
          nota,
          aprobado,
          estado,
          tiempoEmpleado,
          tabSwitches,
          sesion: session.sesion,
          fecha,
          asunto,
          cuerpoPlano,
          emailSent,
          emailError,
          review
        }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(JSON.stringify({ error: 'Acción no reconocida.' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  } catch (err: any) {
    return new Response(JSON.stringify({ error: err?.message || String(err) }), {
      status: 500,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' }
    });
  }
});
`;

fs.mkdirSync(path.join(root, 'backend/supabase/functions/exam-api'), { recursive: true });
fs.writeFileSync(path.join(root, 'backend/supabase/functions/exam-api/index.ts'), supabaseEdgeCode, 'utf8');

console.log('Generated backend/google-apps-script/Code.gs and backend/supabase/functions/exam-api/index.ts successfully!');
