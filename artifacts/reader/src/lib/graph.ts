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

/**
 * Force-directed layout with the seven lectures pinned along an arc (1934 order),
 * concepts in the middle band, Islamic interlocutors to the left and Western to the right.
 */
export function layoutGraph(data: GraphData = graph, width = 1200, height = 860): Map<string, Point> {
  const rand = mulberry32(1934);
  const pos = new Map<string, Point>();
  const vel = new Map<string, Point>();
  const pinned = new Set<string>();
  const cx = width / 2;

  for (const n of data.nodes) {
    let p: Point;
    if (n.type === 'lecture') {
      const i = (n.lecture ?? 1) - 1;
      p = { x: 120 + (i * (width - 240)) / 6, y: 70 + Math.abs(i - 3) * 14 };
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
    ...data.edges.map((e): [string, string, number] => [e.source, e.target, 150]),
    ...data.nodes
      .filter((n) => n.type === 'concept')
      .flatMap((c) => c.lectures.map((l): [string, string, number] => [`lecture-${l}`, c.id, 240])),
  ];
  const ids = data.nodes.map((n) => n.id);
  const type = new Map(data.nodes.map((n) => [n.id, n]));

  for (let iter = 0; iter < 420; iter++) {
    const alpha = 1 - iter / 420;
    // repulsion
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const a = pos.get(ids[i])!, b = pos.get(ids[j])!;
        let dx = a.x - b.x, dy = a.y - b.y;
        let d2 = dx * dx + dy * dy;
        if (d2 < 1) { dx = rand() - 0.5; dy = rand() - 0.5; d2 = 1; }
        const f = (7800 * alpha) / d2;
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
      const targetX = n.type === 'concept' ? cx : n.tradition === 'islamic' ? width * 0.2 : width * 0.8;
      const targetY = n.type === 'concept' ? height * 0.42 : height * 0.6;
      v.x += (targetX - p.x) * 0.006 * alpha;
      v.y += (targetY - p.y) * 0.004 * alpha;
      p.x += Math.max(-30, Math.min(30, v.x));
      p.y += Math.max(-30, Math.min(30, v.y));
      p.x = Math.max(40, Math.min(width - 40, p.x));
      p.y = Math.max(150, Math.min(height - 30, p.y));
      v.x *= 0.6; v.y *= 0.6;
    }
  }
  // Final pass: nudge apart nodes whose circle-plus-label boxes overlap, so names stay legible.
  const box = (n: GraphNode, p: Point) => {
    const text = n.type === 'lecture' ? 'Lecture VII' : n.shortLabel ?? n.label;
    const w = Math.max(text.length * 6.6, 28) / 2 + 4;
    const r = n.type === 'lecture' ? 21 : n.type === 'concept' ? 13 : 10;
    return { l: p.x - w, r: p.x + w, t: p.y - r - 2, b: p.y + r + 20 };
  };
  for (let iter = 0; iter < 300; iter++) {
    let moved = false;
    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const na = type.get(ids[i])!, nb = type.get(ids[j])!;
        const a = pos.get(ids[i])!, b = pos.get(ids[j])!;
        const A = box(na, a), B = box(nb, b);
        const ox = Math.min(A.r, B.r) - Math.max(A.l, B.l);
        const oy = Math.min(A.b, B.b) - Math.max(A.t, B.t);
        if (ox <= 0 || oy <= 0) continue;
        moved = true;
        const pa = pinned.has(ids[i]), pb = pinned.has(ids[j]);
        const share = pa ? [0, 1] : pb ? [1, 0] : [0.5, 0.5];
        if (oy < ox) {
          const dir = a.y <= b.y ? -1 : 1;
          a.y += dir * oy * share[0] + dir * 0.5; b.y -= dir * oy * share[1] + dir * 0.5;
        } else {
          const dir = a.x <= b.x ? -1 : 1;
          a.x += dir * ox * share[0] + dir * 0.5; b.x -= dir * ox * share[1] + dir * 0.5;
        }
        for (const p of [pa ? null : a, pb ? null : b]) {
          if (!p) continue;
          p.x = Math.max(60, Math.min(width - 60, p.x));
          p.y = Math.max(130, Math.min(height - 40, p.y));
        }
      }
    }
    if (!moved) break;
  }
  return pos;
}
