import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { extentOf, graph, LABEL_SIZE, layoutFor, ROMAN, STANCE_DASH, type FilteredGraph, type GraphNode, type Point } from '@/lib/graph';

const RADIUS: Record<GraphNode['type'], number> = { lecture: 21, concept: 13, interlocutor: 10 };

/** Fill and stroke per node kind, matching the reader's note categories (amber people, emerald Islamic, sky ideas). */
export const NODE_CLASS: Record<string, string> = {
  lecture: 'fill-primary stroke-primary',
  core: 'fill-sky-600 stroke-sky-700 dark:fill-sky-400 dark:stroke-sky-300',
  islamic: 'fill-emerald-600 stroke-emerald-700 dark:fill-emerald-400 dark:stroke-emerald-300',
  western: 'fill-amber-600 stroke-amber-700 dark:fill-amber-400 dark:stroke-amber-300',
};

export type Selection = { kind: 'node'; id: string } | { kind: 'edge'; id: string } | null;

interface Props {
  view: FilteredGraph;
  selection: Selection;
  onSelect: (s: Selection) => void;
}

/** Turns a place in the drawing into one on the screen, in pixels from the top left of the canvas: `place * k + (x, y)`. */
interface Transform {
  k: number;
  x: number;
  y: number;
  /** Glide there, for a move that the reader did not make by hand. */
  glide?: boolean;
}

interface Size {
  w: number;
  h: number;
}

const clampK = (k: number) => Math.min(3, Math.max(0.2, k));

/** The map opens at a scale at which names are at least this tall, in pixels, even if it does not all fit. */
const READABLE = 11;
const START_K = { min: READABLE / LABEL_SIZE, max: 1.1 };
/** What the panel with the details covers of the map. On a phone it covers everything. */
const PANEL_WIDTH = 448;
const freeWidth = (size: Size, panelOpen: boolean) => (panelOpen && size.w >= 640 ? size.w - PANEL_WIDTH : size.w);
/** The strip at the foot that is kept clear for the zoom buttons. */
const BUTTONS_HEIGHT = 56;
const freeHeight = (size: Size) => Math.max(0, size.h - BUTTONS_HEIGHT);

/** The view of all these nodes or, if their names could not be read that way, of the part around `focus`. */
function viewOf(nodes: GraphNode[], layout: Map<string, Point>, focus: string | undefined, { w, h }: Size): Transform {
  if (!nodes.length) return { k: 1, x: 0, y: 0 };
  const { l, r, t, b } = extentOf(nodes, layout);
  const at = layout.get(focus ?? '') ?? { x: (l + r) / 2, y: (t + b) / 2 };
  const k = Math.min(START_K.max, Math.max(START_K.min, Math.min(w / (r - l), h / (b - t))));
  const along = (room: number, from: number, to: number, middle: number) =>
    (to - from) * k <= room ? (room - (from + to) * k) / 2 : Math.min(-from * k, Math.max(room - to * k, room / 2 - middle * k));
  return { k, x: along(w, l, r, at.x), y: along(h, t, b, at.y) };
}

