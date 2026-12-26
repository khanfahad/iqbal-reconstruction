import graphJson from '@/data/iqbal-graph-data.json';

export type NodeType = 'lecture' | 'concept' | 'interlocutor';
export type Tradition = 'lecture' | 'core' | 'islamic' | 'western';
export type Stance = 'synthesizes' | 'critiques' | 'reframes';
export type DepthLevel = 'intuition' | 'guidedText' | 'scholarlyAudit';

export interface Evidence {
  lecture: number;
  /** 0-based index into src/data/lectures/<lecture>.json paragraphs. */
  paragraph: number;
}

export interface Depths {
  intuition: string;
  guidedText: string;
  scholarlyAudit: string;
}

export interface GraphNode {
  id: string;
  type: NodeType;
  tradition: Tradition;
  label: string;
  shortLabel?: string;
  dates?: string;
  lecture?: number;
  order1934?: number;
  lectures: number[];
  /** Keys into explanations.json (the reader's tap-to-open notes). */
  explanationKeys: string[];
  evidence: Evidence[];
  depths: Depths;
}

export interface GraphEdge {
  id: string;
  source: string;
  target: string;
  stance: Stance;
  certainty: 'explicit' | 'interpretive';
  lectures: number[];
  evidence: Evidence[];
  depths: Depths;
}

export interface Comparison {
  id: string;
  a: string;
  b: string;
  certainty: 'explicit' | 'interpretive';
  evidence: Evidence[];
  depths: Depths;
  aspects: { label: string; a: string; b: string }[];
}

export interface GraphData {
  meta: Record<string, unknown>;
  nodes: GraphNode[];
  edges: GraphEdge[];
  comparisons: Comparison[];
}

export const graph = graphJson as unknown as GraphData;
export const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));

const nodeByTerm = new Map(graph.nodes.flatMap((n) => n.explanationKeys.map((key) => [key.slice(0, key.lastIndexOf('|')), n] as const)));

/** The map's entry for a word that can be tapped in the text ("kant"), if it has one. */
export function nodeForTerm(term: string): GraphNode | undefined {
  return nodeByTerm.get(term);
}

/** The written comparison of two thinkers, if `ids` holds such a pair. */
export function comparisonOf(ids: string[]): Comparison | undefined {
  return graph.comparisons.find((c) => ids.includes(c.a) && ids.includes(c.b));
}

export const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

export const DEPTH_LEVELS: { id: DepthLevel; label: string; hint: string }[] = [
  { id: 'intuition', label: 'Intuition', hint: 'The idea in a sentence' },
  { id: 'guidedText', label: 'Guided Text', hint: 'How it works in the lectures, with Iqbal’s words' },
  { id: 'scholarlyAudit', label: 'Scholarly Audit', hint: 'Sources, caveats and the passages themselves' },
];

export const STANCE_LABELS: Record<Stance, string> = {
  synthesizes: 'Synthesizes',
  critiques: 'Critiques',
  reframes: 'Reframes',
};

/** The same seen from the other end: "critiqued by". */
export const STANCE_PASSIVE: Record<Stance, string> = {
  synthesizes: 'Synthesized by',
  critiques: 'Critiqued by',
  reframes: 'Reframed by',
};

export const STANCE_HINTS: Record<Stance, string> = {
  synthesizes: 'builds on / affirms',
  critiques: 'challenges / moves beyond',
  reframes: 'reinterprets through a Qur’anic, Iqbalian lens',
};

/** SVG dash pattern per stance: solid, dashed, dotted. */
export const STANCE_DASH: Record<Stance, string | undefined> = {
  synthesizes: undefined,
  critiques: '7 5',
  reframes: '1.5 4',
};

export const TRADITION_LABELS: Record<Exclude<Tradition, 'lecture'>, string> = {
  islamic: 'Islamic',
  western: 'Western',
  core: 'Core Concept',
};

export interface GraphFilters {
  lectures: number[]; // empty = all
  traditions: Exclude<Tradition, 'lecture'>[]; // empty = all
  stances: Stance[]; // empty = all
  query: string;
}

