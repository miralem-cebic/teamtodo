import { create } from 'zustand';
import { brandId } from '../data/ids';
import type { ID, TaskStatus } from '../data/types';
import { isValidId } from '../data/validate';
import { isRecord, parseStored, readStorage } from '../lib/storage';
import { LANGS, type Lang } from '../i18n/languages';
import { defaultSettings, type CompletedFilter, type DueFilter, type GroupBy, type SortBy, type View, type ViewSettings } from './selectors';

// Settings per browser (not in the shared folder): view, grouping, filters, collapsed sections.

const KEY = 'teamtodo.prefs.v1';
const LEGACY_KEY = 'teamaufgaben.prefs.v1';
const ME_KEY = (workspaceId: string) => `teamtodo.me.${workspaceId}`;
const LEGACY_ME_KEY = (workspaceId: string) => `teamaufgaben.me.${workspaceId}`;

export type Layout = 'list' | 'board' | 'calendar';

/** Color palettes (see styles/themes.css); "standard" is the default look from tokens.css */
export const PALETTES = ['standard', 'blue', 'green', 'pink', 'lavender', 'peach'] as const;
export type Palette = (typeof PALETTES)[number];

export interface Prefs {
  view: View;
  layout: Record<string, Layout>;
  settings: Record<string, Partial<ViewSettings>>;
  collapsed: Record<string, Record<string, boolean>>;
  expanded: Record<ID, boolean>;
  /** Show activity in the history of the detail panel */
  showActivity?: boolean;
  /** Inbox: unread only */
  inboxUnreadOnly?: boolean;
  /** UI language; when unset, the browser language is used */
  language?: Lang;
  /** Color palette; unset means "standard" */
  palette?: Palette;
  /** Browser notifications for assigned tasks and due dates (the browser permission is separate) */
  notifications?: boolean;
}

const fallback: Prefs = { view: { type: 'my' }, layout: {}, settings: {}, collapsed: {}, expanded: {} };

// Stored settings are checked field by field: a value with the wrong shape falls back to its default,
// the valid ones are kept, so a damaged entry cannot stop the app from starting.
const LAYOUTS: readonly Layout[] = ['list', 'board', 'calendar'];
const GROUPS: readonly GroupBy[] = ['section', 'due', 'status', 'assignee', 'project', 'tag', 'none'];
const SORTS: readonly SortBy[] = ['manual', 'due', 'title', 'assignee', 'created'];
const COMPLETED: readonly CompletedFilter[] = ['open', 'all', 'done'];
const DUES: readonly DueFilter[] = ['all', 'overdue', 'today', 'week', 'none'];
const STATUSES: readonly (TaskStatus | 'done')[] = ['todo', 'doing', 'waiting', 'done'];

const oneOf = <T extends string>(list: readonly T[], v: unknown): T | undefined => list.find((x) => x === v);
const flag = (v: unknown): boolean | undefined => (typeof v === 'boolean' ? v : undefined);
const text = (v: unknown): string | undefined => (typeof v === 'string' ? v : undefined);

/** The entries of a stored record whose values pass `item`; the others are left out */
function recordOf<T>(v: unknown, item: (x: unknown) => T | undefined): Record<string, T> {
  if (!isRecord(v)) return {};
  return Object.fromEntries(
    Object.entries(v).flatMap(([key, x]): [string, T][] => {
      const value = item(x);
      return value === undefined ? [] : [[key, value]];
    }),
  );
}

function viewOf(v: unknown): View | undefined {
  if (!isRecord(v)) return undefined;
  const { type, id } = v;
  if (type === 'my' || type === 'inbox' || type === 'templates') return { type };
  if (type === 'project' && isValidId(id)) return { type, id: brandId<'ProjectId'>(id) };
  return undefined;
}

