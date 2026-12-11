/**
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


  function secureRandom() {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      return arr[0] / (0xFFFFFFFF + 1);
    }
    return Math.random();
  }

  function randInt(min, max) {
    return min + Math.floor(secureRandom() * (max - min + 1));
  }

  function randChoice(arr) {
    return arr[Math.floor(secureRandom() * arr.length)];
  }

  function secureShuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(secureRandom() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function gcd(a, b) {
    a = Math.abs(a);
    b = Math.abs(b);
    while (b !== 0) {
      const t = b;
      b = a % b;
      a = t;
    }
    return a || 1;
  }

  // Formatea coeficiente delante de variable/función: 1 -> "", -1 -> "-", k -> "k"
  function coef(n) {
    if (n === 1) return '';
    if (n === -1) return '-';
    return String(n);
  }

  // Formatea potencia x^p: p=0 -> "", p=1 -> "x", p>1 -> "x^{p}"
  function xPow(p) {
    if (p === 0) return '';
    if (p === 1) return 'x';
    return `x^{${p}}`;
  }

  // Formatea término ax^p como primero o siguiente
  function term(a, p, isFirst) {
    if (a === 0) return '';
    const sign = a < 0 ? (isFirst ? '-' : ' - ') : (isFirst ? '' : ' + ');
    const absA = Math.abs(a);
    if (p === 0) return `${sign}${absA}`;
    const cStr = absA === 1 ? '' : String(absA);
    return `${sign}${cStr}${xPow(p)}`;
  }

  // Formatea bx dentro de ln(bx): b=1 -> "x", b>1 -> "bx"
  function linArg(b) {
    return b === 1 ? 'x' : `${b}x`;
  }

  // Formatea fracción reducida num/den con posible factor simbólico en numerador/denominador
  function fracCoef(num, den, numSym, denSym) {
    const neg = (num < 0) !== (den < 0);
    const g = gcd(num, den);
    const n = Math.abs(num) / g;
    const d = Math.abs(den) / g;
    const nStr = numSym ? (n === 1 ? numSym : `${n}${numSym}`) : String(n);
    const dStr = denSym ? (d === 1 ? denSym : `${d}${denSym}`) : String(d);
    const prefix = neg ? '-' : '';
    if (d === 1 && !denSym) return `${prefix}${nStr}`;
    return `${prefix}\\dfrac{${nStr}}{${dStr}}`;
  }

  // Formatea potencia de logaritmo: p=1 -> \ln(arg), p>1 -> \ln^{p}(arg)
  function lnPow(p, arg) {
    if (p === 1) return `\\ln(${arg})`;
    return `\\ln^{${p}}(${arg})`;
  }

  // ============ 25 PLANTILLAS PARAMÉTRICAS DE DERIVACIÓN ============
  const TEMPLATES = [
    // 1. Potencias negativas: a/x^m + b/x^n
    {
      id: 'pot_neg',
      cat: 'Potencias',
      tag: 'tag-potencias',
      generate() {
        const a = randInt(2, 8);
        const b = randInt(2, 8);
        const m = randInt(2, 4);
        const n = randInt(m + 1, 6);
        const sign = randChoice([1, -1]);
        const opQ = sign === 1 ? '+' : '-';
        const d1 = -a * m;
        const d2 = -sign * b * n;

        const fmtDeriv = (c1, e1, c2, e2) => {
          const s1 = c1 < 0 ? `-\\dfrac{${Math.abs(c1)}}{x^{${e1}}}` : `\\dfrac{${c1}}{x^{${e1}}}`;
          const s2 = c2 < 0 ? ` - \\dfrac{${Math.abs(c2)}}{x^{${e2}}}` : ` + \\dfrac{${c2}}{x^{${e2}}}`;
          return `$f'(x) = ${s1}${s2}$`;
        };

        return {
          q: `Calcula $f'(x)$ si $f(x) = \\dfrac{${a}}{x^{${m}}} ${opQ} \\dfrac{${b}}{x^{${n}}}$`,
          opts: [
            fmtDeriv(d1, m + 1, d2, n + 1),
            fmtDeriv(-d1, m + 1, -d2, n + 1),
            fmtDeriv(d1, m, d2, n),
            fmtDeriv(-a, m + 1, -sign * b, n + 1)
          ],
          exp: `Reescribimos con exponentes negativos: $f(x) = ${a}x^{-${m}} ${opQ} ${b}x^{-${n}}$.<br>` +
               `Aplicando la regla de la potencia: $f'(x) = ${a}(-${m})x^{-${m + 1}} ${opQ} ${b}(-${n})x^{-${n + 1}} = \\boxed{${d1 < 0 ? '-' : ''}\\dfrac{${Math.abs(d1)}}{x^{${m + 1}}} ${d2 < 0 ? '-' : '+'} \\dfrac{${Math.abs(d2)}}{x^{${n + 1}}}}$.`
        };
      }
    },

    // 2. Polinomio cúbico/cuártico: a x^m - b x^n + c x + d
    {
      id: 'pot_poli',
      cat: 'Potencias',
      tag: 'tag-potencias',
      generate() {
        const a = randInt(2, 7);
        const b = randInt(2, 8);
        const c = randInt(2, 9);
        const d = randInt(2, 12);
        const m = randInt(4, 6);
        const n = randInt(2, m - 1);
        const sB = randChoice([-1, 1]);
        const sC = randChoice([-1, 1]);
        const qExpr = `${term(a, m, true)}${term(sB * b, n, false)}${term(sC * c, 1, false)}${term(d, 0, false)}`;
        const ans = `${term(a * m, m - 1, true)}${term(sB * b * n, n - 1, false)}${term(sC * c, 0, false)}`;
        const w1 = `${ans} + ${d}`;
        const w2 = `${term(a * m, m, true)}${term(sB * b * n, n, false)}${term(sC * c, 1, false)}`;
        const w3 = `${term(a, m - 1, true)}${term(sB * b, n - 1, false)}${term(sC * c, 0, false)}`;

        return {
          q: `Calcula $f'(x)$ si $f(x) = ${qExpr}$`,
          opts: [
            `$f'(x) = ${ans}$`,
            `$f'(x) = ${w1}$`,
            `$f'(x) = ${w2}$`,
            `$f'(x) = ${w3}$`
          ],
          exp: `Derivamos término a término usando $\\frac{d}{dx}[x^n] = nx^{n-1}$ y la derivada de la constante (${d}) es $0$:<br>` +
               `$f'(x) = ${a}(${m})${xPow(m - 1)} ${sB < 0 ? '-' : '+'} ${b}(${n})${xPow(n - 1)} ${sC < 0 ? '-' : '+'} ${c} + 0 = \\boxed{${ans}}$.`
        };
      }
    },

    // 3. Cociente lineal simple: (a x) / (x + b)
    {
      id: 'coc_lin_simple',
      cat: 'Cociente',
      tag: 'tag-cociente',
      generate() {
        const a = randInt(2, 9);
        const b = randInt(2, 8);
        const sign = randChoice([1, -1]);
        const op = sign === 1 ? '+' : '-';
        const num = sign * a * b;
        const den = `x ${op} ${b}`;

        return {
          q: `Calcula $f'(x)$ si $f(x) = \\dfrac{${a}x}{${den}}$`,
          opts: [
            `$f'(x) = \\dfrac{${num}}{(${den})^2}$`,
            `$f'(x) = \\dfrac{${-num}}{(${den})^2}$`,
            `$f'(x) = \\dfrac{${a}}{(${den})^2}$`,
            `$f'(x) = \\dfrac{${a}x}{(${den})^2}$`
          ],
          exp: `Regla del cociente con $u = ${a}x$ ($u'=${a}$) y $v = ${den}$ ($v'=1$):<br>` +
               `$f'(x) = \\dfrac{${a}(${den}) - ${a}x(1)}{(${den})^2} = \\dfrac{${a}x ${sign > 0 ? '+' : '-'} ${a * b} - ${a}x}{(${den})^2} = \\boxed{\\dfrac{${num}}{(${den})^2}}$.`
        };
      }
    },

    // 4. Cociente lineal general: (a x + b) / (c x + d)
    {
      id: 'coc_lin_gen',
      cat: 'Cociente',
      tag: 'tag-cociente',
      generate() {
        let a, b, c, d, det;
        do {
          a = randInt(2, 6);
          b = randInt(1, 7) * randChoice([1, -1]);
          c = randInt(2, 5);
          d = randInt(1, 7) * randChoice([1, -1]);
          det = a * d - b * c;
        } while (det === 0 || Math.abs(det) === a || Math.abs(det) === Math.abs(a * d + b * c));

        const uStr = `${a}x ${b >= 0 ? '+' : '-'} ${Math.abs(b)}`;
        const vStr = `${c}x ${d >= 0 ? '+' : '-'} ${Math.abs(d)}`;
        const wrongSum = a * d + b * c;

        return {
          q: `Calcula $f'(x)$ si $f(x) = \\dfrac{${uStr}}{${vStr}}$`,
          opts: [
            `$f'(x) = \\dfrac{${det}}{(${vStr})^2}$`,
            `$f'(x) = \\dfrac{${-det}}{(${vStr})^2}$`,
            `$f'(x) = \\dfrac{${wrongSum}}{(${vStr})^2}$`,
            `$f'(x) = \\dfrac{${det}}{${vStr}}$`
          ],
          exp: `Usamos $\\left(\\dfrac{u}{v}\\right)' = \\dfrac{u'v - uv'}{v^2}$ con $u'=${a}$ y $v'=${c}$:<br>` +
               `$f'(x) = \\dfrac{${a}(${vStr}) - (${uStr})(${c})}{(${vStr})^2} = \\dfrac{${a * c}x ${a * d >= 0 ? '+' : '-'} ${Math.abs(a * d)} - (${a * c}x ${b * c >= 0 ? '+' : '-'} ${Math.abs(b * c)})}{(${vStr})^2} = \\boxed{\\dfrac{${det}}{(${vStr})^2}}$.`
        };
      }
    },

    // 5. Cociente recíproco cuadrático: k / (a x^2 + b)
    {
      id: 'coc_recip_cuad',
      cat: 'Cociente',
      tag: 'tag-cociente',
      generate() {
        const k = randInt(1, 6);
        const a = randInt(1, 4);
        const b = randInt(2, 9);
        const den = `${coef(a)}x^2 + ${b}`;
        const num = -2 * k * a;

        return {
          q: `Calcula $f'(x)$ si $f(x) = \\dfrac{${k}}{${den}}$`,
          opts: [
            `$f'(x) = \\dfrac{${num}x}{(${den})^2}$`,
            `$f'(x) = \\dfrac{${-num}x}{(${den})^2}$`,
            `$f'(x) = \\dfrac{${-k}}{(${den})^2}$`,
            `$f'(x) = \\dfrac{${num}x}{${den}}$`
          ],
          exp: `Reescribimos $f(x) = ${k}(${den})^{-1}$:<br>` +
               `$f'(x) = -${k}(${den})^{-2} \\cdot (${2 * a}x) = \\boxed{\\dfrac{${num}x}{(${den})^2}}$.`
        };
      }
    },

    // 6. Cociente diferencia/suma de cuadrados: (x^2 - a) / (x^2 + a)
    {
      id: 'coc_cuad_sim',
      cat: 'Cociente',
      tag: 'tag-cociente',
      generate() {
        const a = randInt(1, 8);
        const flip = randChoice([false, true]);
        const numQ = flip ? `x^2 + ${a}` : `x^2 - ${a}`;
        const denQ = flip ? `x^2 - ${a}` : `x^2 + ${a}`;
        const k = flip ? -4 * a : 4 * a;

        return {
          q: `Calcula $f'(x)$ si $f(x) = \\dfrac{${numQ}}{${denQ}}$`,
          opts: [
            `$f'(x) = \\dfrac{${k}x}{(${denQ})^2}$`,
            `$f'(x) = \\dfrac{${-k}x}{(${denQ})^2}$`,
            `$f'(x) = \\dfrac{${k / 2}x}{(${denQ})^2}$`,
            `$f'(x) = \\dfrac{${k}x}{${denQ}}$`
          ],
          exp: `Aplicando la regla del cociente con $u' = 2x$ y $v' = 2x$:<br>` +
               `$f'(x) = \\dfrac{2x(${denQ}) - (${numQ})2x}{(${denQ})^2} = \\boxed{\\dfrac{${k}x}{(${denQ})^2}}$.`
        };
      }
    },

    // 7. Producto: x^n * e^{a x}
    {
      id: 'prod_xn_exp',
      cat: 'Producto',
      tag: 'tag-producto',
      generate() {
        const n = randInt(2, 5);
        const a = randInt(1, 4);
        const ax = linArg(a);
        const xnm1 = xPow(n - 1);

        return {
          q: `Calcula $f'(x)$ si $f(x) = ${xPow(n)} \\cdot e^{${ax}}$`,
          opts: [
            `$f'(x) = ${xnm1}e^{${ax}}(${ax} + ${n})$`,
            `$f'(x) = ${xnm1}e^{${ax}}(${ax} - ${n})$`,
            `$f'(x) = ${n}${xnm1} \\cdot e^{${ax}}$`,
            `$f'(x) = ${a}${xPow(n)} \\cdot e^{${ax}}$`
          ],
          exp: `Regla del producto con $u = ${xPow(n)}$ ($u' = ${n}${xnm1}$) y $v = e^{${ax}}$ ($v' = ${coef(a)}e^{${ax}}$):<br>` +
               `$f'(x) = ${n}${xnm1}e^{${ax}} + ${coef(a)}${xPow(n)}e^{${ax}} = \\boxed{${xnm1}e^{${ax}}(${ax} + ${n})}$.`
        };
      }
    },

    // 8. Producto: x^n * ln(a x)
    {
      id: 'prod_xn_ln',
      cat: 'Producto',
      tag: 'tag-producto',
      generate() {
        const n = randInt(2, 5);
        const a = randInt(2, 7);
        const xnm1 = xPow(n - 1);

        return {
          q: `Calcula $f'(x)$ si $f(x) = ${xPow(n)} \\cdot \\ln(${a}x)$`,
          opts: [
            `$f'(x) = ${xnm1}(${n}\\ln(${a}x) + 1)$`,
            `$f'(x) = ${xnm1}(${n}\\ln(${a}x) + ${a})$`,
            `$f'(x) = ${xnm1}(${n}\\ln(${a}x) - 1)$`,
            `$f'(x) = ${n}${xnm1} \\cdot \\dfrac{1}{x}$`
          ],
          exp: `Regla del producto: $u = ${xPow(n)}$ ($u' = ${n}${xnm1}$), $v = \\ln(${a}x)$ ($v' = \\dfrac{${a}}{${a}x} = \\dfrac{1}{x}$):<br>` +
               `$f'(x) = ${n}${xnm1}\\ln(${a}x) + ${xPow(n)} \\cdot \\dfrac{1}{x} = \\boxed{${xnm1}(${n}\\ln(${a}x) + 1)}$.`
        };
      }
    },

    // 9. Logaritmo potencia: a * ln(x^n)
    {
      id: 'log_pot_arg',
      cat: 'Logaritmo',
      tag: 'tag-log',
      generate() {
        const a = randInt(1, 5);
        const n = randInt(2, 7);
        const prod = a * n;
        const aStr = coef(a);

        return {
          q: `Calcula $f'(x)$ si $f(x) = ${aStr}\\ln(x^{${n}})$`,
          opts: [
            `$f'(x) = \\dfrac{${prod}}{x}$`,
            `$f'(x) = \\dfrac{${prod}}{x^{${n}}}$`,
            `$f'(x) = ${prod}${xPow(n - 1)}$`,
            `$f'(x) = \\dfrac{${a}}{x^{${n}}}$`
          ],
          exp: `Por propiedad de logaritmos: $f(x) = ${aStr} \\cdot ${n}\\ln(x) = ${prod}\\ln(x)$.<br>` +
               `Derivando: $f'(x) = ${prod} \\cdot \\dfrac{1}{x} = \\boxed{\\dfrac{${prod}}{x}}$.`
        };
      }
    },

    // 10. Simplificación ln(e^{a x^n})
    {
      id: 'log_exp_simp',
      cat: 'Logaritmo',
      tag: 'tag-log',
      generate() {
        const a = randInt(1, 5);
        const n = randInt(2, 5);
        const prod = a * n;
        const inner = `${coef(a)}${xPow(n)}`;

        return {
          q: `Calcula $f'(x)$ si $f(x) = \\ln\\left(e^{${inner}}\\right)$`,
          opts: [
            `$f'(x) = ${prod}${xPow(n - 1)}$`,
            `$f'(x) = ${prod}${xPow(n - 1)}e^{${inner}}$`,
            `$f'(x) = ${inner}$`,
            `$f'(x) = \\dfrac{${prod}}{${xPow(n)}}$`
          ],
          exp: `Como $\\ln(e^u) = u$, simplificamos primero: $f(x) = ${inner}$.<br>` +
               `Derivando con regla de la potencia: $f'(x) = \\boxed{${prod}${xPow(n - 1)}}$.`
        };
      }
    },

    // 11. Logaritmo de polinomio cuadrático: ln(a x^2 + b)
    {
      id: 'log_cuad',
      cat: 'Logaritmo',
      tag: 'tag-log',
      generate() {
        const a = randInt(2, 7);
        const b = randInt(1, 9);
        const inner = `${a}x^2 + ${b}`;

        return {
          q: `Calcula $f'(x)$ si $f(x) = \\ln(${inner})$`,
          opts: [
            `$f'(x) = \\dfrac{${2 * a}x}{${inner}}$`,
            `$f'(x) = \\dfrac{1}{${inner}}$`,
            `$f'(x) = \\dfrac{${2 * a}x + ${b}}{${inner}}$`,
            `$f'(x) = ${2 * a}x \\cdot \\ln(${inner})$`
          ],
          exp: `Aplicamos $\\dfrac{d}{dx}[\\ln(u)] = \\dfrac{u'}{u}$ con $u = ${inner}$ y $u' = ${2 * a}x$:<br>` +
               `$f'(x) = \\boxed{\\dfrac{${2 * a}x}{${inner}}}$.`
        };
      }
    },

    // 12. Potencia de logaritmo: a * ln^n(b x)
    {
      id: 'log_pot_ext',
      cat: 'Logaritmo',
      tag: 'tag-log',
      generate() {
        const a = randInt(2, 6);
        const n = randInt(3, 5);
        let b;
        do { b = randInt(2, 6); } while (b === n);
        const k = a * n;
        const lp = lnPow(n - 1, `${b}x`);

        return {
          q: `Calcula $f'(x)$ si $f(x) = ${a}\\ln^{${n}}(${b}x)$`,
          opts: [
            `$f'(x) = \\dfrac{${k}${lp}}{x}$`,
            `$f'(x) = \\dfrac{${k}${lp}}{${b}x}$`,
            `$f'(x) = \\dfrac{${a}${lp}}{x}$`,
            `$f'(x) = \\dfrac{${k * b}${lp}}{x}$`
          ],
          exp: `Regla de la cadena: $f'(x) = ${a} \\cdot ${n}${lp} \\cdot \\dfrac{${b}}{${b}x} = \\boxed{\\dfrac{${k}${lp}}{x}}$.`
        };
      }
    },

    // 13. Raíz n-ésima de logaritmo en denominador: a / sqrt[n](ln(b x))
    {
      id: 'log_raiz_den',
      cat: 'Logaritmo',
      tag: 'tag-log',
      generate() {
        const n = randChoice([2, 3, 4]);
        let a;
        do { a = randInt(1, 5); } while (gcd(a, n) !== 1);
        const b = randInt(1, 5);
        const arg = linArg(b);
        const rootTex = n === 2 ? `\\sqrt{\\ln(${arg})}` : `\\sqrt[${n}]{\\ln(${arg})}`;
        const expNum = n + 1;

        return {
          q: `Calcula $f'(x)$ si $f(x) = \\dfrac{${a}}{${rootTex}}$`,
          opts: [
            `$f'(x) = \\dfrac{${-a}}{${n}x(\\ln(${arg}))^{${expNum}/${n}}}$`,
            `$f'(x) = \\dfrac{${a}}{${n}x(\\ln(${arg}))^{${expNum}/${n}}}$`,
            `$f'(x) = \\dfrac{${-a}}{x(\\ln(${arg}))^{${expNum}/${n}}}$`,
            `$f'(x) = \\dfrac{${-a * n}}{x(\\ln(${arg}))^{${expNum}/${n}}}$`
          ],
          exp: `Reescribimos $f(x) = ${a}(\\ln(${arg}))^{-1/${n}}$.<br>` +
               `$f'(x) = ${a}\\left(-\\dfrac{1}{${n}}\\right)(\\ln(${arg}))^{-${expNum}/${n}} \\cdot \\dfrac{1}{x} = \\boxed{\\dfrac{${-a}}{${n}x(\\ln(${arg}))^{${expNum}/${n}}}}$.`
        };
      }
    },

    // 14. Logaritmo anidado: a * ln(ln(b x))
    {
      id: 'log_anidado',
      cat: 'Logaritmo',
      tag: 'tag-log',
      generate() {
        const a = randInt(2, 7);
        const b = randInt(2, 6);

        return {
          q: `Calcula $f'(x)$ si $f(x) = ${a}\\ln(\\ln(${b}x))$`,
          opts: [
            `$f'(x) = \\dfrac{${a}}{x\\ln(${b}x)}$`,
            `$f'(x) = \\dfrac{${a}}{${b}x\\ln(${b}x)}$`,
            `$f'(x) = \\dfrac{${a * b}}{x\\ln(${b}x)}$`,
            `$f'(x) = \\dfrac{${a}}{x\\ln(x)}$`
          ],
          exp: `Cadena dos veces: $f'(x) = ${a} \\cdot \\dfrac{1}{\\ln(${b}x)} \\cdot \\dfrac{${b}}{${b}x} = \\boxed{\\dfrac{${a}}{x\\ln(${b}x)}}$.`
        };
      }
    },

    // 15. Logaritmo anidado cuadrático: ln[ln(a x^2 + b)]
    {
      id: 'log_anidado_cuad',
      cat: 'Logaritmo',
      tag: 'tag-log',
      generate() {
        const a = randInt(1, 5);
        const b = randInt(1, 7);
        const inner = `${coef(a)}x^2 + ${b}`;

        return {
          q: `Calcula $f'(x)$ si $f(x) = \\ln[\\ln(${inner})]$`,
          opts: [
            `$f'(x) = \\dfrac{${2 * a}x}{(${inner})\\ln(${inner})}$`,
            `$f'(x) = \\dfrac{${2 * a}x}{\\ln(${inner})}$`,
            `$f'(x) = \\dfrac{1}{(${inner})\\ln(${inner})}$`,
            `$f'(x) = \\dfrac{${2 * a}x}{${inner}}$`
          ],
          exp: `$f'(x) = \\dfrac{1}{\\ln(${inner})} \\cdot \\dfrac{1}{${inner}} \\cdot ${2 * a}x = \\boxed{\\dfrac{${2 * a}x}{(${inner})\\ln(${inner})}}$.`
        };
      }
    },

    // 16. Logaritmo combinado: (1/n) ln^n(a x) - k ln(a x)
    {
      id: 'log_comb_resta',
      cat: 'Logaritmo',
      tag: 'tag-log',
      generate() {
        const n = randChoice([3, 4]);
        const a = randInt(2, 6);
        const k = randInt(1, 4);
        const kStr = coef(k);
        const lp = lnPow(n - 1, `${a}x`);

        return {
          q: `Calcula $f'(x)$ si $f(x) = \\dfrac{1}{${n}}\\ln^{${n}}(${a}x) - ${kStr}\\ln(${a}x)$`,
          opts: [
            `$f'(x) = \\dfrac{${lp} - ${k}}{x}$`,
            `$f'(x) = \\dfrac{${lp} + ${k}}{x}$`,
            `$f'(x) = \\dfrac{${lp}}{x} - ${k}$`,
            `$f'(x) = \\dfrac{${lp} - ${k}}{${a}x}$`
          ],
          exp: `$f'(x) = \\dfrac{1}{${n}} \\cdot ${n}${lp} \\cdot \\dfrac{1}{x} - \\dfrac{${k}}{x} = \\boxed{\\dfrac{${lp} - ${k}}{x}}$.`
        };
      }
    },

    // 17. Exponencial lineal: c * e^{a x + b}
    {
      id: 'exp_lineal',
      cat: 'Exponencial',
      tag: 'tag-exp',
      generate() {
        const c = randInt(1, 4);
        const a = randInt(2, 6);
        const b = randInt(1, 8);
        const sign = randChoice([1, -1]);
        const op = sign === 1 ? '+' : '-';
        const expStr = `${a}x ${op} ${b}`;
        const k = c * a;

        return {
          q: `Calcula $f'(x)$ si $f(x) = ${coef(c)}e^{${expStr}}$`,
          opts: [
            `$f'(x) = ${k}e^{${expStr}}$`,
            `$f'(x) = ${coef(c)}e^{${expStr}}$`,
            `$f'(x) = ${k}x \\cdot e^{${expStr}}$`,
            `$f'(x) = ${coef(c)}(${expStr})e^{${a}x ${op} ${b - 1}}$`
          ],
          exp: `Usando $\\dfrac{d}{dx}[e^u] = e^u \\cdot u'$ con $u = ${expStr}$ ($u'=${a}$):<br>` +
               `$f'(x) = ${coef(c)}e^{${expStr}} \\cdot ${a} = \\boxed{${k}e^{${expStr}}}$.`
        };
      }
    },

    // 18. Simplificación exponencial-log: a * e^{n ln(x)}
    {
      id: 'exp_ln_simp',
      cat: 'Exponencial',
      tag: 'tag-exp',
      generate() {
        const a = randInt(1, 4);
        const n = randInt(2, 6);
        const k = a * n;
        const aStr = coef(a);

        return {
          q: `Calcula $f'(x)$ si $f(x) = ${aStr}e^{${n}\\ln x}$`,
          opts: [
            `$f'(x) = ${k}${xPow(n - 1)}$`,
            `$f'(x) = ${k}e^{${n}\\ln x}$`,
            `$f'(x) = ${aStr}${xPow(n)}$`,
            `$f'(x) = \\dfrac{${k}}{x}$`
          ],
          exp: `Simplificamos usando $e^{${n}\\ln x} = e^{\\ln(x^{${n}})} = x^{${n}}$, así $f(x) = ${aStr}x^{${n}}$.<br>` +
               `Derivando: $f'(x) = \\boxed{${k}${xPow(n - 1)}}$.`
        };
      }
    },

    // 19. Exponencial compuesta: a * e^{sqrt(ln(b x))}
    {
      id: 'exp_raiz_ln',
      cat: 'Exponencial',
      tag: 'tag-exp',
      generate() {
        const a = randChoice([1, 3, 5]);
        const b = randInt(1, 5);
        const arg = linArg(b);
        const aStr = coef(a);
        const expPart = `e^{\\sqrt{\\ln(${arg})}}`;

        return {
          q: `Calcula $f'(x)$ si $f(x) = ${aStr}${expPart}$`,
          opts: [
            `$f'(x) = \\dfrac{${aStr}${expPart}}{2x\\sqrt{\\ln(${arg})}}$`,
            `$f'(x) = \\dfrac{${aStr}${expPart}}{x\\sqrt{\\ln(${arg})}}$`,
            `$f'(x) = \\dfrac{${aStr}${expPart}}{2x}$`,
            `$f'(x) = \\dfrac{${a}}{2x\\sqrt{\\ln(${arg})}}$`
          ],
          exp: `$f'(x) = ${aStr}${expPart} \\cdot \\dfrac{d}{dx}\\left(\\sqrt{\\ln(${arg})}\\right) = ${aStr}${expPart} \\cdot \\dfrac{1}{2\\sqrt{\\ln(${arg})}} \\cdot \\dfrac{1}{x} = \\boxed{\\dfrac{${aStr}${expPart}}{2x\\sqrt{\\ln(${arg})}}}$.`
        };
      }
    },

    // 20. Cadena: (a x^2 - b x + c)^n
    {
      id: 'cad_trinomio',
      cat: 'Cadena',
      tag: 'tag-cadena',
      generate() {
        const a = randInt(2, 5);
        const b = randInt(2, 6);
        const c = randInt(1, 7);
        const n = randInt(3, 6);
        const inner = `${a}x^2 - ${b}x + ${c}`;
        const dInner = `${2 * a}x - ${b}`;
        const dWrong = `${2 * a}x + ${b}`;

        return {
          q: `Calcula $f'(x)$ si $f(x) = (${inner})^{${n}}$`,
          opts: [
            `$f'(x) = ${n}(${inner})^{${n - 1}}(${dInner})$`,
            `$f'(x) = ${n}(${inner})^{${n - 1}}(${dWrong})$`,
            `$f'(x) = (${inner})^{${n - 1}}(${dInner})$`,
            `$f'(x) = ${n}(${inner})^{${n}}(${dInner})$`
          ],
          exp: `Regla de la cadena: $f'(x) = ${n}(${inner})^{${n - 1}} \\cdot \\dfrac{d}{dx}(${inner}) = \\boxed{${n}(${inner})^{${n - 1}}(${dInner})}$.`
        };
      }
    },

    // 21. Cadena: a * sqrt(ln(b x))
    {
      id: 'cad_raiz_ln',
      cat: 'Cadena',
      tag: 'tag-cadena',
      generate() {
        const a = randChoice([1, 3, 5]);
        const b = randInt(2, 7);
        const aStr = coef(a);
        const rad = `\\sqrt{\\ln(${b}x)}`;

        return {
          q: `Calcula $f'(x)$ si $f(x) = ${aStr}${rad}$`,
          opts: [
            `$f'(x) = \\dfrac{${a}}{2x${rad}}$`,
            `$f'(x) = \\dfrac{${a}}{x${rad}}$`,
            `$f'(x) = \\dfrac{${a}}{2${rad}}$`,
            `$f'(x) = \\dfrac{${a}}{${2 * b}x${rad}}$`
          ],
          exp: `$f(x) = ${aStr}(\\ln(${b}x))^{1/2}$. Derivando:<br>` +
               `$f'(x) = ${aStr} \\cdot \\dfrac{1}{2}(\\ln(${b}x))^{-1/2} \\cdot \\dfrac{${b}}{${b}x} = \\boxed{\\dfrac{${a}}{2x${rad}}}$.`
        };
      }
    },

    // 22. Cadena: (x + a/x)^n
    {
      id: 'cad_x_recip',
      cat: 'Cadena',
      tag: 'tag-cadena',
      generate() {
        const a = randInt(2, 7);
        const n = randInt(3, 5);
        const base = `\\left(x + \\dfrac{${a}}{x}\\right)`;

        return {
          q: `Calcula $f'(x)$ si $f(x) = ${base}^{${n}}$`,
          opts: [
            `$f'(x) = ${n}${base}^{${n - 1}} \\cdot \\left(1 - \\dfrac{${a}}{x^2}\\right)$`,
            `$f'(x) = ${n}${base}^{${n - 1}} \\cdot \\left(1 + \\dfrac{${a}}{x^2}\\right)$`,
            `$f'(x) = ${base}^{${n - 1}} \\cdot \\left(1 - \\dfrac{${a}}{x^2}\\right)$`,
            `$f'(x) = ${n}${base}^{${n - 1}} \\cdot \\left(1 - \\dfrac{${a}}{x}\\right)$`
          ],
          exp: `Derivada interna: $\\dfrac{d}{dx}\\left(x + ${a}x^{-1}\\right) = 1 - \\dfrac{${a}}{x^2}$.<br>` +
               `Por regla de la cadena: $f'(x) = \\boxed{${n}${base}^{${n - 1}} \\cdot \\left(1 - \\dfrac{${a}}{x^2}\\right)}$.`
        };
      }
    },

    // 23. Cociente + Cadena: sqrt((x^2 - a)/(x^2 + a))
    {
      id: 'coc_cad_raiz',
      cat: 'Cociente + Cadena',
      tag: 'tag-cociente',
      generate() {
        const a = randInt(1, 6);

        return {
          q: `Calcula $f'(x)$ si $f(x) = \\sqrt{\\dfrac{x^2 - ${a}}{x^2 + ${a}}}$`,
          opts: [
            `$f'(x) = \\dfrac{${2 * a}x}{(x^2 + ${a})^{3/2}\\sqrt{x^2 - ${a}}}$`,
            `$f'(x) = \\dfrac{${4 * a}x}{(x^2 + ${a})^{3/2}\\sqrt{x^2 - ${a}}}$`,
            `$f'(x) = \\dfrac{${2 * a}x}{(x^2 + ${a})\\sqrt{x^2 - ${a}}}$`,
            `$f'(x) = \\dfrac{${-2 * a}x}{(x^2 + ${a})^{3/2}\\sqrt{x^2 - ${a}}}$`
          ],
          exp: `$f'(x) = \\dfrac{1}{2}\\sqrt{\\dfrac{x^2+${a}}{x^2-${a}}} \\cdot \\dfrac{2x(x^2+${a}) - (x^2-${a})2x}{(x^2+${a})^2} = \\dfrac{1}{2}\\sqrt{\\dfrac{x^2+${a}}{x^2-${a}}} \\cdot \\dfrac{${4 * a}x}{(x^2+${a})^2} = \\boxed{\\dfrac{${2 * a}x}{(x^2+${a})^{3/2}\\sqrt{x^2-${a}}}}$.`
        };
      }
    },

    // 24. Cociente + Log: (ln(x) / ln(a x))^n
    {
      id: 'coc_log_pot',
      cat: 'Cociente + Log',
      tag: 'tag-cociente',
      generate() {
        const a = randInt(2, 6);
        const n = randInt(2, 4);
        const lpNum = n === 2 ? `\\ln(x)` : `(\\ln x)^{${n - 1}}`;

        return {
          q: `Calcula $f'(x)$ si $f(x) = \\left(\\dfrac{\\ln x}{\\ln(${a}x)}\\right)^{${n}}$`,
          opts: [
            `$f'(x) = \\dfrac{${n}${lpNum} \\cdot \\ln(${a})}{x \\cdot \\ln^{${n + 1}}(${a}x)}$`,
            `$f'(x) = \\dfrac{${n}${lpNum}}{x \\cdot \\ln^{${n + 1}}(${a}x)}$`,
            `$f'(x) = \\dfrac{${lpNum} \\cdot \\ln(${a})}{x \\cdot \\ln^{${n + 1}}(${a}x)}$`,
            `$f'(x) = \\dfrac{${n}${lpNum} \\cdot \\ln(${a})}{x \\cdot \\ln^{${n}}(${a}x)}$`
          ],
          exp: `$f'(x) = ${n}\\left(\\dfrac{\\ln x}{\\ln(${a}x)}\\right)^{${n - 1}} \\cdot \\dfrac{\\frac{1}{x}\\ln(${a}x) - \\frac{1}{x}\\ln(x)}{\\ln^2(${a}x)}$.<br>` +
               `Usando $\\ln(${a}x) - \\ln(x) = \\ln(${a})$, queda $\\boxed{\\dfrac{${n}${lpNum} \\cdot \\ln(${a})}{x \\cdot \\ln^{${n + 1}}(${a}x)}}$.`
        };
      }
    },

    // 25. Combinada: a * e^{b x^2} * ln^n(c x)
    {
      id: 'comb_exp_ln',
      cat: 'Combinada',
      tag: 'tag-combinada',
      generate() {
        const a = randInt(2, 5);
        const b = randInt(1, 3);
        const n = randInt(2, 4);
        const c = randInt(2, 5);
        const bx2 = `${coef(b)}x^2`;
        const lnm1 = lnPow(n - 1, `${c}x`);

        return {
          q: `Calcula $f'(x)$ si $f(x) = ${a}e^{${bx2}} \\cdot \\ln^{${n}}(${c}x)$`,
          opts: [
            `$f'(x) = ${a}e^{${bx2}}${lnm1}\\left[${2 * b}x\\ln(${c}x) + \\dfrac{${n}}{x}\\right]$`,
            `$f'(x) = ${a}e^{${bx2}}${lnm1}\\left[${b}x\\ln(${c}x) + \\dfrac{${n}}{x}\\right]$`,
            `$f'(x) = ${a}e^{${bx2}}${lnm1}\\left[${2 * b}x\\ln(${c}x) - \\dfrac{${n}}{x}\\right]$`,
            `$f'(x) = ${2 * a * b}x \\cdot e^{${bx2}}\\ln^{${n}}(${c}x)$`
          ],
          exp: `Producto con $u = ${a}e^{${bx2}}$ ($u'=${2 * a * b}xe^{${bx2}}$) y $v = \\ln^{${n}}(${c}x)$ ($v' = \\dfrac{${n}${lnm1}}{x}$):<br>` +
               `$f'(x) = ${2 * a * b}xe^{${bx2}}\\ln^{${n}}(${c}x) + \\dfrac{${a * n}e^{${bx2}}${lnm1}}{x} = \\boxed{${a}e^{${bx2}}${lnm1}\\left[${2 * b}x\\ln(${c}x) + \\dfrac{${n}}{x}\\right]}$.`
        };
      }
    }
  ];

  /**
   * Genera un conjunto balanceado y 100% aleatorio de `cantidad` ejercicios.
   * Cada ejercicio usa una plantilla diferente con parámetros recién sorteados
   * y opciones mezcladas criptográficamente.
   */
  function generarConjunto(cantidad) {
    const count = Math.min(cantidad || 10, TEMPLATES.length);

    // Garantizar diversidad de categorías: primero 1 por categoría principal, luego resto aleatorio
    const byCat = {};
    TEMPLATES.forEach((tpl) => {
      const baseCat = tpl.cat.split('+')[0].trim();
      if (!byCat[baseCat]) byCat[baseCat] = [];
      byCat[baseCat].push(tpl);
    });

    const chosen = [];
    const usedIds = new Set();
    const cats = secureShuffle(Object.keys(byCat));

    for (let i = 0; i < cats.length && chosen.length < count; i++) {
      const pool = byCat[cats[i]];
      const pick = randChoice(pool);
      chosen.push(pick);
      usedIds.add(pick.id);
    }

    const remaining = secureShuffle(TEMPLATES.filter((t) => !usedIds.has(t.id)));
    while (chosen.length < count && remaining.length > 0) {
      chosen.push(remaining.shift());
    }

    const ordered = secureShuffle(chosen);

    return ordered.map((tpl) => {
      const raw = tpl.generate();
      const tagged = raw.opts.map((text, idx) => ({ text, correct: idx === 0 }));
      const shuffled = secureShuffle(tagged);
      const ans = shuffled.findIndex((o) => o.correct);

      return {
        templateId: tpl.id,
        cat: tpl.cat,
        tag: tpl.tag,
        q: raw.q,
        opts: shuffled.map((o) => o.text),
        ans,
        exp: raw.exp
      };
    });
  }

  function generarSessionId() {
    const num = randInt(0, 999999);
    return '#' + String(num).padStart(6, '0');
  }

  const api = {
    TEMPLATES,
    generarConjunto,
    generarSessionId,
    secureRandom,
    secureShuffle
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  } else if (root) {
    root.MathEngine = api;
  }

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
      '\n   Respondido: ' + d.respuestaEstudiante +
      '\n   Correcta:   ' + d.respuestaCorrecta;
  }).join('\n');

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
  ].filter(Boolean).join('\n');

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
      .normalize('NFD').replace(/[̀-ͯ]/g, '')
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
    .replace(/\\/g, '\\textbackslash{}')
    .replace(/([#$%&_{}])/g, '\\$1')
    .replace(/\^/g, '\\textasciicircum{}')
    .replace(/~/g, '\\textasciitilde{}');
}

function formatMixedToLatex(str) {
  // Conserva intactas las fórmulas entre $...$, escapando texto plano fuera de $...$
  const raw = String(str || '').replace(/<br\s*\/?>/gi, ' __NL__ ');
  const parts = raw.split('$');
  let out = '';
  for (let i = 0; i < parts.length; i++) {
    if (i % 2 === 0) {
      const segs = parts[i].split(' __NL__ ');
      out += segs.map(escapeLatexText).join(' \\newline ');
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
      ? '\\textcolor{okgreen}{\\textbf{$\\checkmark$ Correcta}}'
      : '\\textcolor{errred}{\\textbf{$\\times$ Incorrecta}}';
    const borderCol = r.correcta ? 'okgreen' : 'errred';
    const bgCol = r.correcta ? 'okbg' : 'errbg';

    const stuLatex = (r.sel >= 0 && r.opts && r.opts[r.sel])
      ? ('\\textbf{' + letters[r.sel] + ')} ' + formatMixedToLatex(r.opts[r.sel]))
      : '\\textit{Sin responder}';
    const corrLatex = (r.opts && r.opts[r.ans])
      ? ('\\textbf{' + letters[r.ans] + ')} ' + formatMixedToLatex(r.opts[r.ans]))
      : escapeLatexText(r.respuestaCorrecta);

    return [
      '\\needspace{6\\baselineskip}',
      '\\noindent\\colorbox{' + bgCol + '}{\\parbox{\\dimexpr\\textwidth-2\\fboxsep\\relax}{%',
      '  \\textbf{Pregunta ' + r.numero + '} \\hfill \\textcolor{muted}{\\small ' + escapeLatexText(r.categoria) + '} \\quad ' + badge,
      '}}\\par\\vspace{4pt}',
      '\\noindent\\begin{tabular}{!{\\color{' + borderCol + '}\\vrule width 2.5pt}p{\\dimexpr\\textwidth-14pt\\relax}}',
      '\\textbf{Ejercicio:} ' + formatMixedToLatex(r.q) + ' \\\\[8pt]',
      '\\textbf{Respuesta del estudiante:} ' + stuLatex + ' \\\\[8pt]',
      (!r.correcta ? ('\\textbf{Respuesta correcta:} ' + corrLatex + ' \\\\[8pt]') : ''),
      '{\\small\\color{slate}\\textbf{Procedimiento:} ' + formatMixedToLatex(r.exp) + '}',
      '\\end{tabular}\\par\\vspace{10pt}'
    ].filter(Boolean).join('\n');
  }).join('\n\n');

  const summaryRows = [
    '\\rowcolor{cardbg}\\textbf{Estudiante:} & ' + escapeLatexText(d.nombreCompleto) + ' \\\\',
    d.paralelo ? ('\\textbf{Paralelo / Curso:} & ' + escapeLatexText(d.paralelo) + ' \\\\') : null,
    d.emailEstudiante ? ('\\textbf{Correo estudiante:} & ' + escapeLatexText(d.emailEstudiante) + ' \\\\') : null,
    '\\rowcolor{cardbg}\\textbf{Calificación:} & \\textcolor{' + statusColor + '}{\\large\\textbf{' + d.nota + '\\%}} (' + d.correctas + ' de ' + d.total + ' correctas) --- \\textcolor{' + statusColor + '}{\\textbf{' + escapeLatexText(d.estado) + '}} \\\\',
    '\\textbf{Tiempo empleado:} & ' + escapeLatexText(d.tiempoEmpleado + (d.porTiempoAgotado ? ' (tiempo agotado)' : '')) + ' \\\\',
    '\\rowcolor{cardbg}\\textbf{Cambios de pestaña:} & ' + d.tabSwitches + ' \\\\'
  ].filter(Boolean).join('\n');

  return [
    '\\documentclass[11pt,a4paper]{article}',
    '\\usepackage[utf8]{inputenc}',
    '\\usepackage[T1]{fontenc}',
    '\\usepackage{lmodern}',
    '\\usepackage[margin=1.8cm, top=2.1cm, bottom=2.1cm]{geometry}',
    '\\usepackage{amsmath, amssymb}',
    '\\usepackage[table]{xcolor}',
    '\\usepackage{booktabs, fancyhdr, needspace}',
    '',
    '\\definecolor{navy}{HTML}{0C1F3D}',
    '\\definecolor{slate}{HTML}{334155}',
    '\\definecolor{muted}{HTML}{64748B}',
    '\\definecolor{okgreen}{HTML}{047857}',
    '\\definecolor{okbg}{HTML}{ECFDF5}',
    '\\definecolor{errred}{HTML}{B91C1C}',
    '\\definecolor{errbg}{HTML}{FEF2F2}',
    '\\definecolor{cardbg}{HTML}{F8FAFC}',
    '\\definecolor{linegray}{HTML}{CBD5E1}',
    '',
    '\\pagestyle{fancy}',
    '\\fancyhf{}',
    '\\lhead{\\small\\color{muted}Simulador de Derivadas --- Cálculo Diferencial}',
    '\\rhead{\\small\\color{muted}Sesión ' + escapeLatexText(d.sesion) + '}',
    '\\cfoot{\\small\\color{muted}Página \\thepage}',
    '\\renewcommand{\\headrulewidth}{0.4pt}',
    '\\setlength{\\parindent}{0pt}',
    '',
    '\\begin{document}',
    '',
    '% Encabezado principal',
    '\\noindent\\colorbox{navy}{\\parbox{\\dimexpr\\textwidth-2\\fboxsep\\relax}{%',
    '  \\vspace{6pt}',
    '  {\\color{white}\\Large\\textbf{Informe de Examen Final --- Simulador de Derivadas}}\\\\[3pt]',
    '  {\\color{linegray}\\small Cálculo Diferencial $\\cdot$ Técnicas de Derivación $\\cdot$ Sesión ' + escapeLatexText(d.sesion) + ' $\\cdot$ ' + escapeLatexText(d.fecha) + '}',
    '  \\vspace{6pt}',
    '}}\\par\\vspace{12pt}',
    '',
    '% Resumen del estudiante',
    '\\noindent\\renewcommand{\\arraystretch}{1.35}',
    '\\begin{tabular}{p{4.3cm}p{12.1cm}}',
    '\\toprule',
    summaryRows,
    '\\bottomrule',
    '\\end{tabular}\\par\\vspace{14pt}',
    '',
    '\\vspace{14pt}',
    '{\\large\\bfseries\\color{navy}Detalle de Ejercicios y Procedimientos}',
    '\\vspace{6pt}',
    '\\hrule',
    '\\vspace{10pt}',
    '',
    questionsTex,
    '',
    '\\end{document}'
  ].filter(function (line) { return line !== null; }).join('\n');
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
    const pdfBlob = Utilities.newBlob(pdfHtml, 'text/html', pdfFilename.replace(/\.pdf$/i, '.html'))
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
    if (tex[i] === '\\') {
      const start = i++;
      while (i < tex.length && /[a-zA-Z]/.test(tex[i])) i++;
      return tex.slice(start, i);
    }
    return tex[i++] || '';
  }

  let out = '';
  while (i < tex.length) {
    const ch = tex[i];
    if (ch === '\\') {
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
      out += parts[i].split(/<br\s*\/?>/gi).map(esc).join('<br>');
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
  let s = String(texto).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '');
  s = s.replace(/\$\$/g, '').replace(/\$/g, '');
  s = s.replace(/\\left/g, '').replace(/\\right/g, '');
  s = s.replace(/\\cdot/g, ' * ').replace(/\\ln/g, 'ln');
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
    const fracMatch = s.match(/\\d?frac\{/);
    if (fracMatch) {
      const idx = fracMatch.index;
      const g1 = extractBrace(s, idx + fracMatch[0].length - 1);
      const g2 = g1 ? extractBrace(s, g1.end) : null;
      if (g1 && g2) {
        s = s.slice(0, idx) + '(' + g1.content + ')/(' + g2.content + ')' + s.slice(g2.end);
        changed = true;
      }
    }
    const sqrtN = s.match(/\\sqrt\[(\d+)\]\{/);
    if (sqrtN) {
      const idx = sqrtN.index;
      const g1 = extractBrace(s, idx + sqrtN[0].length - 1);
      if (g1) {
        s = s.slice(0, idx) + 'raiz' + sqrtN[1] + '(' + g1.content + ')' + s.slice(g1.end);
        changed = true;
      }
    }
    const sqrtMatch = s.match(/\\sqrt\{/);
    if (sqrtMatch) {
      const idx = sqrtMatch.index;
      const g1 = extractBrace(s, idx + sqrtMatch[0].length - 1);
      if (g1) {
        s = s.slice(0, idx) + 'sqrt(' + g1.content + ')' + s.slice(g1.end);
        changed = true;
      }
    }
    const boxMatch = s.match(/\\boxed\{/);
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
  return s.replace(/\{/g, '(').replace(/\}/g, ')').replace(/\s+/g, ' ').trim();
}
