import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useSearch, useLocation } from 'wouter';
import { ArrowLeft, Download, Moon, Search, SlidersHorizontal, Sun, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { CompareView } from '@/components/graph/CompareView';
import { DepthDial } from '@/components/graph/DepthDial';
import { DetailDrawer, StanceSwatch } from '@/components/graph/DetailDrawer';
import { GraphCanvas, NODE_CLASS, type Selection } from '@/components/graph/GraphCanvas';
import {
  DEPTH_LEVELS,
  EMPTY_FILTERS,
  filterGraph,
  graph,
  nodeById,
  ROMAN,
  STANCE_HINTS,
  STANCE_LABELS,
  TRADITION_LABELS,
  type DepthLevel,
  type GraphFilters,
  type Stance,
} from '@/lib/graph';
import { download, toAnkiTsv, toObsidianMarkdown, type ExportInput } from '@/lib/graph-export';
import { usePageTitle, useTheme } from '@/lib/reader-prefs';
import { wayBack } from '@/lib/way-back';

const DEPTH_KEY = 'iqbal-graph-depth';
const DEPTH_SLUG: Record<DepthLevel, string> = { intuition: 'intuition', guidedText: 'guided-text', scholarlyAudit: 'scholarly-audit' };
const TRADITIONS = ['islamic', 'western', 'core'] as const;
const STANCES: Stance[] = ['synthesizes', 'critiques', 'reframes'];

function readDepth(): DepthLevel {
  try {
    const v = localStorage.getItem(DEPTH_KEY);
    if (v === 'intuition' || v === 'guidedText' || v === 'scholarlyAudit') return v;
  } catch { /* storage unavailable */ }
  return 'intuition';
}

function toggle<T>(list: T[], v: T): T[] {
  return list.includes(v) ? list.filter((x) => x !== v) : [...list, v];
}

function Chip({ active, onClick, children, testId, title }: { active: boolean; onClick: () => void; children: React.ReactNode; testId?: string; title?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={active} data-testid={testId} title={title}
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${active ? 'border-primary bg-primary/10 text-primary dark:text-foreground' : 'border-border text-muted-foreground hover:text-foreground'}`}>
      {children}
    </button>
  );
}

function describeScope(f: GraphFilters) {
  const parts: string[] = [];
  if (f.lectures.length) parts.push(`Lectures ${[...f.lectures].sort().map((l) => ROMAN[l]).join(', ')}`);
  if (f.traditions.length) parts.push(f.traditions.map((t) => TRADITION_LABELS[t]).join(' + '));
  if (f.stances.length) parts.push(`stance: ${f.stances.join(', ')}`);
  if (f.query.trim()) parts.push(`search “${f.query.trim()}”`);
  return parts.length ? `Filtered view (${parts.join('; ')})` : 'Full graph';
}

interface MapState {
  tab: 'graph' | 'compare';
  selection: Selection;
  pair: [string, string];
  filters: GraphFilters;
}

/* The map as the reader has it is kept in its address (all but the search), so that it is there again when they come back to it. */

function readAddress(search: string): MapState {
  const query = new URLSearchParams(search);
  const listed = <T extends string>(name: string, known: readonly T[]) => known.filter((v) => query.get(name)?.split(',').includes(v));
  const node = query.get('node'), link = query.get('link'), a = query.get('a'), b = query.get('b');
  const isThinker = (id: string | null): id is string => id !== null && nodeById.get(id)?.type === 'interlocutor';
  const first = graph.comparisons[0];
  return {
    tab: query.get('tab') === 'compare' ? 'compare' : 'graph',
    selection:
      node && nodeById.has(node) ? { kind: 'node', id: node } : link && graph.edges.some((e) => e.id === link) ? { kind: 'edge', id: link } : null,
    pair: isThinker(a) && isThinker(b) ? [a, b] : [first.a, first.b],
    filters: {
      ...EMPTY_FILTERS,
      lectures: listed('lecture', ['1', '2', '3', '4', '5', '6', '7']).map(Number),
      traditions: listed('tradition', TRADITIONS),
      stances: listed('stance', STANCES),
    },
  };
}

function writeAddress({ tab, selection, pair, filters }: MapState, from: string | null) {
  const query = new URLSearchParams();
  if (tab === 'compare') {
    query.set('tab', tab);
    query.set('a', pair[0]);
    query.set('b', pair[1]);
  } else {
    if (selection) query.set(selection.kind === 'node' ? 'node' : 'link', selection.id);
    if (filters.lectures.length) query.set('lecture', filters.lectures.join());
    if (filters.traditions.length) query.set('tradition', filters.traditions.join());
    if (filters.stances.length) query.set('stance', filters.stances.join());
  }
  if (from) query.set('from', from);
  return query.toString().replace(/%2C/g, ',').replace(/%3A/g, ':');
}

export function ConceptGraph() {
  usePageTitle('Concept Graph — The Reconstruction of Religious Thought in Islam');
  const { theme, toggle: toggleTheme } = useTheme();
  const search = useSearch();
  const [, setLocation] = useLocation();
  const [start] = useState(() => readAddress(search));
  const from = new URLSearchParams(search).get('from');
  const back = wayBack(search);

  const [tab, setTab] = useState(start.tab);
  const [depth, setDepthState] = useState<DepthLevel>(readDepth);
  const setDepth = useCallback((d: DepthLevel) => {
    setDepthState(d);
    try { localStorage.setItem(DEPTH_KEY, d); } catch { /* ignore */ }
  }, []);
  const [filters, setFilters] = useState(start.filters);
  const [selection, setSelection] = useState(start.selection);
  const [pair, setPair] = useState(start.pair);
  const [scope, setScope] = useState<'view' | 'full'>('view');
  const [filtersOpen, setFiltersOpen] = useState(false);

  const view = useMemo(() => filterGraph(filters), [filters]);
  const active = filters.lectures.length + filters.traditions.length + filters.stances.length > 0 || !!filters.query.trim();

  const address = writeAddress({ tab, selection, pair, filters }, from);
  useEffect(() => {
    if (address !== search) setLocation(address ? `/graph?${address}` : '/graph', { replace: true });
  }, [address]); // eslint-disable-line react-hooks/exhaustive-deps

  const exportInput = (): ExportInput => {
    const full = scope === 'full' || !active;
    const v = full ? filterGraph(EMPTY_FILTERS) : view;
    return { nodes: v.nodes, edges: v.edges, comparisons: v.comparisons, allNodes: graph.nodes, depth, scope: full ? 'Full graph' : describeScope(filters) };
  };
  const base = `iqbal-concept-graph-${DEPTH_SLUG[depth]}${scope === 'view' && active ? '-filtered' : ''}`;

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-background">
      <header className="z-10 flex flex-none items-center justify-between gap-2 border-b border-border/40 bg-background/95 px-4 py-3 backdrop-blur">
        <Button variant="ghost" size="sm" asChild className="px-2 font-serif text-muted-foreground hover:text-foreground">
          {back ? (
            <Link href={back.href} data-testid="nav-way-back">
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              <span className="hidden sm:inline">Back to {back.to}</span>
              <span className="sm:hidden">{back.to.replace('the ', '')}</span>
            </Link>
          ) : (
            <Link href="/" data-testid="nav-table-of-contents">
              <ArrowLeft className="mr-1.5 h-4 w-4" />
              <span className="hidden sm:inline">Table of Contents</span>
              <span className="sm:hidden">Contents</span>
            </Link>
          )}
        </Button>
        <h1 className="sr-only md:not-sr-only font-serif text-sm font-medium text-primary">Concept Graph &amp; Interlocutor Map</h1>
        <div className="flex items-center gap-1">
          <div role="tablist" aria-label="View" className="mr-1 flex rounded-lg border border-border p-0.5">
            {(['graph', 'compare'] as const).map((t) => (
              <button key={t} role="tab" type="button" aria-selected={tab === t} data-testid={`tab-${t}`} onClick={() => setTab(t)}
                className={`rounded-md px-2.5 py-1 font-serif text-sm ${tab === t ? 'bg-primary/10 text-primary dark:text-foreground' : 'text-muted-foreground hover:text-foreground'}`}>
                {t === 'graph' ? 'Graph' : 'Compare'}
              </button>
            ))}
          </div>
          <Button variant="ghost" size="icon" className="text-muted-foreground hover:text-foreground" onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'} title={theme === 'dark' ? 'Light mode' : 'Dark mode'}>
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </Button>
        </div>
      </header>

      <main className="flex min-h-0 flex-1 flex-col">
        <div className="flex flex-none flex-wrap items-center gap-x-4 gap-y-2 border-b border-border/40 px-4 py-2.5">
          <DepthDial value={depth} onChange={setDepth} />
          <div className="ml-auto flex flex-wrap items-center gap-2 text-sm">
            {tab === 'graph' && (
              <label className="flex items-center gap-1.5 text-xs text-muted-foreground">
                Export
                <select value={scope} onChange={(e) => setScope(e.target.value as 'view' | 'full')} data-testid="export-scope"
                  className="rounded-md border border-border bg-card px-1.5 py-1 text-xs text-foreground">
                  <option value="view">current view</option>
                  <option value="full">full graph</option>
                </select>
              </label>
            )}
            <Button variant="outline" size="sm" data-testid="export-anki"
              onClick={() => download(`${base}.tsv`, toAnkiTsv(exportInput()), 'text/tab-separated-values')}
              title="Anki deck: tab-separated Front, Back and Tags; import as Basic">
              <Download className="mr-1.5 hidden h-3.5 w-3.5 sm:block" /><span>Anki<span className="hidden sm:inline"> .tsv</span></span>
            </Button>
            <Button variant="outline" size="sm" data-testid="export-obsidian"
              onClick={() => download(`${base}.md`, toObsidianMarkdown(exportInput()), 'text/markdown')}
              title="Obsidian note with YAML frontmatter, wikilinks and Q&A callouts">
              <Download className="mr-1.5 hidden h-3.5 w-3.5 sm:block" /><span>Obsidian<span className="hidden sm:inline"> .md</span></span>
            </Button>
          </div>
        </div>

        {tab === 'graph' ? (
          <div className="relative flex min-h-0 flex-1 flex-col">
            <div className="flex flex-none items-center gap-2 border-b border-border/40 px-4 py-2 sm:hidden">
              <Button variant="outline" size="sm" onClick={() => setFiltersOpen((o) => !o)} aria-expanded={filtersOpen} aria-controls="graph-filters" data-testid="filters-toggle">
                <SlidersHorizontal className="mr-1.5 h-3.5 w-3.5" />Filters{active ? ' (on)' : ''}
              </Button>
              <span className="text-xs text-muted-foreground">{view.nodes.length} nodes · {view.edges.length} links</span>
            </div>
            <div id="graph-filters" className={`${filtersOpen ? 'flex' : 'hidden'} max-h-[50vh] flex-none flex-wrap items-center gap-x-4 gap-y-2 overflow-y-auto border-b border-border/40 px-4 py-2 sm:flex sm:max-h-none sm:overflow-visible`} data-testid="graph-filters">
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Lectures">
                {[1, 2, 3, 4, 5, 6, 7].map((l) => (
                  <Chip key={l} active={filters.lectures.includes(l)} testId={`filter-lecture-${l}`}
                    title={nodeById.get(`lecture-${l}`)?.label}
                    onClick={() => setFilters((f) => ({ ...f, lectures: toggle(f.lectures, l) }))}>{ROMAN[l]}</Chip>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Tradition">
                {TRADITIONS.map((t) => (
                  <Chip key={t} active={filters.traditions.includes(t)} testId={`filter-tradition-${t}`}
                    onClick={() => setFilters((f) => ({ ...f, traditions: toggle(f.traditions, t) }))}>
                    <svg width="9" height="9" aria-hidden="true"><circle cx="4.5" cy="4.5" r="4" className={NODE_CLASS[t]} /></svg>
                    {TRADITION_LABELS[t]}
                  </Chip>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1" role="group" aria-label="Stance">
                {STANCES.map((s) => (
                  <Chip key={s} active={filters.stances.includes(s)} testId={`filter-stance-${s}`} title={STANCE_HINTS[s]}
                    onClick={() => setFilters((f) => ({ ...f, stances: toggle(f.stances, s) }))}>
                    <StanceSwatch stance={s} />{STANCE_LABELS[s]}
                  </Chip>
                ))}
              </div>
              <div className="relative min-w-[12rem] flex-1">
                <Search className="pointer-events-none absolute left-2 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                <input type="search" value={filters.query} placeholder="Search concepts and thinkers…" aria-label="Search the graph"
                  data-testid="graph-search" onChange={(e) => setFilters((f) => ({ ...f, query: e.target.value }))}
                  className="w-full rounded-md border border-border bg-card py-1.5 pl-7 pr-2 text-sm" />
              </div>
              {active && (
                <Button variant="ghost" size="sm" onClick={() => setFilters(EMPTY_FILTERS)} data-testid="filter-reset" className="text-muted-foreground">
                  <X className="mr-1 h-3.5 w-3.5" />Reset
                </Button>
              )}
              <p className="w-full text-xs text-muted-foreground" aria-live="polite" data-testid="graph-count">
                {view.nodes.length} of {graph.nodes.length} nodes · {view.edges.length} of {graph.edges.length} links
                <span className="hidden sm:inline"> · Click a node or link for its explanation at the chosen depth. Dashed links are critiques, dotted ones reframings.</span>
              </p>
            </div>
            <div className="relative min-h-0 flex-1">
              <GraphCanvas view={view} selection={selection} onSelect={setSelection} />
              <DetailDrawer selection={selection} depth={depth} onDepthChange={setDepth} onSelect={setSelection} onClose={() => setSelection(null)} />
            </div>
          </div>
        ) : (
          <div className="min-h-0 flex-1 overflow-y-auto">
            <CompareView a={pair[0]} b={pair[1]} depth={depth} onChange={(a, b) => setPair([a, b])} />
            <p className="mx-auto max-w-5xl px-4 pb-10 text-xs text-muted-foreground">
              Depth: {DEPTH_LEVELS.find((d) => d.id === depth)?.label}. Text inside curly quotation marks is verbatim from the Iqbal Academy Pakistan edition; everything else is a summary.
            </p>
          </div>
        )}
      </main>
    </div>
  );
}
