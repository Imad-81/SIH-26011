import { RenderMode, TimeOfDay } from './types';

export interface ViewerUrlState {
  city?: string;
  mode?: RenderMode;
  time?: TimeOfDay;
  flood?: number;
  buildingId?: string;
}

const VALID_MODES = new Set<RenderMode>(['height', 'type', 'quality', 'xray', 'solar', 'flood']);
const VALID_TIMES = new Set<TimeOfDay>(['dawn', 'day', 'dusk', 'night']);

export function parseViewerUrlState(search: string): ViewerUrlState {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const state: ViewerUrlState = {};

  const city = params.get('city')?.trim().toLowerCase();
  if (city && /^[a-z0-9_-]{2,40}$/.test(city)) {
    state.city = city;
  }

  const mode = params.get('mode')?.trim().toLowerCase() as RenderMode | undefined;
  if (mode && VALID_MODES.has(mode)) {
    state.mode = mode;
  }

  const time = params.get('time')?.trim().toLowerCase() as TimeOfDay | undefined;
  if (time && VALID_TIMES.has(time)) {
    state.time = time;
  }

  const floodRaw = params.get('flood');
  if (floodRaw !== null && floodRaw.trim() !== '') {
    const parsed = Number(floodRaw);
    if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 50) {
      state.flood = Math.round(parsed * 10) / 10;
    }
  }

  const buildingId = params.get('building')?.trim();
  if (buildingId && buildingId.length <= 80) {
    state.buildingId = buildingId;
  }

  return state;
}

export function serializeViewerUrlState(state: ViewerUrlState): string {
  const params = new URLSearchParams();

  if (state.city) params.set('city', state.city);
  if (state.mode && state.mode !== 'height') params.set('mode', state.mode);
  if (state.time && state.time !== 'night') params.set('time', state.time);
  if (typeof state.flood === 'number' && state.flood > 0) {
    params.set('flood', state.flood.toFixed(1));
  }
  if (state.buildingId) params.set('building', state.buildingId);

  const query = params.toString();
  return query ? `?${query}` : '';
}

export function buildShareableViewerUrl(baseOriginAndPath: string, state: ViewerUrlState): string {
  const cleanBase = baseOriginAndPath.split('?')[0];
  return `${cleanBase}${serializeViewerUrlState(state)}`;
}
