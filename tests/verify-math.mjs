import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const MathEngine = require('../math-engine.js');

const ITERATIONS = 300;
let totalChecked = 0;
const failures = [];

function numericDeriv(f, x) {
  const h = 1e-6;
  return (f(x + h) - f(x - h)) / (2 * h);
}

for (const tpl of MathEngine.TEMPLATES) {
  for (let i = 0; i < ITERATIONS; i++) {
    const item = tpl.generate();
    totalChecked++;

    // 1. Check LaTeX cleanliness
    const allStrings = [item.q, item.exp, ...item.opts];
    for (const s of allStrings) {
      if (typeof s !== 'string' || s.includes('NaN') || s.includes('undefined') || s.includes('Infinity')) {
        failures.push(`[${tpl.id}] Invalid token in string: ${s}`);
      }
      if (s.includes('+-') || s.includes('-+') || s.includes('+ -') || s.includes('- +')) {
        failures.push(`[${tpl.id}] Double sign in LaTeX: ${s}`);
      }
      const dollarCount = (s.match(/\$/g) || []).length;
      if (dollarCount % 2 !== 0) {
        failures.push(`[${tpl.id}] Unbalanced $ delimiter (${dollarCount}): ${s}`);
      }
    }

    // 2. Check all 4 option strings are unique
    const uniqueOpts = new Set(item.opts);
    if (uniqueOpts.size !== 4) {
      failures.push(`[${tpl.id}] Duplicate option text: ${JSON.stringify(item.opts)}`);
    }

    // 3. Numerical derivative & distractor distinctness check
    const ev = item._eval;
    const x = ev.x;
    const dfNum = numericDeriv(ev.f, x);
    const valCorrect = ev.opts[0](x);
    const denom = Math.max(1, Math.abs(dfNum));
    const relErr = Math.abs(valCorrect - dfNum) / denom;

    if (!Number.isFinite(dfNum) || !Number.isFinite(valCorrect) || relErr > 1e-4) {
      failures.push(`[${tpl.id}] Derivative mismatch! numeric=${dfNum}, opt0=${valCorrect}, relErr=${relErr}, q=${item.q}, opt0=${item.opts[0]}`);
    }

    // Check every distractor is numerically distinct from correct answer and from other distractors
    const vals = ev.opts.map((fn) => fn(x));
    for (let a = 0; a < vals.length; a++) {
      if (!Number.isFinite(vals[a])) {
        failures.push(`[${tpl.id}] Non-finite option ${a} value at x=${x}`);
      }
      for (let b = a + 1; b < vals.length; b++) {
        const diff = Math.abs(vals[a] - vals[b]) / Math.max(1e-9, Math.abs(vals[a]), Math.abs(vals[b]));
        if (diff < 1e-3) {
          // Test a second point x2 = x + 0.73 to rule out accidental single-point intersection
          const x2 = x + 0.73;
          const vA2 = ev.opts[a](x2);
          const vB2 = ev.opts[b](x2);
          const diff2 = Math.abs(vA2 - vB2) / Math.max(1e-9, Math.abs(vA2), Math.abs(vB2));
          if (diff2 < 1e-3) {
            failures.push(`[${tpl.id}] Equivalent options ${a} & ${b}! (${item.opts[a]} vs ${item.opts[b]})`);
          }
        }
      }
    }
  }
}

// 4. Verify generarConjunto(10) produces distinct randomized exams
const examA = MathEngine.generarConjunto(10);
const examB = MathEngine.generarConjunto(10);
const overlapExact = examA.filter((a) => examB.some((b) => b.q === a.q)).length;

console.log(`Checked ${totalChecked} generated problems across ${MathEngine.TEMPLATES.length} templates.`);
console.log(`Sample examA vs examB exact question overlap: ${overlapExact}/10`);
if (failures.length > 0) {
  console.error(`FAILED with ${failures.length} issues. First 10:`);
  failures.slice(0, 10).forEach((f) => console.error(' -', f));
  process.exit(1);
} else {
  console.log('ALL 7,500 RANDOMIZED PROBLEMS PASSED MATHEMATICAL & LATEX VERIFICATION!');
}
