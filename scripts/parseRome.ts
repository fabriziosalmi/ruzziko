/**
 * Parse maps/rome.svg (Wikimedia "Quartieri di Roma locator map with numbers")
 * and emit:
 *   1) backend/src/game/RomeMapData.ts — territori + continenti + adiacenze
 *   2) frontend/src/lib/romeGeometry.ts — array di { id, d, cx, cy } usati
 *      dal componente SvgMap del frontend
 *
 * Strategia adiacenze: calcolo bbox di ogni path dal sottoinsieme di numeri
 * coordinate del path "d" (parser approssimativo ma sufficiente). Due territori
 * sono adiacenti se i bbox espansi di una piccola tolleranza si sovrappongono.
 *
 * Continents (macro-zone) sono assegnate dal numero del quartiere/rione.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import * as xml2js from 'xml2js';
import svgpath from 'svgpath';

const REPO = path.resolve(process.cwd(), '..');
const SVG_PATH = path.join(REPO, 'maps', 'rome.svg');
const OUT_BACKEND = path.join(REPO, 'backend', 'src', 'game', 'RomeMapData.ts');
const OUT_FRONTEND = path.join(REPO, 'frontend', 'src', 'lib', 'romeGeometry.ts');

interface RawPath {
  id: string;
  d: string;
  title: string;
}
interface BBox { x: number; y: number; w: number; h: number; cx: number; cy: number; }

const numberWords: Record<string, number> = {
  I:1, II:2, III:3, IV:4, V:5, VI:6, VII:7, VIII:8, IX:9, X:10,
  XI:11, XII:12, XIII:13, XIV:14, XV:15, XVI:16, XVII:17, XVIII:18, XIX:19, XX:20,
  XXI:21, XXII:22, XXIII:23, XXIV:24, XXV:25, XXVI:26, XXVII:27, XXVIII:28, XXIX:29, XXX:30,
  XXXI:31, XXXII:32, XXXIII:33, XXXIV:34, XXXV:35,
};
const romanFromInt = (n: number): string => {
  const e = Object.entries(numberWords).find(([_, v]) => v === n);
  return e ? e[0] : String(n);
};

/** Parse path "d" to extract approx bbox by grabbing all numeric pairs. */
const computeBBox = (d: string): BBox => {
  // Tokenize numbers (ignore commands letters)
  const nums = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [];
  if (nums.length < 2) return { x: 0, y: 0, w: 0, h: 0, cx: 0, cy: 0 };
  // The path is composed of relative + absolute commands; this is a
  // rough heuristic — we accumulate as if all coords were absolute pairs.
  // For locator-map purposes the absolute extent is close enough.
  let xs: number[] = [];
  let ys: number[] = [];
  let curX = 0, curY = 0;
  // Re-tokenize keeping commands so we can interpret M/m/l/L etc.
  const tokens = d.match(/[a-zA-Z]|-?\d+(?:\.\d+)?/g) ?? [];
  let cmd = 'M';
  let i = 0;
  while (i < tokens.length) {
    const t = tokens[i]!;
    if (/[a-zA-Z]/.test(t)) { cmd = t; i++; continue; }
    const args: number[] = [];
    while (i < tokens.length && !/[a-zA-Z]/.test(tokens[i]!)) {
      args.push(Number(tokens[i]!)); i++;
    }
    // Group args based on command
    const consume = (n: number, fn: (vals: number[]) => void) => {
      for (let k = 0; k + n <= args.length; k += n) fn(args.slice(k, k + n));
    };
    switch (cmd) {
      case 'M': consume(2, ([x, y]) => { curX = x!; curY = y!; xs.push(curX); ys.push(curY); cmd = 'L'; }); break;
      case 'm': consume(2, ([x, y]) => { curX += x!; curY += y!; xs.push(curX); ys.push(curY); cmd = 'l'; }); break;
      case 'L': consume(2, ([x, y]) => { curX = x!; curY = y!; xs.push(curX); ys.push(curY); }); break;
      case 'l': consume(2, ([x, y]) => { curX += x!; curY += y!; xs.push(curX); ys.push(curY); }); break;
      case 'H': consume(1, ([x]) => { curX = x!; xs.push(curX); ys.push(curY); }); break;
      case 'h': consume(1, ([x]) => { curX += x!; xs.push(curX); ys.push(curY); }); break;
      case 'V': consume(1, ([y]) => { curY = y!; xs.push(curX); ys.push(curY); }); break;
      case 'v': consume(1, ([y]) => { curY += y!; xs.push(curX); ys.push(curY); }); break;
      case 'C': consume(6, ([, , , , x, y]) => { curX = x!; curY = y!; xs.push(curX); ys.push(curY); }); break;
      case 'c': consume(6, ([, , , , x, y]) => { curX += x!; curY += y!; xs.push(curX); ys.push(curY); }); break;
      case 'S': case 'Q': consume(4, ([, , x, y]) => { curX = x!; curY = y!; xs.push(curX); ys.push(curY); }); break;
      case 's': case 'q': consume(4, ([, , x, y]) => { curX += x!; curY += y!; xs.push(curX); ys.push(curY); }); break;
      case 'T': consume(2, ([x, y]) => { curX = x!; curY = y!; xs.push(curX); ys.push(curY); }); break;
      case 't': consume(2, ([x, y]) => { curX += x!; curY += y!; xs.push(curX); ys.push(curY); }); break;
      case 'Z': case 'z': break;
      default: break;
    }
  }
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  return { x: minX, y: minY, w: maxX - minX, h: maxY - minY, cx: (minX + maxX) / 2, cy: (minY + maxY) / 2 };
};

