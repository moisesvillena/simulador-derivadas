# Guía Rápida de Configuración (Sin Experiencia en Programación)

Este simulador está diseñado para que:
1. **Ningún estudiante pueda ver las respuestas presionando F12** (las preguntas del Examen Final se generan y califican en un servidor privado; el navegador jamás recibe la clave).
2. **Cada Examen Final sea 100% aleatorio** (cambia números, coeficientes, signos y exponentes en cada intento usando 25 plantillas matemáticas verificadas).
3. **Los resultados se guarden automáticamente en una base de datos gratuita** y **se envíen automáticamente al correo `mvillena@ecotec.edu.ec`**.

---

## Opción A (Recomendada — La más simple y 100% gratis): Google Apps Script + Google Sheets

No requiere tarjeta de crédito, no requiere cuentas adicionales (usa tu cuenta de Google/Gmail) y **envía los correos automáticamente sin límites complicados ni activaciones externas**, además de guardar todas las notas en una Hoja de Cálculo de Google.

### Paso 1: Crear el servidor seguro en Google (2 minutos)
1. Ingresa a **[script.google.com](https://script.google.com)** con tu cuenta de Google.
2. Haz clic en **"Proyecto nuevo"** (arriba a la izquierda).
3. Borra las pocas líneas que aparecen en el editor (`function myFunction()...`).
4. Abre el archivo **`backend/google-apps-script/Code.gs`** de este proyecto, selecciona **todo** el contenido, cópialo y pégalo en el editor de Google Apps Script.
5. Haz clic en el ícono de guardar (o `Ctrl + S`) y ponle nombre, por ejemplo: `Servidor Simulador Derivadas`.

### Paso 2: Publicarlo como Aplicación Web
1. Arriba a la derecha, haz clic en **"Implementar"** → **"Nueva implementación"**.
2. En "Seleccionar tipo" (ícono de engranaje), elige **"Aplicación web"**.
3. Configura exactamente así:
   - **Descripción:** `v1`
   - **Ejecutar como:** `Yo (tu correo)`
   - **Quién tiene acceso:** `Cualquier persona`
4. Haz clic en **"Implementar"**.
5. Google te pedirá autorizar los permisos (para crear la Hoja de Cálculo y enviar los correos):
   - Haz clic en **"Autorizar acceso"** → elige tu cuenta → si sale "Google no verificó esta app", haz clic en **"Configuración avanzada"** → **"Ir a Servidor Simulador Derivadas (no seguro)"** → **"Permitir"**.
6. Copia la **URL de la aplicación web** (termina en `/exec`).

### Paso 3: Conectar la URL al simulador
1. Abre el archivo **`config.js`**.
2. Pega la URL dentro de las comillas de `backendUrl`:
   ```js
   backendType: 'apps_script',
   backendUrl: 'https://script.google.com/macros/s/AQUI_TU_URL/exec',
   ```
3. Guarda los cambios (y súbelos a GitHub Pages).

¡Listo! La etiqueta superior cambiará automáticamente a **"Modo seguro en servidor"**. Cada vez que un estudiante termine el Examen Final:
- Llegará un correo formateado a **`mvillena@ecotec.edu.ec`** con nombre, apellido, paralelo, nota, tiempo empleado, cambios de pestaña y detalle de las 10 preguntas.
- Se agregará automáticamente una fila en tu Google Drive dentro de la hoja **"Resultados - Simulador de Derivadas"**.

---

## Opción B (Alternativa con Base de Datos SQL): Supabase Gratis

Si prefieres guardar todo en PostgreSQL con Supabase:

1. Crea una cuenta gratuita en **[supabase.com](https://supabase.com)** y crea un proyecto nuevo.
2. Ve a **SQL Editor** → **New Query**, pega todo el contenido de **`backend/supabase/schema.sql`** y haz clic en **Run**.
   - Esto crea `exam_sessions` (privada, bloqueada con RLS para que nadie con F12 pueda leerla) y `exam_results` (historial de notas).
3. Despliega la función **`backend/supabase/functions/exam-api/index.ts`** con el CLI de Supabase:
   ```bash
   supabase functions deploy exam-api --no-verify-jwt
   ```
4. (Opcional recomendado para correos) Crea una cuenta gratuita en **[resend.com](https://resend.com)** y guarda el secreto en Supabase:
   ```bash
   supabase secrets set RESEND_API_KEY=re_xxxxxxxxx DOCENTE_EMAIL=mvillena@ecotec.edu.ec
   ```
   *(Si no configuras Resend, la función usa FormSubmit automáticamente como respaldo).*
5. En **`config.js`**, configura:
   ```js
   backendType: 'supabase',
   backendUrl: 'https://TU-PROYECTO.supabase.co/functions/v1/exam-api',
   supabaseAnonKey: 'TU_CLAVE_PUBLICA_ANON',
   ```

---

## Publicación Gratuita en GitHub Pages

1. Sube esta carpeta a un repositorio público de GitHub.
2. En el repositorio, ve a **Settings** → **Pages**.
3. En **Source**, selecciona **Deploy from a branch** → rama **`main`** → carpeta **`/ (root)`** → **Save**.
4. En ~1 minuto tendrás tu enlace gratuito `https://tu-usuario.github.io/simulador-derivadas/` listo para compartir con tus estudiantes.
