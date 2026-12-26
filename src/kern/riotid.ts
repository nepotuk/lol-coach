/** Name und Kürzel aus „Name#EUW“ oder null, wenn etwas fehlt. */
export function liesRiotId(t: string): { name: string; tag: string } | null { const m = t.trim().match(/^(.{3,16}?)\s*#\s*([\p{L}\p{N}]{2,5})$/u); return m && { name: m[1].trim(), tag: m[2] }; }
