export const istSchluessel = (s: string) => /^RGAPI-[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(s);
/** Die Oberfläche darf über den Server nur das eine Daten-Repo lesen und Dateien darin schreiben. */
export function erlaubt(methode: string, pfad: string, text: string, repo: string): boolean {
  const p = pfad.split('?')[0]; if (p.includes('..') || /%2e%2e|%2f/i.test(p) || !repo) return false;
  if (methode === 'GET') return p === `/repos/${repo}` || p.startsWith(`/repos/${repo}/git/`) || p.startsWith(`/repos/${repo}/contents/`);
  if (methode === 'PUT') return p.startsWith(`/repos/${repo}/contents/`) && !p.startsWith(`/repos/${repo}/contents/.github`) && !p.startsWith(`/repos/${repo}/contents/werkzeug`);
  if (methode === 'POST' && p === '/graphql') { try { const d = JSON.parse(text), v = d.variables; return `${v.o}/${v.n}` === repo && /^query\(\$o:String!,\$n:String!\)\{repository\(owner:\$o,name:\$n\)\{(b\d+:object\(oid:"[0-9a-f]{40}"\)\{\.\.\.on Blob\{text isTruncated\}\} ?)+\}\}$/.test(d.query); } catch { return false; } }
  return false;
}
