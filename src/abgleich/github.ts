// Zugriff auf das private Daten-Repo über die GitHub-API.
export type GhArt = 'offline' | 'token' | 'rechte' | 'nicht-gefunden' | 'konflikt' | 'limit' | 'stoerung';
export class GhFehler extends Error { constructor(public art: GhArt, text = art as string) { super(text); } }
export interface Eintrag { pfad: string; sha: string; groesse: number }
export interface Fernlager {
  baum(etag?: string): Promise<{ etag: string; dateien: Eintrag[] } | null>;
  texte(e: Eintrag[]): Promise<Map<string, string>>;
  datei(pfad: string): Promise<{ sha: string; text: string } | null>;
  schreibe(pfad: string, base64: string, sha: string | null, nachricht: string): Promise<string>;
}
export const zuBase64 = (t: string) => { const b = new TextEncoder().encode(t); let s = ''; for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode(...b.subarray(i, i + 0x8000)); return btoa(s); };
const ausBase64 = (t: string) => new TextDecoder().decode(Uint8Array.from(atob(t.replace(/\s/g, '')), (c) => c.charCodeAt(0)));
const weg = (pfad: string) => pfad.split('/').map(encodeURIComponent).join('/');

let basis = 'https://api.github.com';
/** Im Cockpit am Mac läuft alles über dessen eigenen Server. */
export const setzeBasis = (b: string) => { basis = b; };
export class GitHub implements Fernlager {
  constructor(private token: string, private repo: string, private hole: typeof fetch = (...a) => fetch(...a)) {}
  private async frage(pfad: string, o: RequestInit = {}, accept = 'application/vnd.github+json'): Promise<Response> {
    let a: Response;
    try { a = await this.hole(`${basis}${pfad}`, { ...o, cache: 'no-store', signal: AbortSignal.timeout(25000), headers: { Authorization: `Bearer ${this.token}`, Accept: accept, 'X-GitHub-Api-Version': '2022-11-28', ...o.headers } }); }
    catch { throw new GhFehler('offline'); }
    if (a.ok || a.status === 304) return a;
    if (a.status === 401) throw new GhFehler('token');
    if (a.status === 429 || (a.status === 403 && (a.headers.get('x-ratelimit-remaining') === '0' || a.headers.has('retry-after')))) throw new GhFehler('limit');
    if (a.status === 403) throw new GhFehler('rechte');
    if (a.status === 404) throw new GhFehler('nicht-gefunden');
    if (a.status === 409 || a.status === 422) throw new GhFehler('konflikt');
    throw new GhFehler('stoerung');
  }
  async baum(etag?: string) {
    const a = await this.frage(`/repos/${this.repo}/git/trees/main?recursive=1`, etag ? { headers: { 'If-None-Match': etag } } : {});
    if (a.status === 304) return null;
    const d = await a.json();
    return { etag: a.headers.get('etag') ?? '', dateien: d.tree.filter((x: any) => x.type === 'blob').map((x: any): Eintrag => ({ pfad: x.path, sha: x.sha, groesse: x.size })) };
  }
  /** Viele kleine Dateien in einer Anfrage (GraphQL), große einzeln. */
  async texte(e: Eintrag[]) {
    const aus = new Map<string, string>(), [owner, name] = this.repo.split('/'), klein = e.filter((x) => x.groesse < 2e5), gross = e.filter((x) => x.groesse >= 2e5);
    const pakete: Eintrag[][] = []; for (let i = 0; i < klein.length; i += 40) pakete.push(klein.slice(i, i + 40));
    for (const p of pakete) {
      const query = `query($o:String!,$n:String!){repository(owner:$o,name:$n){${p.map((x, i) => `b${i}:object(oid:"${x.sha}"){...on Blob{text isTruncated}}`).join(' ')}}}`;
      const d = await (await this.frage('/graphql', { method: 'POST', body: JSON.stringify({ query, variables: { o: owner, n: name } }) })).json();
      p.forEach((x, i) => { const b = d.data?.repository?.[`b${i}`]; if (b && !b.isTruncated && b.text != null) aus.set(x.sha, b.text); else gross.push(x); });
    }
    const los = [...gross], einer = async () => { for (let x = los.pop(); x; x = los.pop()) aus.set(x.sha, await (await this.frage(`/repos/${this.repo}/git/blobs/${x.sha}`, {}, 'application/vnd.github.raw+json')).text()); };
    await Promise.all([1, 2, 3, 4].map(einer));
    return aus;
  }
  async datei(pfad: string) {
    try { const d = await (await this.frage(`/repos/${this.repo}/contents/${weg(pfad)}?ref=main`)).json(); return { sha: d.sha as string, text: ausBase64(d.content) }; }
    catch (e) { if (e instanceof GhFehler && e.art === 'nicht-gefunden') return null; throw e; }
  }
  async bild(pfad: string): Promise<Blob | null> { const a = await this.frage(`/repos/${this.repo}/contents/${weg(pfad)}?ref=main`, {}, 'application/vnd.github.raw+json'); return new Blob([await a.arrayBuffer()], { type: 'image/jpeg' }); }
  async schreibe(pfad: string, base64: string, sha: string | null, nachricht: string) {
    const a = await this.frage(`/repos/${this.repo}/contents/${weg(pfad)}`, { method: 'PUT', body: JSON.stringify({ message: nachricht, content: base64, branch: 'main', ...(sha && { sha }) }) });
    return (await a.json()).content.sha as string;
  }
  /** Prüft Token und Repo: privat und beschreibbar? */
  async pruefe(): Promise<{ privat: boolean; schreiben: boolean }> { const d = await (await this.frage(`/repos/${this.repo}`)).json(); return { privat: d.private, schreiben: !!d.permissions?.push }; }
}
