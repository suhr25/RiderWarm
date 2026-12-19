export type Position = { lat: number; lng: number; accuracy: number; timestamp: number };
export type Shelter = {
  id: string;
  lat: number;
  lng: number;
  name_en: string;
  name_hi?: string;
  type: string;
  source: 'osm' | 'community';
  osm_id?: number;
  osm_type?: 'node' | 'way' | 'relation';
  osm_url?: string;
  coordinate_kind?: 'osm_node' | 'osm_center';
  opening_hours?: string;
  address?: string;
  description?: string;
  photo_url?: string;
  rating_avg: number;
  rating_count: number;
  distance_m?: number;
  walking_seconds?: number;
  navigation_url?: string;
  comments?: { rating: string; comment: string; created_at: string }[];
};
export type NearbyResponse = {
  shelters: Shelter[];
  total: number;
  next_offset: number | null;
  radius_m: number;
};
export const API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/$/, '');
export class ApiError extends Error {
  constructor(public status: number) {
    super(`api-${status}`);
  }
}
function token() {
  let t = localStorage.getItem('riderwarm-device');
  if (!t) {
    t = crypto.randomUUID();
    localStorage.setItem('riderwarm-device', t);
  }
  return t;
}
export async function request<T>(path: string, body?: unknown): Promise<T> {
  if (!API) throw new Error('unconfigured');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(API + path, {
      method: body ? 'POST' : 'GET',
      headers: {
        'Content-Type': 'application/json',
        ...(body ? { Authorization: `Bearer ${token()}` } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: controller.signal,
      cache: 'no-store',
    });
    if (!response.ok) throw new ApiError(response.status);
    return await response.json();
  } finally {
    clearTimeout(timer);
  }
}
export const types = [
  'tea_stall',
  'petrol_pump',
  'gurudwara',
  'dhaba',
  'rest_point',
  'other',
] as const;