export const EMPTY_FILTERS: GraphFilters = { lectures: [], traditions: [], stances: [], query: '' };

function fold(s: string) {
  return s.normalize('NFD').replace(/\p{M}/gu, '').replace(/[‘’ʿʾ']/g, '').toLowerCase();
}

export function nodeMatchesQuery(n: GraphNode, query: string) {
  const q = fold(query.trim());
  if (!q) return true;
  return fold(`${n.label} ${n.shortLabel ?? ''} ${n.depths.intuition} ${n.depths.guidedText}`).includes(q);
}

export interface FilteredGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  /** Thin structural links: lecture → concept discussed in it. */
  lectureLinks: { source: string; target: string }[];
  comparisons: Comparison[];
}

/**
 * Applies the filters. A node is kept when it passes the lecture, tradition and
 * search filters; a stance edge when both ends are kept, its stance is selected
 * and (if lectures are filtered) it is grounded in one of those lectures.
 * Interlocutors and concepts left without any visible edge are dropped when a
 * stance or lecture filter is active, so the view shows only what the filter asks.
 */
export function filterGraph(f: GraphFilters, data: GraphData = graph): FilteredGraph {
  const lec = new Set(f.lectures);
  const trad = new Set(f.traditions);
  const st = new Set(f.stances);
  const inLectures = (ls: number[]) => lec.size === 0 || ls.some((l) => lec.has(l));

  let nodes = data.nodes.filter((n) => {
    if (!inLectures(n.lectures)) return false;
    if (n.type === 'lecture') return trad.size === 0 && nodeMatchesQuery(n, f.query);
    if (trad.size && !trad.has(n.tradition as Exclude<Tradition, 'lecture'>)) {
      // Keep concepts as anchors when only interlocutor traditions are selected.
      if (!(n.type === 'concept' && !trad.has('core') && (trad.has('islamic') || trad.has('western')))) return false;
    }
    return true;
  });

  const query = f.query.trim();
  if (query) {
    const hits = new Set(nodes.filter((n) => nodeMatchesQuery(n, query)).map((n) => n.id));
    // Show matches with their direct neighbours for context.
    for (const e of data.edges) {
      if (hits.has(e.source)) hits.add(e.target);
      else if (hits.has(e.target)) hits.add(e.source);
    }
    nodes = nodes.filter((n) => hits.has(n.id));
  }

  const keep = new Set(nodes.map((n) => n.id));
  const edges = data.edges.filter(
    (e) => keep.has(e.source) && keep.has(e.target) && (st.size === 0 || st.has(e.stance)) && inLectures(e.lectures),
  );

  if (st.size || lec.size || trad.size) {
    const used = new Set(edges.flatMap((e) => [e.source, e.target]));
    nodes = nodes.filter((n) => n.type === 'lecture' || used.has(n.id) || (n.type === 'concept' && trad.has('core') && !st.size));
  }
  const kept = new Set(nodes.map((n) => n.id));
  const lectureLinks = nodes
    .filter((n) => n.type === 'concept')
    .flatMap((c) => c.lectures.filter((l) => kept.has(`lecture-${l}`)).map((l) => ({ source: `lecture-${l}`, target: c.id })));
  const comparisons = data.comparisons.filter((c) => kept.has(c.a) && kept.has(c.b));
  return { nodes, edges: edges.filter((e) => kept.has(e.source) && kept.has(e.target)), lectureLinks, comparisons };
}

export function edgesOf(id: string, data: GraphData = graph) {
  return data.edges.filter((e) => e.source === id || e.target === id);
}

/* ---------------- layout ---------------- */

export interface Point {
  x: number;
  y: number;
}

/** Small deterministic PRNG so the layout is the same on every visit. */
function mulberry32(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Size of the drawing, and of the names in it, in the drawing's own units. */
export const MAP_WIDTH = 1700;
export const MAP_HEIGHT = 780;
export const LABEL_SIZE = 16;

/** Half the width that a node and its name take up. */
function halfWidth(n: GraphNode) {
  const text = n.type === 'lecture' ? 'Lecture VII' : n.shortLabel ?? n.label;
  return (text.length * LABEL_SIZE * 0.55) / 2 + 6;
}

/** The room that a node and its name take up. */
function boxOf(n: GraphNode, p: Point) {
  const w = halfWidth(n);
  const r = n.type === 'lecture' ? 21 : n.type === 'concept' ? 13 : 10;
  return { l: p.x - w, r: p.x + w, t: p.y - r - 3, b: p.y + r + LABEL_SIZE + 10 };
}

/** How far two nodes with their names reach into each other, sideways and downwards. They overlap if both are above 0. */
function overlapOf(na: GraphNode, a: Point, nb: GraphNode, b: Point): [number, number] {
  const A = boxOf(na, a), B = boxOf(nb, b);
  return [Math.min(A.r, B.r) - Math.max(A.l, B.l), Math.min(A.b, B.b) - Math.max(A.t, B.t)];
}

/** The corners of the drawing of these nodes, with a little room around it. */
export function extentOf(nodes: GraphNode[], layout: Map<string, Point>) {
  const boxes = nodes.map((n) => boxOf(n, layout.get(n.id)!));
  return {
    l: Math.min(...boxes.map((x) => x.l)) - 12,
    r: Math.max(...boxes.map((x) => x.r)) + 12,
    t: Math.min(...boxes.map((x) => x.t)) - 12,
    b: Math.max(...boxes.map((x) => x.b)) + 12,
  };
}

/**
 * Force-directed layout with the lectures pinned along an arc (1934 order),
 * concepts in the middle band, Islamic interlocutors to the left and Western to the right.
 */
export function layoutGraph(data: Pick<GraphData, 'nodes' | 'edges'> = graph, width = MAP_WIDTH, height = MAP_HEIGHT): Map<string, Point> {
  const rand = mulberry32(1934);
  const pos = new Map<string, Point>();
  const vel = new Map<string, Point>();
  const pinned = new Set<string>();
  const cx = width / 2;
  const lectures = data.nodes.filter((n) => n.type === 'lecture');
  const margin = Math.min(120, width * 0.12);

  for (const n of data.nodes) {
    let p: Point;
    if (n.type === 'lecture') {
      const i = lectures.indexOf(n), last = lectures.length - 1;
      p = { x: last ? margin + (i * (width - 2 * margin)) / last : cx, y: 70 + Math.abs(i - last / 2) * 14 };
      pinned.add(n.id);
    } else if (n.type === 'concept') {
      p = { x: cx + (rand() - 0.5) * width * 0.45, y: height * 0.38 + (rand() - 0.5) * 160 };
    } else {
      const side = n.tradition === 'islamic' ? -1 : 1;
      p = { x: cx + side * (width * 0.28 + rand() * width * 0.12), y: height * 0.45 + (rand() - 0.5) * height * 0.6 };
    }
    pos.set(n.id, p);
    vel.set(n.id, { x: 0, y: 0 });
  }

  const links: [string, string, number][] = [
    ...data.edges.map((e): [string, string, number] => [e.source, e.target, 200]),
    ...data.nodes
      .filter((n) => n.type === 'concept')
      .flatMap((c) => c.lectures.map((l): [string, string, number] => [`lecture-${l}`, c.id, 260])),
  ];
  const ids = data.nodes.map((n) => n.id);
  const type = new Map(data.nodes.map((n) => [n.id, n]));
  /** Keeps a node and its name on the drawing, below the lectures. */
  const keepIn = (n: GraphNode, p: Point) => {
    const w = halfWidth(n) + 12;
    p.x = Math.max(w, Math.min(width - w, p.x));
    p.y = Math.max(130, Math.min(height - 50, p.y));
  };

  for (let iter = 0; iter < 420; iter++) {
    const alpha = 1 - iter / 420;
    // repulsion
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = pos.get(ids[i])!, b = pos.get(ids[j])!;
        let dx = a.x - b.x, dy = a.y - b.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1) { dx = rand() - 0.5; dy = rand() - 0.5; d2 = 1; }
        const f = (15000 * alpha) / d2;
        const d = Math.sqrt(d2);
        const fx = (dx / d) * f, fy = (dy / d) * f;
        vel.get(ids[i])!.x += fx; vel.get(ids[i])!.y += fy;
        vel.get(ids[j])!.x -= fx; vel.get(ids[j])!.y -= fy;
      }
    }
    // springs
    for (const [s, t, len] of links) {
      const a = pos.get(s), b = pos.get(t);
      if (!a || !b) continue;
      const dx = b.x - a.x, dy = b.y - a.y;
      const d = Math.max(1, Math.hypot(dx, dy));
      const k = (0.02 * (d - len) * alpha) / d;
      vel.get(s)!.x += dx * k; vel.get(s)!.y += dy * k;
      vel.get(t)!.x -= dx * k; vel.get(t)!.y -= dy * k;
    }
    // gentle pull toward each group's band
    for (const id of ids) {
      if (pinned.has(id)) continue;
      const n = type.get(id)!;
      const v = vel.get(id)!, p = pos.get(id)!;
      const targetX = n.type === 'concept' ? cx : n.tradition === 'islamic' ? width * 0.1 : width * 0.9;
      const targetY = n.type === 'concept' ? height * 0.5 : height * 0.62;
      v.x += (targetX - p.x) * (n.type === 'concept' ? 0.006 : 0.012) * alpha;
      v.y += (targetY - p.y) * 0.004 * alpha;
      p.x += Math.max(-30, Math.min(30, v.x));
      p.y += Math.max(-30, Math.min(30, v.y));
      keepIn(n, p);
      v.x *= 0.6; v.y *= 0.6;
    }
  }
  // Final pass: nudge apart nodes whose circle-plus-label boxes overlap, so names stay legible.
  for (let iter = 0; iter < 300; iter++) {
    let moved = false;
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const na = type.get(ids[i])!, nb = type.get(ids[j])!;
        const a = pos.get(ids[i])!, b = pos.get(ids[j])!;
        const [ox, oy] = overlapOf(na, a, nb, b);
        if (ox <= 0 || oy <= 0) continue;
        const pa = pinned.has(ids[i]), pb = pinned.has(ids[j]);
        if (pa && pb) continue;
        moved = true;
        // Each gives way by half, or all of it next to a pinned one.
        const axis = oy < ox ? 'y' : 'x';
        const push = (Math.min(ox, oy) + 1) * (pa || pb ? 1 : 0.5) * (a[axis] <= b[axis] ? 1 : -1);
        if (!pa) { a[axis] -= push; keepIn(na, a); }
        if (!pb) { b[axis] += push; keepIn(nb, b); }
      }
    }
    if (!moved) break;
  }
  return pos;
}

const BASE_LAYOUT = layoutGraph();

/**
 * Where to put these nodes in a drawing that can be this large at most. They keep their places on
 * the whole map if those are within reach of each other. Otherwise, as for one lecture on a
 * phone, they are put closer together, as long as their names do not run into each other.
 */
export function layoutFor({ nodes, edges }: Pick<GraphData, 'nodes' | 'edges'>, width: number, height: number): Map<string, Point> {
  const fits = (layout: Map<string, Point>) => {
    const { l, r, t, b } = extentOf(nodes, layout);
    return r - l <= width && b - t <= height;
  };
  if (!nodes.length || nodes.length === graph.nodes.length || fits(BASE_LAYOUT)) return BASE_LAYOUT;
  // More names than this many never fit, so there is no need to try.
  if (nodes.length * 14_000 > width * height) return BASE_LAYOUT;
  const layout = layoutGraph({ nodes, edges }, width, height);
  const clash = nodes.some((a, i) =>
    nodes.slice(i + 1).some((b) => overlapOf(a, layout.get(a.id)!, b, layout.get(b.id)!).every((by) => by > 0)),
  );
  return clash || !fits(layout) ? BASE_LAYOUT : layout;
}