/** Two bbox are "adjacent" if they overlap when each is grown by `pad` */
const bboxAdjacent = (a: BBox, b: BBox, pad: number): boolean => {
  const ax1 = a.x - pad, ay1 = a.y - pad, ax2 = a.x + a.w + pad, ay2 = a.y + a.h + pad;
  const bx1 = b.x - pad, by1 = b.y - pad, bx2 = b.x + b.w + pad, by2 = b.y + b.h + pad;
  if (ax2 < bx1 || bx2 < ax1) return false;
  if (ay2 < by1 || by2 < ay1) return false;
  return true;
};

interface Quartiere {
  /** Game ID, e.g. "Q.I", "R.XV" */
  id: string;
  name: string;
  number: number;
  kind: 'Q' | 'R';
  d: string;
  bbox: BBox;
}

const slugify = (s: string) => s.replace(/[^A-Za-z0-9]+/g, ' ').trim().split(/\s+/).map(w => w[0]!.toUpperCase() + w.slice(1).toLowerCase()).join(' ');

const parseTitle = (raw: string): { kind: 'Q' | 'R'; number: number; name: string } | null => {
  const m = raw.match(/^(Q\.|R\.)\s*([IVXLCDM]+)\s+(.+?)$/);
  if (!m) return null;
  const kindLetter = m[1]!.charAt(0) as 'Q' | 'R';
  const number = numberWords[m[2]!];
  if (!number) return null;
  return { kind: kindLetter, number, name: slugify(m[3]!.trim()) };
};

