/**
 * Configuración del Simulador de Derivadas
 * ----------------------------------------
 * Para activar el MODO SEGURO (respuestas 100% ocultas del navegador / F12,
 * guardado automático en base de datos y envío automático al correo del docente):
 *
 * 1. Elige tu backend gratuito en la carpeta /backend:
 *    - Opción A (Más simple - Recomendada): Google Apps Script (Google Sheets + Correo automático)
 *    - Opción B: Supabase (PostgreSQL + Edge Function + Correo automático)
 * 2. Pega la URL desplegada en `backendUrl` abajo.
 *    (Si usas Supabase, pega también tu `supabaseAnonKey`).
 */
window.SIMULADOR_CONFIG = {
  // Correo institucional del docente que recibe los resultados del examen final
  docenteEmail: 'mvillena@ecotec.edu.ec',

  // Título e institución mostrados en el encabezado y reportes
  institucion: 'Cálculo Diferencial · Técnicas de Derivación',

  // Tipo de backend: 'apps_script' | 'supabase'
  backendType: 'apps_script',

  // URL del servidor seguro (Google Apps Script Web App o Supabase Edge Function)
  // Ejemplo Apps Script: 'https://script.google.com/macros/s/AKfycb.../exec'
  // Ejemplo Supabase:    'https://TU-PROYECTO.supabase.co/functions/v1/exam-api'
  backendUrl: 'https://script.google.com/macros/s/AKfycbw3LMrPZzCX6NHLlAcvOkEhllkxO1E8W5xswY6qB8SE9GxifMMrQo3y7-Vus8eaiN_p7w/exec',

  // Solo necesario si backendType === 'supabase' (clave pública anon de Supabase)
  supabaseAnonKey: '',

  // Respaldo de correo FormSubmit (solo se usa si aún no configuraste backendUrl)
  formSubmitEndpoint: 'https://formsubmit.co/ajax/mvillena@ecotec.edu.ec',

  // Parámetros del examen final
  examQuestionCount: 10,
  examDurationMinutes: 25,
  passingScorePercent: 60
};
