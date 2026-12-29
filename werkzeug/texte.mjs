// Sammelt alle sichtbaren deutschen Texte aus dem Code. Lücken heißen {0}, {1} usw. Grundlage für src/ui/en.ts und dessen Prüfung.
import { readFileSync, readdirSync } from 'node:fs';
import { parse } from '@babel/parser';
const ordner = ['src', 'src/ui', 'src/ui/seiten', 'src/kern'], AUS = /^(testdaten|sammeln|abgleich|en|typen|ki)\.ts$/;
const ATTR = new Set(['aria-label', 'placeholder', 'title', 'alt', 'titel', 'unter', 'name', 'label', 'text', 'kopf', 'ich', 'andere']);
const putze = (t) => t.replace(/\s+/g, ' ');
/** Wie JSX: Zeilenumbrüche samt Einrückung verschwinden. */
const jsx = (t) => { const z = t.split(/\r?\n/); return z.map((l, i) => { let x = l.replace(/\t/g, ' '); if (i) x = x.replace(/^ +/, ''); if (i < z.length - 1) x = x.replace(/ +$/, ''); return x; }).filter(Boolean).join(' '); };
export function sammleTexte(wurzel = '.') {
  const alle = new Map(), merke = (t, wo) => { const k = putze(t).trim(); if (/[A-Za-zÄÖÜäöüß]{2}/.test(k.replace(/\{\d+\}/g, ''))) (alle.get(k) ?? alle.set(k, new Set()).get(k)).add(wo); };
  for (const o of ordner) for (const f of readdirSync(`${wurzel}/${o}`).filter((x) => /\.tsx?$/.test(x) && !AUS.test(x))) {
    const wo = f, ast = parse(readFileSync(`${wurzel}/${o}/${f}`, 'utf8'), { sourceType: 'module', plugins: ['typescript', 'jsx'] });
    const geh = (n, eltern) => {
      if (!n || typeof n !== 'object') return; if (Array.isArray(n)) return n.forEach((x) => geh(x, eltern));
      if (!n.type || /^(Import|TS|ExportAll)/.test(n.type) && !/^TS(As|Satisfies|NonNull)/.test(n.type)) return;
      if (n.type === 'JSXAttribute') { const a = n.name.name ?? `${n.name.namespace?.name}:${n.name.name?.name}`; if (n.value?.type === 'StringLiteral') { if (ATTR.has(a)) merke(n.value.value, wo); return; } if (['class', 'style', 'k', 'd', 'href', 'key', 'id', 'n', 'art'].includes(a)) return; }
      if (n.type === 'JSXElement' || n.type === 'JSXFragment') { let s = '', i = 0; const los = () => { merke(s, wo); s = ''; i = 0; }; for (const c of n.children) { if (c.type === 'JSXText') s += jsx(c.value); else if (c.type === 'JSXExpressionContainer') { if (c.expression.type === 'JSXEmptyExpression') continue; if (c.expression.type === 'StringLiteral') s += c.expression.value; else if (JSON.stringify(c.expression, (k, v) => ['loc', 'start', 'end'].includes(k) ? undefined : v).includes('"JSX')) los(); else s += `{${i++}}`; } else los(); } los(); }
      if (n.type === 'TemplateLiteral') { merke(n.quasis.map((q, i) => q.value.cooked + (i < n.expressions.length ? `{${i}}` : '')).join(''), wo); }
      if (n.type === 'StringLiteral' && !(eltern?.type === 'ObjectProperty' && eltern.key === n) && eltern?.type !== 'JSXAttribute') merke(n.value, wo);
      for (const k in n) if (!['loc', 'start', 'end', 'extra', 'leadingComments', 'trailingComments', 'innerComments'].includes(k) && typeof n[k] === 'object') geh(n[k], n);
    };
    geh(ast.program, null);
  }
  return alle;
}
/** Sieht nach Text für Menschen aus, nicht nach Kennung, Pfad oder Farbe. */
export const lesbar = (k) => { const r = k.replace(/\{\d+\}/g, ' ').trim(); return !/^[a-zäöü0-9_.:#/?=&%,()\[\]*>+~"'$|^!-]+$/.test(r) && !/^(M[\d ]|https?:|\.\/|#\/|[a-z]+\(|rgb|--)/.test(r) && !/^[A-Z0-9_]+$/.test(r); };
if (process.argv[1]?.endsWith('texte.mjs')) { const a = [...sammleTexte()]; const l = a.filter(([k]) => lesbar(k)); console.log(l.length, 'lesbar', l.reduce((s, [k]) => s + k.length, 0), 'Zeichen;', a.length - l.length, 'andere'); if (process.argv[2] === 'liste') { let w = ''; for (const [k, s] of l) { const f = [...s][0]; if (f !== w) console.log(`## ${w = f}`); console.log(k); } } if (process.argv[2] === 'andere') console.log(a.filter(([k]) => !lesbar(k)).map(([k]) => k).join(' ¦ ')); }