export function GraphCanvas({ view, selection, onSelect }: Props) {
  const svgRef = useRef<SVGSVGElement>(null);
  const [overrides, setOverrides] = useState<Map<string, Point>>(new Map());
  const [t, setT] = useState<Transform>({ k: 1, x: 0, y: 0 });
  const [canvas, setCanvas] = useState<Size | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const drag = useRef<{ mode: 'pan' | 'node'; id?: string; startX: number; startY: number; origin: Point; moved: boolean } | null>(null);
  /** The fingers on the canvas; two of them zoom. */
  const touches = useRef(new Map<number, Point>());

  const layout = useMemo(
    () => layoutFor(view, canvas ? canvas.w / START_K.min : 0, canvas ? freeHeight(canvas) / START_K.min : 0),
    [view, canvas],
  );
  const pos = useCallback((id: string) => overrides.get(id) ?? layout.get(id)!, [overrides, layout]);

  /** A pointer's place on the canvas. */
  const onCanvas = (e: { clientX: number; clientY: number }): Point => {
    const r = svgRef.current!.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top };
  };

  /** The selected node, or the two ends of the selected link, as far as the filters let them be seen. */
  const selectedIds = useMemo(() => {
    const edge = selection?.kind === 'edge' ? graph.edges.find((e) => e.id === selection.id) : undefined;
    const ids = edge ? [edge.source, edge.target] : selection ? [selection.id] : [];
    return ids.filter((id) => view.nodes.some((n) => n.id === id));
  }, [selection, view]);

  useLayoutEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const measure = () => {
      const now = { w: svg.clientWidth, h: svg.clientHeight };
      setCanvas((was) => (was?.w === now.w && was.h === now.h ? was : now));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(svg);
    return () => observer.disconnect();
  }, []);

  /** Shows everything there is to see at a scale at which it can be read. */
  const fit = (glide: boolean) => {
    if (!canvas) return;
    const free = { w: freeWidth(canvas, !!selection), h: freeHeight(canvas) };
    setT({ ...viewOf(view.nodes, layout, selectedIds[0], free), glide });
  };

  // Fit the map on opening and whenever it is laid out anew or the filters change what there is to
  // see. If only the canvas changes size, keep what is in the middle in the middle.
  const shown = view.nodes.map((n) => n.id).join();
  const fitted = useRef<{ canvas: Size; layout: Map<string, Point>; shown: string } | null>(null);
  useLayoutEffect(() => {
    if (!canvas) return;
    const was = fitted.current;
    if (was?.layout !== layout || was.shown !== shown) fit(was !== null);
    else setT((p) => ({ k: p.k, x: p.x + (canvas.w - was.canvas.w) / 2, y: p.y + (canvas.h - was.canvas.h) / 2 }));
    fitted.current = { canvas, layout, shown };
  }, [canvas, layout, shown]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Moves the view just enough to bring these nodes into the part of it that the panel leaves free. */
  const reveal = (ids: string[], panelOpen: boolean) => {
    if (!canvas || !ids.length) return;
    const w = freeWidth(canvas, panelOpen), h = freeHeight(canvas);
    const shift = (at: number[], room: number, margin: number) => {
      const low = Math.min(...at), high = Math.max(...at);
      return high > room - margin ? room - margin - high : low < margin ? margin - low : 0;
    };
    const at = ids.map(pos);
    setT((p) => {
      const dx = shift(at.map((q) => q.x * p.k + p.x), w, 90), dy = shift(at.map((q) => q.y * p.k + p.y), h, 50);
      return dx || dy ? { k: p.k, x: p.x + dx, y: p.y + dy, glide: true } : p;
    });
  };
  // Bring out what is selected from under the panel that tells about it.
  useEffect(() => reveal(selectedIds, true), [selectedIds, canvas]); // eslint-disable-line react-hooks/exhaustive-deps

  const neighbours = useMemo(() => {
    const m = new Map<string, Set<string>>();
    const add = (a: string, b: string) => {
      if (!m.has(a)) m.set(a, new Set());
      m.get(a)!.add(b);
    };
    for (const e of view.edges) { add(e.source, e.target); add(e.target, e.source); }
    for (const l of view.lectureLinks) { add(l.source, l.target); add(l.target, l.source); }
    return m;
  }, [view]);

  const focusId = hover ?? (selection?.kind === 'node' ? selectedIds[0] : null);
  const lit = (id: string) => !focusId || id === focusId || !!neighbours.get(focusId)?.has(id);
  const selectedEdge = selection?.kind === 'edge' ? selection.id : null;

  /** Zooms around a place on the canvas, which stays where it is. */
  const zoomAt = useCallback((at: Point, factor: number, glide = false) => {
    setT((p) => {
      const k = clampK(p.k * factor);
      return { k, x: at.x - ((at.x - p.x) * k) / p.k, y: at.y - ((at.y - p.y) * k) / p.k, glide };
    });
  }, []);
  const zoomBy = (factor: number) => {
    if (canvas) zoomAt({ x: freeWidth(canvas, !!selection) / 2, y: canvas.h / 2 }, factor, true);
  };

  // Wheel zoom around the cursor (non-passive so the page does not scroll).
  useEffect(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(onCanvas(e), Math.exp(-e.deltaY * 0.0015));
    };
    svg.addEventListener('wheel', onWheel, { passive: false });
    return () => svg.removeEventListener('wheel', onWheel);
  }, [zoomAt]);

  const onPointerDown = (e: React.PointerEvent, id?: string) => {
    if (e.button !== 0) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    if (e.pointerType === 'touch') touches.current.set(e.pointerId, onCanvas(e));
    drag.current = { mode: id ? 'node' : 'pan', id, startX: e.clientX, startY: e.clientY, origin: id ? pos(id) : { x: t.x, y: t.y }, moved: false };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const at = onCanvas(e);
    const was = touches.current.get(e.pointerId);
    if (was) touches.current.set(e.pointerId, at);
    if (was && touches.current.size === 2) {
      const other = [...touches.current].find(([id]) => id !== e.pointerId)![1];
      const spread = (p: Point) => Math.max(1, Math.hypot(p.x - other.x, p.y - other.y));
      if (drag.current) drag.current.moved = true;
      zoomAt({ x: (at.x + other.x) / 2, y: (at.y + other.y) / 2 }, spread(at) / spread(was));
      return;
    }
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.startX, dy = e.clientY - d.startY;
    if (!d.moved && Math.hypot(dx, dy) < 4) return;
    d.moved = true;
    if (d.mode === 'pan') setT((p) => ({ k: p.k, x: d.origin.x + dx, y: d.origin.y + dy }));
    else if (d.id) setOverrides((m) => new Map(m).set(d.id!, { x: (at.x - t.x) / t.k, y: (at.y - t.y) / t.k }));
  };
  const onPointerUp = (e: React.PointerEvent) => {
    const d = drag.current;
    touches.current.delete(e.pointerId);
    drag.current = null;
    if (!d || d.moved) return;
    if (d.mode === 'node' && d.id) onSelect({ kind: 'node', id: d.id });
    else onSelect(null);
  };
  const onPointerCancel = (e: React.PointerEvent) => {
    touches.current.delete(e.pointerId);
    drag.current = null;
  };

  const reset = () => {
    setOverrides(new Map());
    fit(true);
  };

  return (
    <div className="relative h-full w-full" data-testid="graph-canvas">
      <svg
        ref={svgRef}
        className="h-full w-full touch-none select-none cursor-grab active:cursor-grabbing"
        role="group"
        aria-label="Concept graph of Iqbal's lectures, core concepts and interlocutors"
        onPointerDown={(e) => onPointerDown(e)}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerCancel}
      >
        <defs>
          {(['synthesizes', 'critiques', 'reframes'] as const).map((s) => (
            <marker key={s} id={`arrow-${s}`} viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0,0 L10,5 L0,10 z" className="fill-muted-foreground" />
            </marker>
          ))}
        </defs>
        <g
          style={{ transform: `translate(${t.x}px, ${t.y}px) scale(${t.k})` }}
          className={t.glide ? 'transition-transform duration-300 motion-reduce:transition-none' : undefined}
          data-testid="graph-drawing"
        >
          {view.lectureLinks.map((l) => {
            const a = pos(l.source), b = pos(l.target);
            const on = lit(l.source) && lit(l.target);
            return (
              <line key={`${l.source}>${l.target}`} x1={a.x} y1={a.y} x2={b.x} y2={b.y}
                className="stroke-border" strokeWidth={1} opacity={on ? 0.9 : 0.15} />
            );
          })}
          {view.edges.map((e) => {
            const a = pos(e.source), b = pos(e.target);
            const tr = RADIUS[graph.nodes.find((n) => n.id === e.target)!.type] + 3;
            const len = Math.max(1, Math.hypot(b.x - a.x, b.y - a.y));
            const bx = b.x - ((b.x - a.x) * tr) / len, by = b.y - ((b.y - a.y) * tr) / len;
            const on = focusId ? e.source === focusId || e.target === focusId : true;
            const sel = selectedEdge === e.id;
            return (
              <g key={e.id} data-edge={e.id} data-stance={e.stance}>
                <line x1={a.x} y1={a.y} x2={bx} y2={by}
                  className={sel ? 'stroke-primary' : 'stroke-muted-foreground'}
                  strokeWidth={sel ? 3 : on && focusId ? 2 : 1.4}
                  strokeDasharray={STANCE_DASH[e.stance]}
                  strokeLinecap="round"
                  opacity={on ? 0.95 : 0.12}
                  markerEnd={`url(#arrow-${e.stance})`} />
                {/* wide invisible hit area so thin edges are easy to click */}
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="transparent" strokeWidth={12} className="cursor-pointer"
                  onPointerDown={(ev) => ev.stopPropagation()}
                  onClick={(ev) => { ev.stopPropagation(); onSelect({ kind: 'edge', id: e.id }); }}>
                  <title>{e.stance}</title>
                </line>
              </g>
            );
          })}
          {view.nodes.map((n) => {
            const p = pos(n.id);
            const r = RADIUS[n.type];
            const on = lit(n.id);
            const sel = selection?.kind === 'node' && selection.id === n.id;
            const label = n.type === 'lecture' ? ROMAN[n.lecture ?? 0] : n.shortLabel ?? n.label;
            return (
              <g
                key={n.id}
                data-node={n.id}
                transform={`translate(${p.x},${p.y})`}
                opacity={on ? 1 : 0.18}
                className="cursor-pointer outline-none"
                tabIndex={0}
                role="button"
                aria-label={`${n.label}${n.type === 'interlocutor' ? `, ${n.tradition} interlocutor` : ''}`}
                aria-pressed={sel}
                onPointerDown={(e) => onPointerDown(e, n.id)}
                onPointerEnter={() => setHover(n.id)}
                onPointerLeave={() => setHover(null)}
                onFocus={(e) => {
                  if (!e.currentTarget.matches(':focus-visible')) return;
                  setHover(n.id);
                  reveal([n.id], !!selection);
                }}
                onBlur={() => setHover(null)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelect({ kind: 'node', id: n.id }); }
                }}
              >
                {/* A wide invisible dot, so that a small one is easy to tap. */}
                <circle r={r + 14} fill="transparent" />
                <circle r={r + (sel ? 4 : 0)} className={`${NODE_CLASS[n.type === 'lecture' ? 'lecture' : n.tradition]} ${sel ? 'stroke-[3px]' : 'stroke-[1.5px]'}`} fillOpacity={n.type === 'lecture' ? 1 : 0.9} />
                {n.type === 'lecture' && (
                  <text textAnchor="middle" dy="0.35em" className="fill-primary-foreground font-serif text-[16px] font-semibold pointer-events-none">{label}</text>
                )}
                <text
                  textAnchor="middle"
                  y={r + LABEL_SIZE}
                  fontSize={LABEL_SIZE}
                  className={`fill-foreground ${n.type === 'concept' ? 'font-sans font-medium' : n.type === 'lecture' ? 'font-serif italic' : 'font-serif'}`}
                  paintOrder="stroke"
                  stroke="hsl(var(--background))"
                  strokeWidth={4}
                >
                  {n.type === 'lecture' ? `Lecture ${label}` : label}
                </text>
              </g>
            );
          })}
        </g>
      </svg>
      {view.nodes.length === 0 && (
        <p className="pointer-events-none absolute inset-0 flex items-center justify-center font-serif italic text-muted-foreground" role="status">
          Nothing matches these filters.
        </p>
      )}
      <div className="absolute bottom-3 left-3 flex gap-1 rounded-md border border-border/60 bg-card/90 p-1 shadow-sm">
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => zoomBy(1.25)} aria-label="Zoom in" title="Zoom in"><Plus className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => zoomBy(0.8)} aria-label="Zoom out" title="Zoom out"><Minus className="h-4 w-4" /></Button>
        <Button variant="ghost" size="icon" className="h-8 w-8" onClick={reset} aria-label="Reset view" title="Reset zoom and layout"><RotateCcw className="h-4 w-4" /></Button>
      </div>
    </div>
  );
}