const main = async () => {
  const xml = fs.readFileSync(SVG_PATH, 'utf-8');
  const parser = new xml2js.Parser({ explicitArray: true, mergeAttrs: false });
  const tree = await parser.parseStringPromise(xml);

  // xml2js with explicitArray=true keeps the ROOT as a single object (not an
  // array), so we walk recursively treating both arrays and single objects.
  const paths: RawPath[] = [];
  const walk = (node: any, currentTransform: string = '') => {
    if (!node || typeof node !== 'object') return;
    for (const key of Object.keys(node)) {
      if (key === '$' || key === '_') continue;
      const value = node[key];
      const children = Array.isArray(value) ? value : [value];
      for (const child of children) {
        if (typeof child !== 'object' || child === null) continue;
        const transform = child.$?.transform || currentTransform;
        if (key === 'path' && child.title) {
          const id = child.$?.id ?? '';
          let d = child.$?.d ?? '';
          if (transform) {
            d = svgpath(d).transform(transform).toString();
          }
          const titleArr = Array.isArray(child.title) ? child.title : [child.title];
          const titleNode = titleArr[0];
          const title = typeof titleNode === 'string' ? titleNode : (titleNode?._ ?? '');
          paths.push({ id, d, title: title.replace(/\s+/g, ' ').trim() });
        }
        walk(child, transform);
      }
    }
  };
  walk(tree);
  const firstSvg = Array.isArray(tree.svg) ? tree.svg[0] : tree.svg;
  if (firstSvg?.path?.[0]) {
    console.log('First path keys:', Object.keys(firstSvg.path[0]));
    console.log('First path JSON sample:', JSON.stringify(firstSvg.path[0]).slice(0, 400));
  }
  console.log(`Found ${paths.length} <path> with <title> (paths visited: ${(globalThis as any).__pathSeen || 0})`);
  if (paths.length > 0) console.log(`First title: "${paths[0]!.title}"`);

  const quartieri: Quartiere[] = [];
  const skipped: string[] = [];
  for (const p of paths) {
    const meta = parseTitle(p.title);
    if (!meta) { skipped.push(p.title); continue; }
    quartieri.push({
      id: `${meta.kind}.${romanFromInt(meta.number)}`,
      name: meta.name,
      number: meta.number,
      kind: meta.kind,
      d: p.d,
      bbox: computeBBox(p.d),
    });
  }
  if (skipped.length) console.warn(`Skipped ${skipped.length} non-matching titles:`, skipped.slice(0, 5));
  console.log(`Parsed ${quartieri.length} territories (${quartieri.filter(q => q.kind === 'R').length} Rioni + ${quartieri.filter(q => q.kind === 'Q').length} Quartieri)`);

  // Compute adjacencies via bbox overlap. Pad as a fraction of overall map size.
  const allXs = quartieri.flatMap(q => [q.bbox.x, q.bbox.x + q.bbox.w]);
  const allYs = quartieri.flatMap(q => [q.bbox.y, q.bbox.y + q.bbox.h]);
  const span = Math.max(Math.max(...allXs) - Math.min(...allXs), Math.max(...allYs) - Math.min(...allYs));
  // Tight tolerance: bbox is already a generous overestimate of the polygon, so
  // we keep PAD small to avoid every dense-centre Rione being adjacent to every
  // other one (R.I Monti would end up with 20+ connections otherwise).
  const PAD = span * 0.003;

  const adj: Record<string, Set<string>> = {};
  for (const q of quartieri) adj[q.id] = new Set();
  for (let i = 0; i < quartieri.length; i++) {
    for (let j = i + 1; j < quartieri.length; j++) {
      const a = quartieri[i]!, b = quartieri[j]!;
      if (bboxAdjacent(a.bbox, b.bbox, PAD)) {
        adj[a.id]!.add(b.id);
        adj[b.id]!.add(a.id);
      }
    }
  }

  // Manual bridges: with a tight PAD the Rioni cluster and the Quartieri ring
  // don't always touch geometrically (the SVG has a small gap between the
  // historic centre and the outer ring). These hand-picked edges keep the map
  // playable as one connected graph and reflect actual urban borders.
  const BRIDGES: [string, string][] = [
    ['R.XXII', 'Q.XV'],   // Prati ↔ Della Vittoria
    ['R.XXII', 'Q.XIV'],  // Prati ↔ Trionfale
    ['R.XIV',  'Q.XIII'], // Borgo ↔ Aurelio
    ['R.XIII', 'Q.XII'],  // Trastevere ↔ Gianicolense
    ['R.XIII', 'Q.XI'],   // Trastevere ↔ Portuense
    ['R.XX',   'Q.X'],    // Testaccio ↔ Ostiense
    ['R.XXI',  'Q.X'],    // San Saba ↔ Ostiense
    ['R.XIX',  'Q.IX'],   // Celio ↔ Appio-Latino
    ['R.XV',   'Q.VI'],   // Esquilino ↔ Tiburtino
    ['R.XV',   'Q.VII'],  // Esquilino ↔ Prenestino-Centocelle
    ['R.XVIII','Q.V'],    // Castro Pretorio ↔ Nomentano
    ['R.XVII', 'Q.III'],  // Sallustiano ↔ Pinciano
    ['R.XVI',  'Q.III'],  // Ludovisi ↔ Pinciano
    ['R.IV',   'Q.II'],   // Campo Marzio ↔ Parioli
  ];
  for (const [a, b] of BRIDGES) {
    if (adj[a] && adj[b]) {
      adj[a]!.add(b);
      adj[b]!.add(a);
    } else {
      console.warn(`Bridge skipped (unknown id): ${a} <-> ${b}`);
    }
  }

  // Continenti (macro-zone)
  // Centro Storico = tutti i Rioni (R.*)
  // Roma Nord = Q.I-Q.IV + Q.XV-Q.XVIII (Flaminio, Parioli, Pinciano, Salario, Della Vittoria, Aurelio, Trionfale, Tor di Quinto, Della Vittoria...)
  // Mapping basato su numerazione ufficiale Roma Capitale.
  const continentOf = (q: Quartiere): string => {
    if (q.kind === 'R') return 'CENTRO';
    const n = q.number;
    if ([1, 2, 3, 4, 15, 16, 17, 18].includes(n)) return 'NORD';
    if ([5, 6, 7, 8, 22, 23, 24].includes(n)) return 'EST';
    if ([9, 10, 11, 19, 20, 25, 26, 28].includes(n)) return 'SUD_EST';
    if ([12, 13, 14, 27].includes(n)) return 'OVEST';
    if ([29, 30, 31, 32, 33, 34, 35, 21].includes(n)) return 'LITORALE';
    return 'NORD';
  };
  const continents: Record<string, { name: string; bonus: number; territoryIds: string[] }> = {
    CENTRO: { name: 'Centro Storico (Rioni)', bonus: 5, territoryIds: [] },
    NORD: { name: 'Roma Nord', bonus: 4, territoryIds: [] },
    EST: { name: 'Roma Est', bonus: 4, territoryIds: [] },
    SUD_EST: { name: 'Roma Sud-Est', bonus: 4, territoryIds: [] },
    OVEST: { name: 'Roma Ovest', bonus: 3, territoryIds: [] },
    LITORALE: { name: 'Litorale & EUR', bonus: 3, territoryIds: [] },
  };
  for (const q of quartieri) {
    continents[continentOf(q)]!.territoryIds.push(q.id);
  }

  // ---- Emit backend RomeMapData.ts ----
  const sortById = (a: Quartiere, b: Quartiere) => {
    if (a.kind !== b.kind) return a.kind === 'R' ? -1 : 1;
    return a.number - b.number;
  };
  const sorted = [...quartieri].sort(sortById);
  const continentEntries = Object.entries(continents).filter(([, v]) => v.territoryIds.length > 0);
  const backendCode = `import { Continent, Territory } from './Map';
import { MapData } from './MapFactory';

// Auto-generated from maps/rome.svg via scripts/parseRome.ts. Do not hand-edit:
// regenerate with \`npx ts-node scripts/parseRome.ts\`.

export const getRomeMap = (): MapData => {
  return {
    id: 'rome',
    name: 'Roma',
    continents: [
${continentEntries.map(([id, c]) => `      new Continent('${id}', '${c.name}', ${c.bonus}, [${c.territoryIds.map(t => `'${t}'`).join(',')}])`).join(',\n')}
    ],
    territories: [
${sorted.map(q => `      new Territory('${q.id}', '${q.name}', '${continentOf(q)}', [${[...adj[q.id]!].sort().map(c => `'${c}'`).join(',')}])`).join(',\n')}
    ]
  };
};
`;
  fs.writeFileSync(OUT_BACKEND, backendCode);
  console.log(`Wrote ${OUT_BACKEND}`);

  // ---- Emit frontend romeGeometry.ts ----
  const geomCode = `// Auto-generated from maps/rome.svg via scripts/parseRome.ts. Do not hand-edit.

export interface RomeShape {
  id: string;
  name: string;
  d: string;
  cx: number;
  cy: number;
}

export const ROME_VIEWBOX = { x: 0, y: 0, w: 0, h: 0 };

export const ROME_SHAPES: RomeShape[] = [
${sorted.map(q => `  { id: '${q.id}', name: ${JSON.stringify(q.name)}, d: ${JSON.stringify(q.d)}, cx: ${q.bbox.cx.toFixed(2)}, cy: ${q.bbox.cy.toFixed(2)} }`).join(',\n')}
];
`;
  // Fill viewBox with overall bounding box
  const minX = Math.min(...quartieri.map(q => q.bbox.x));
  const minY = Math.min(...quartieri.map(q => q.bbox.y));
  const maxX = Math.max(...quartieri.map(q => q.bbox.x + q.bbox.w));
  const maxY = Math.max(...quartieri.map(q => q.bbox.y + q.bbox.h));
  const finalGeom = geomCode.replace(
    'export const ROME_VIEWBOX = { x: 0, y: 0, w: 0, h: 0 };',
    `export const ROME_VIEWBOX = { x: ${minX.toFixed(2)}, y: ${minY.toFixed(2)}, w: ${(maxX-minX).toFixed(2)}, h: ${(maxY-minY).toFixed(2)} };`
  );
  fs.writeFileSync(OUT_FRONTEND, finalGeom);
  console.log(`Wrote ${OUT_FRONTEND}`);

  // Stats
  const isolated = quartieri.filter(q => adj[q.id]!.size === 0);
  if (isolated.length) console.warn(`WARN: ${isolated.length} isolated territories:`, isolated.map(q => q.id));
  const avgAdj = Object.values(adj).reduce((s, set) => s + set.size, 0) / quartieri.length;
  console.log(`Avg adjacencies per territory: ${avgAdj.toFixed(2)}`);
};

main().catch(e => { console.error(e); process.exit(1); });
