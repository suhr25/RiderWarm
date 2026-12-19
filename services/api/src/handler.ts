import type { APIGatewayProxyEventV2, APIGatewayProxyStructuredResultV2 } from 'aws-lambda';
import { createHash, randomUUID } from 'node:crypto';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import {
  DynamoDBDocumentClient,
  GetCommand,
  QueryCommand,
  ScanCommand,
  PutCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb';
import {
  S3Client,
  PutObjectCommand,
  HeadObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import geohash from 'ngeohash';
import { assert, coordinates, haversine, nearbyCells, text, HttpError, states } from './domain';
const db = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
    marshallOptions: { removeUndefinedValues: true },
  }),
  s3 = new S3Client({ requestChecksumCalculation: 'WHEN_REQUIRED' });
const TableName = process.env.TABLE_NAME!,
  Bucket = process.env.PHOTO_BUCKET!;
type Item = Record<string, any>;
function publicSpot(item: Item) {
  const { PK, SK, GSI1PK, GSI1SK, token, photo_key, location_stamp, rating_sum, ...rest } = item;
  const osmType =
    item.osm_type ||
    (PK.startsWith('SHELTER#osm-way-')
      ? 'way'
      : PK.startsWith('SHELTER#osm-relation-')
        ? 'relation'
        : 'node');
  return {
    ...rest,
    ...(item.source === 'osm'
      ? {
          osm_type: osmType,
          coordinate_kind: osmType === 'node' ? 'osm_node' : 'osm_center',
          osm_url: `https://www.openstreetmap.org/${osmType}/${item.osm_id}`,
        }
      : {}),
    id: PK.replace('SHELTER#', ''),
    rating_avg: item.rating_count ? item.rating_sum / item.rating_count : 0,
  };
}
function device(event: APIGatewayProxyEventV2) {
  const raw = event.headers.authorization?.replace(/^Bearer /, '');
  assert(
    raw && /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(raw),
    'A valid anonymous device token is required',
    401,
  );
  return createHash('sha256').update(raw).digest('hex');
}
async function getSpot(id: string) {
  assert(/^[a-zA-Z0-9_-]{1,100}$/.test(id), 'Invalid shelter ID');
  const result = await db.send(
    new GetCommand({ TableName, Key: { PK: `SHELTER#${id}`, SK: 'META' } }),
  );
  assert(result.Item, 'Shelter not found', 404);
  return result.Item;
}
function parseBody(event: APIGatewayProxyEventV2) {
  assert(!event.isBase64Encoded, 'Expected JSON');
  assert((event.body?.length || 0) <= 16384, 'Request too large', 413);
  try {
    const body = JSON.parse(event.body || '{}');
    assert(body && typeof body === 'object' && !Array.isArray(body), 'Expected a JSON object');
    return body as Item;
  } catch (e) {
    if (e instanceof HttpError) throw e;
    throw new HttpError(400, 'Invalid JSON');
  }
}
async function nearby(event: APIGatewayProxyEventV2) {
  const q = event.queryStringParameters || {};
  assert(q.lat !== undefined && q.lng !== undefined, 'Latitude and longitude are required');
  const p = coordinates(Number(q.lat), Number(q.lng));
  const limit = Number(q.limit || 20);
  const offset = Number(q.offset || 0);
  assert(Number.isInteger(limit) && limit >= 1 && limit <= 50, 'limit must be between 1 and 50');
  assert(Number.isInteger(offset) && offset >= 0 && offset <= 10000, 'Invalid result offset');
  const categories: Record<string, string[]> = {
    tea: ['tea_stall', 'dhaba', 'restaurant', 'cafe', 'fast_food'],
    fuel: ['petrol_pump'],
    worship: ['gurudwara'],
    shelter: ['rest_point', 'railway', 'other'],
  };
  const category = q.category || 'all';
  assert(category === 'all' || Object.hasOwn(categories, category), 'Invalid category');
  const groups = await Promise.all(
    nearbyCells(p.lat, p.lng).map(async (cell) => {
      const items: Item[] = [];
      let last: Record<string, any> | undefined;
      do {
        const result = await db.send(
          new QueryCommand({
            TableName,
            IndexName: 'GSI1',
            KeyConditionExpression: 'GSI1PK = :cell',
            ExpressionAttributeValues: { ':cell': cell },
            ExclusiveStartKey: last,
          }),
        );
        items.push(...(result.Items || []));
        last = result.LastEvaluatedKey;
      } while (last);
      return items;
    }),
  );
  const unique = new Map(groups.flat().map((item) => [item.PK, item]));
  const matches = [...unique.values()]
    .map((item) => ({ item, distance: haversine(p, { lat: item.lat, lng: item.lng }) }))
    .filter((s) => s.distance <= 3000)
    .filter((s) => category === 'all' || categories[category].includes(s.item.type))
    .sort((a, b) => a.distance - b.distance || String(a.item.PK).localeCompare(String(b.item.PK)));
  const shelters = matches.slice(offset, offset + limit).map(({ item, distance }) => ({
    ...publicSpot(item),
    distance_m: Math.round(distance),
    walking_seconds: Math.ceil(distance / 1.4),
    navigation_url: `https://www.google.com/maps/dir/?api=1&destination=${item.lat},${item.lng}&travelmode=driving`,
  }));
  return {
    shelters,
    total: matches.length,
    next_offset: offset + limit < matches.length ? offset + limit : null,
    radius_m: 3000,
  };
}
async function coverage() {
  const counts = new Map<string, number>();
  let last: Record<string, any> | undefined;
  do {
    const result = await db.send(
      new ScanCommand({
        TableName,
        FilterExpression: 'SK = :meta',
        ProjectionExpression: '#state',
        ExpressionAttributeNames: { '#state': 'state' },
        ExpressionAttributeValues: { ':meta': 'META' },
        ExclusiveStartKey: last,
        ConsistentRead: true,
      }),
    );
    for (const item of result.Items || []) {
      const state = item.state || 'Unassigned';
      counts.set(state, (counts.get(state) || 0) + 1);
    }
    last = result.LastEvaluatedKey;
  } while (last);
  return {
    total: [...counts.values()].reduce((a, b) => a + b, 0),
    states: [...counts]
      .map(([state, count]) => ({ state, count }))
      .sort((a, b) => b.count - a.count),
    updated_at: new Date().toISOString(),
  };
}
async function presign(body: Item, token: string) {
  assert(
    process.env.PHOTO_BUCKET && process.env.PHOTO_DOMAIN,
    'Photo contributions are temporarily unavailable',
    503,
  );
  assert(
    ['image/jpeg', 'image/png', 'image/webp'].includes(body.content_type),
    'Unsupported image type',
  );
  assert(
    Number.isInteger(body.size) && body.size > 0 && body.size <= 8 * 1024 * 1024,
    'Photo must be at most 8 MB',
  );
  const extension = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' } as Item)[
    body.content_type
  ];
  const key = `contributions/${token}/${randomUUID()}.${extension}`;
  const command = new PutObjectCommand({
    Bucket,
    Key: key,
    ContentType: body.content_type,
    ContentLength: body.size,
  });
  return { photo_key: key, url: await getSignedUrl(s3, command, { expiresIn: 300 }) };
}
async function createShelter(body: Item, token: string) {
  assert(
    process.env.PHOTO_BUCKET && process.env.PHOTO_DOMAIN,
    'Photo contributions are temporarily unavailable',
    503,
  );
  const p = coordinates(body.lat, body.lng);
  const name = text(body.name, 'name', 120, true),
    name_hi = text(body.name_hi, 'name_hi', 120),
    description = text(body.description, 'description', 500);
  assert(
    ['tea_stall', 'petrol_pump', 'gurudwara', 'dhaba', 'rest_point', 'other'].includes(body.type),
    'Invalid shelter type',
  );
  assert(states.includes(body.state), 'Select a valid Indian state or union territory');
  assert(
    typeof body.timestamp === 'number' && Math.abs(Date.now() - body.timestamp) < 120000,
    'Location stamp must be less than two minutes old',
  );
  assert(
    typeof body.accuracy === 'number' && body.accuracy >= 0 && body.accuracy <= 200,
    'Capture a location accurate to within 200 metres',
  );
  assert(
    typeof body.photo_key === 'string' &&
      new RegExp(`^contributions/${token}/[0-9a-f-]{36}\\.(jpg|png|webp)$`).test(body.photo_key),
    'Upload a photo using this device first',
  );
  let head;
  try {
    head = await s3.send(new HeadObjectCommand({ Bucket, Key: body.photo_key }));
  } catch {
    throw new HttpError(400, 'Photo upload not found');
  }
  assert(
    head.ContentLength &&
      head.ContentLength <= 8 * 1024 * 1024 &&
      ['image/jpeg', 'image/png', 'image/webp'].includes(head.ContentType || ''),
    'Invalid uploaded photo',
  );
  assert(
    head.LastModified && Date.now() - head.LastModified.getTime() < 600000,
    'Photo upload has expired',
  );
  const object = await s3.send(
    new GetObjectCommand({ Bucket, Key: body.photo_key, Range: 'bytes=0-15' }),
  );
  const bytes = await object.Body?.transformToByteArray();
  assert(bytes, 'Photo could not be read');
  const jpg = bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255,
    png = Buffer.from(bytes.slice(0, 8)).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])),
    webp =
      Buffer.from(bytes.slice(0, 4)).toString() === 'RIFF' &&
      Buffer.from(bytes.slice(8, 12)).toString() === 'WEBP';
  assert(
    (head.ContentType === 'image/jpeg' && jpg) ||
      (head.ContentType === 'image/png' && png) ||
      (head.ContentType === 'image/webp' && webp),
    'Photo does not match its image type',
  );
  const id = randomUUID(),
    hash = geohash.encode(p.lat, p.lng, 7),
    now = new Date().toISOString();
  const item = {
    PK: `SHELTER#${id}`,
    SK: 'META',
    GSI1PK: hash.slice(0, 5),
    GSI1SK: hash,
    source: 'community',
    ...p,
    name_en: name,
    name_hi,
    type: body.type,
    description,
    state: body.state,
    verified: false,
    rating_sum: 0,
    rating_avg: 0,
    rating_count: 0,
    photo_key: body.photo_key,
    photo_url: `https://${process.env.PHOTO_DOMAIN}/${body.photo_key}`,
    created_at: now,
    location_stamp: { ...p, accuracy: body.accuracy, timestamp: body.timestamp },
    token,
  };
  await db.send(
    new TransactWriteCommand({
      TransactItems: [
        { Put: { TableName, Item: item, ConditionExpression: 'attribute_not_exists(PK)' } },
        {
          Put: {
            TableName,
            Item: { PK: `PHOTO#${body.photo_key}`, SK: 'CLAIM', shelter_id: id },
            ConditionExpression: 'attribute_not_exists(PK)',
          },
        },
      ],
    }),
  );
  return publicSpot(item);
}
async function rate(id: string, body: Item, token: string) {
  const values: Item = { good: 3, okay: 2, bad: 1 };
  assert(Object.hasOwn(values, body.rating), 'Rating must be good, okay, or bad');
  const comment = text(body.comment, 'comment', 280),
    PK = `SHELTER#${id}`,
    now = new Date().toISOString();
  const visited = await db.send(new GetCommand({ TableName, Key: { PK, SK: `VISITED#${token}` } }));
  assert(visited.Item, 'Record your visit before rating', 409);
  await db.send(
    new TransactWriteCommand({
      TransactItems: [
        {
          Put: {
            TableName,
            Item: { PK, SK: `RATED#${token}`, created_at: now },
            ConditionExpression: 'attribute_not_exists(PK)',
          },
        },
        {
          Put: {
            TableName,
            Item: {
              PK,
              SK: `RATING#${now}#${randomUUID()}`,
              rating: body.rating,
              token,
              comment,
              created_at: now,
            },
          },
        },
        {
          Update: {
            TableName,
            Key: { PK, SK: 'META' },
            UpdateExpression:
              'SET rating_sum = if_not_exists(rating_sum, :zero) + :score, rating_count = if_not_exists(rating_count, :zero) + :one REMOVE rating_avg',
            ConditionExpression: 'attribute_exists(PK)',
            ExpressionAttributeValues: { ':zero': 0, ':score': values[body.rating], ':one': 1 },
          },
        },
      ],
    }),
  );
  return { saved: true };
}
export async function handler(
  event: APIGatewayProxyEventV2,
): Promise<APIGatewayProxyStructuredResultV2> {
  const start = Date.now();
  const requestId = event.requestContext.requestId;
  let statusCode = 200;
  let result: unknown;
  try {
    const method = event.requestContext.http.method,
      path = event.rawPath;
    if (method === 'GET' && path === '/shelters/nearby') result = await nearby(event);
    else if (method === 'GET' && path === '/status')
      result = {
        photo_uploads: Boolean(process.env.PHOTO_BUCKET && process.env.PHOTO_DOMAIN),
        data_source: 'dynamodb',
      };
    else if (method === 'GET' && path === '/coverage') result = await coverage();
    else if (method === 'GET' && /^\/shelters\/[^/]+$/.test(path)) {
      const item = await getSpot(path.split('/')[2]);
      const comments = await db.send(
        new QueryCommand({
          TableName,
          KeyConditionExpression: 'PK = :pk AND begins_with(SK, :prefix)',
          ExpressionAttributeValues: { ':pk': item.PK, ':prefix': 'RATING#' },
          ScanIndexForward: false,
          Limit: 10,
        }),
      );
      result = {
        ...publicSpot(item),
        comments: (comments.Items || [])
          .filter((c) => c.comment)
          .map((c) => ({ rating: c.rating, comment: c.comment, created_at: c.created_at })),
      };
    } else if (method === 'POST') {
      const token = device(event),
        body = parseBody(event);
      if (path === '/uploads/presign') result = await presign(body, token);
      else if (path === '/shelters') {
        result = await createShelter(body, token);
        statusCode = 201;
      } else {
        const match = path.match(/^\/shelters\/([^/]+)\/(visits|ratings)$/);
        assert(match, 'Route not found', 404);
        const id = match[1];
        await getSpot(id);
        if (match[2] === 'ratings') result = await rate(id, body, token);
        else {
          const PK = `SHELTER#${id}`,
            now = new Date().toISOString();
          await db.send(
            new TransactWriteCommand({
              TransactItems: [
                {
                  Put: {
                    TableName,
                    Item: { PK, SK: `VISIT#${now}#${randomUUID()}`, token, created_at: now },
                  },
                },
                { Put: { TableName, Item: { PK, SK: `VISITED#${token}`, created_at: now } } },
              ],
            }),
          );
          result = { saved: true };
        }
      }
    } else throw new HttpError(404, 'Route not found');
  } catch (error) {
    if (error instanceof HttpError) {
      statusCode = error.status;
      result = { error: error.message };
    } else if ((error as Error).name === 'TransactionCanceledException') {
      statusCode = 409;
      result = { error: 'This contribution has already been recorded or the shelter changed.' };
    } else {
      statusCode = 500;
      result = { error: 'Unable to complete request' };
      console.error(JSON.stringify({ level: 'error', requestId, error: (error as Error).name }));
    }
  }
  console.log(
    JSON.stringify({
      level: 'info',
      requestId,
      method: event.requestContext.http.method,
      path: event.rawPath,
      statusCode,
      duration_ms: Date.now() - start,
    }),
  );
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
    },
    body: JSON.stringify(result),
  };
}