function settingsOf(v: unknown): Partial<ViewSettings> | undefined {
  if (!isRecord(v)) return undefined;
  const out: Partial<ViewSettings> = {};
  const group = oneOf(GROUPS, v['group']);
  if (group) out.group = group;
  const sort = oneOf(SORTS, v['sort']);
  if (sort) out.sort = sort;
  const completed = oneOf(COMPLETED, v['completed']);
  if (completed) out.completed = completed;
  const due = oneOf(DUES, v['due']);
  if (due) out.due = due;
  const status = v['status'];
  if (Array.isArray(status)) out.status = status.flatMap((x) => oneOf(STATUSES, x) ?? []);
  const assignee = text(v['assignee']);
  if (assignee !== undefined) out.assignee = assignee;
  const tag = text(v['tag']);
  if (tag !== undefined) out.tag = tag;
  return out;
}

function parsePrefs(raw: string | null): Prefs {
  const v = parseStored(raw);
  if (!isRecord(v)) return fallback;
  const prefs: Prefs = {
    view: viewOf(v['view']) ?? fallback.view,
    layout: recordOf(v['layout'], (x) => oneOf(LAYOUTS, x)),
    settings: recordOf(v['settings'], settingsOf),
    collapsed: recordOf(v['collapsed'], (x) => (isRecord(x) ? recordOf(x, flag) : undefined)),
    expanded: recordOf(v['expanded'], flag),
  };
  const showActivity = flag(v['showActivity']);
  if (showActivity !== undefined) prefs.showActivity = showActivity;
  const inboxUnreadOnly = flag(v['inboxUnreadOnly']);
  if (inboxUnreadOnly !== undefined) prefs.inboxUnreadOnly = inboxUnreadOnly;
  const notifications = flag(v['notifications']);
  if (notifications !== undefined) prefs.notifications = notifications;
  const language = oneOf(LANGS, v['language']);
  if (language) prefs.language = language;
  const palette = oneOf(PALETTES, v['palette']);
  if (palette) prefs.palette = palette;
  return prefs;
}

export const readPrefs = (): Prefs => parsePrefs(readStorage(KEY, LEGACY_KEY));

export const usePrefs = create<Prefs>()(() => readPrefs());
usePrefs.subscribe((p) => {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* ignore */
  }
});

export const viewKey = (v: View) => (v.type === 'project' ? v.id : v.type);

export function settingsFor(p: Prefs, v: View): ViewSettings {
  return { ...defaultSettings(v), ...(p.settings[viewKey(v)] ?? {}) };
}

export const setView = (view: View) => usePrefs.setState({ view });
export const setLanguage = (language: Lang) => usePrefs.setState({ language });
export const setPalette = (palette: Palette) => usePrefs.setState({ palette });
export const setNotifications = (notifications: boolean) => usePrefs.setState({ notifications });
export const setLayout = (v: View, layout: Layout) => usePrefs.setState((p) => ({ layout: { ...p.layout, [viewKey(v)]: layout } }));
export const patchSettings = (v: View, patch: Partial<ViewSettings>) =>
  usePrefs.setState((p) => ({ settings: { ...p.settings, [viewKey(v)]: { ...settingsFor(p, v), ...patch } } }));

export const collapseKey = (v: View, s: ViewSettings) => `${viewKey(v)}:${s.group}`;
export const toggleCollapsed = (key: string, groupKey: string, value?: boolean) =>
  usePrefs.setState((p) => {
    const c = { ...(p.collapsed[key] ?? {}) };
    c[groupKey] = value ?? !c[groupKey];
    return { collapsed: { ...p.collapsed, [key]: c } };
  });
export const toggleExpanded = (id: ID, value?: boolean) =>
  usePrefs.setState((p) => ({ expanded: { ...p.expanded, [id]: value ?? !p.expanded[id] } }));

export function loadMe(workspaceId: string): ID | null {
  try {
    return readStorage(ME_KEY(workspaceId), LEGACY_ME_KEY(workspaceId));
  } catch {
    return null;
  }
}
export function saveMe(workspaceId: string, id: ID | null) {
  try {
    if (id) localStorage.setItem(ME_KEY(workspaceId), id);
    else localStorage.removeItem(ME_KEY(workspaceId));
  } catch {
    /* ignore */
  }
}
