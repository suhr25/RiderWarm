import geohash from 'ngeohash';
export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}
export function assert(condition: unknown, message: string, status = 400): asserts condition {
  if (!condition) throw new HttpError(status, message);
}
export function coordinates(lat: unknown, lng: unknown) {
  assert(
    typeof lat === 'number' && Number.isFinite(lat) && lat >= 6 && lat <= 38,
    'Latitude must be within India’s supported bounds',
  );
  assert(
    typeof lng === 'number' && Number.isFinite(lng) && lng >= 68 && lng <= 98,
    'Longitude must be within India’s supported bounds',
  );
  return { lat, lng };
}
export function haversine(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180;
  const dlat = (b.lat - a.lat) * r,
    dlng = (b.lng - a.lng) * r;
  const h =
    Math.sin(dlat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dlng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}
export function nearbyCells(lat: number, lng: number) {
  const cell = geohash.encode(lat, lng, 5);
  return [cell, ...geohash.neighbors(cell)];
}
export function text(value: unknown, label: string, max: number, required = false) {
  assert(value === undefined || typeof value === 'string', `${label} must be text`);
  const result = String(value || '').trim();
  assert(
    result.length <= max && (!required || result.length > 0),
    `${label} is required and must be at most ${max} characters`,
  );
  assert(!/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(result), 'Invalid control characters');
  return result;
}
export const states = [
  'Andaman and Nicobar Islands',
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chandigarh',
  'Chhattisgarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jammu and Kashmir',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Ladakh',
  'Lakshadweep',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Puducherry',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
];
