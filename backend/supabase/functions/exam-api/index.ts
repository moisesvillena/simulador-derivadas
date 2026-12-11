// Supabase Edge Function: exam-api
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

function latexATextoPlano(texto: string): string {
  let s = String(texto).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '');
  s = s.replace(/\$\$/g, '').replace(/\$/g, '');
  s = s.replace(/\\left/g, '').replace(/\\right/g, '');
  s = s.replace(/\\cdot/g, ' * ').replace(/\\ln/g, 'ln');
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
    const fracMatch = s.match(/\\d?frac\{/);
    if (fracMatch && fracMatch.index !== undefined) {
      const idx = fracMatch.index;
      const g1 = extractBrace(s, idx + fracMatch[0].length - 1);
      const g2 = g1 ? extractBrace(s, g1.end) : null;
      if (g1 && g2) {
        s = s.slice(0, idx) + '(' + g1.content + ')/(' + g2.content + ')' + s.slice(g2.end);
        changed = true;
      }
    }
    const sqrtN = s.match(/\\sqrt\[(\d+)\]\{/);
    if (sqrtN && sqrtN.index !== undefined) {
      const idx = sqrtN.index;
      const g1 = extractBrace(s, idx + sqrtN[0].length - 1);
      if (g1) {
        s = s.slice(0, idx) + 'raiz' + sqrtN[1] + '(' + g1.content + ')' + s.slice(g1.end);
        changed = true;
      }
    }
    const sqrtMatch = s.match(/\\sqrt\{/);
    if (sqrtMatch && sqrtMatch.index !== undefined) {
      const idx = sqrtMatch.index;
      const g1 = extractBrace(s, idx + sqrtMatch[0].length - 1);
      if (g1) {
        s = s.slice(0, idx) + 'sqrt(' + g1.content + ')' + s.slice(g1.end);
        changed = true;
      }
    }
    const boxMatch = s.match(/\\boxed\{/);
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
  return s.replace(/\{/g, '(').replace(/\}/g, ')').replace(/\s+/g, ' ').trim();
}

async function sendEmailReport(asunto: string, cuerpoPlano: string, replyTo?: string) {
  const resendKey = Deno.env.get('RESEND_API_KEY');
  if (resendKey) {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${resendKey}`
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
      throw new Error(`Resend error (${res.status}): ${errTxt}`);
    }
    return true;
  }

  // Respaldo gratuito vía FormSubmit si no hay RESEND_API_KEY
  const res = await fetch(`https://formsubmit.co/ajax/${DOCENTE_EMAIL}`, {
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
    throw new Error(`FormSubmit error (${res.status})`);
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
            ? `${letters[sel]}) ${latexATextoPlano(ex.opts[sel])}`
            : 'Sin responder',
          respuestaCorrecta: `${letters[ex.ans]}) ${latexATextoPlano(ex.opts[ex.ans])}`,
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
      const tiempoEmpleado = `${Math.floor(elapsedSec / 60)} min ${String(elapsedSec % 60).padStart(2, '0')} s`;
      const fecha = new Date().toLocaleString('es-EC', {
        timeZone: 'America/Guayaquil',
        dateStyle: 'medium',
        timeStyle: 'short'
      });
      const nombreCompleto = `${session.nombre} ${session.apellido}`;

      const detalleTexto = review
        .map(
          (d) =>
            `${d.numero}. [${d.correcta ? 'OK' : 'X'}] (${d.categoria}) ${d.pregunta}\n` +
            `   Respondido: ${d.respuestaEstudiante}\n` +
            `   Correcta:   ${d.respuestaCorrecta}`
        )
        .join('\n');

      const asunto = `Resultado Examen Final de Derivadas - ${nombreCompleto} (${nota}%)`;
      const cuerpoPlano = [
        'RESULTADO DEL EXAMEN FINAL - SIMULADOR DE DERIVADAS',
        '====================================================',
        `Nombre completo:      ${nombreCompleto}`,
        session.paralelo ? `Paralelo / Curso:     ${session.paralelo}` : null,
        session.email ? `Correo estudiante:    ${session.email}` : null,
        `Calificación:         ${nota}% (${correctas} de ${total} correctas)`,
        `Estado:               ${estado}`,
        `Tiempo empleado:      ${tiempoEmpleado}${porTiempoAgotado ? ' (tiempo agotado)' : ''}`,
        `Cambios de pestaña:   ${tabSwitches}`,
        `ID de sesión:         ${session.sesion}`,
        `Fecha y hora:         ${fecha}`,
        '',
        'DETALLE DE RESPUESTAS:',
        '----------------------------------------------------',
        detalleTexto
      ]
        .filter(Boolean)
        .join('\n');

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
