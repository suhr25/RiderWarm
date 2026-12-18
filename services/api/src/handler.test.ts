// Synthetic fixtures exist only in tests. They are never bundled as application data.
import { test, mock, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import {
  DynamoDBDocumentClient,
  QueryCommand,
  GetCommand,
  TransactWriteCommand,
} from '@aws-sdk/lib-dynamodb';
import type { APIGatewayProxyEventV2 } from 'aws-lambda';
async function handler(input: APIGatewayProxyEventV2) {
  process.env.PHOTO_BUCKET ||= 'riderwarm-test-only';
  return (await import('./handler.js')).handler(input);
}
test('photo presign requires no unsent cache header or empty-body checksum', async () => {
  const original = {
    key: process.env.AWS_ACCESS_KEY_ID,
    secret: process.env.AWS_SECRET_ACCESS_KEY,
    region: process.env.AWS_REGION,
    domain: process.env.PHOTO_DOMAIN,
  };
  process.env.AWS_ACCESS_KEY_ID = 'test-only';
  process.env.AWS_SECRET_ACCESS_KEY = 'test-only';
  process.env.AWS_REGION = 'ap-south-1';
  process.env.PHOTO_DOMAIN = 'photos.test-only.invalid';
  try {
    const result = await handler(
      event('POST', '/uploads/presign', { content_type: 'image/jpeg', size: 123 }),
    );
    assert.equal(result.statusCode, 200);
    const url = new URL(parsed(result).url);
    assert.equal(url.searchParams.get('X-Amz-SignedHeaders')?.includes('cache-control'), false);
    assert.equal(url.searchParams.has('x-amz-checksum-crc32'), false);
    assert.equal(url.searchParams.get('X-Amz-Expires'), '300');
  } finally {
    for (const [key, value] of Object.entries({
      AWS_ACCESS_KEY_ID: original.key,
      AWS_SECRET_ACCESS_KEY: original.secret,
      AWS_REGION: original.region,
      PHOTO_DOMAIN: original.domain,
    })) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
});
const token = '12345678-1234-4123-8123-123456789abc';
test('unavailable photo delivery is exposed and rejects contributions before writing', async () => {
  const original = process.env.PHOTO_DOMAIN;
  delete process.env.PHOTO_DOMAIN;
  try {
    const response = await handler(event('GET', '/status'));
    assert.equal(parsed(response).photo_uploads, false);
    assert.equal(
      (await handler(event('POST', '/uploads/presign', { content_type: 'image/jpeg', size: 123 })))
        .statusCode,
      503,
    );
    assert.equal((await handler(event('POST', '/shelters', {}))).statusCode, 503);
  } finally {
    if (original === undefined) delete process.env.PHOTO_DOMAIN;
    else process.env.PHOTO_DOMAIN = original;
  }
});
function event(
  method: string,
  path: string,
  body?: unknown,
  query?: Record<string, string>,
): APIGatewayProxyEventV2 {
  return {
    version: '2.0',
    routeKey: `${method} /{proxy+}`,
    rawPath: path,
    rawQueryString: '',
    headers: { authorization: `Bearer ${token}` },
    queryStringParameters: query,
    body: body ? JSON.stringify(body) : undefined,
    isBase64Encoded: false,
    requestContext: {
      requestId: 'test-only',
      accountId: 'test',
      apiId: 'test',
      domainName: 'test',
      domainPrefix: 'test',
      routeKey: 'test',
      stage: 'test',
      time: 'test',
      timeEpoch: 0,
      http: { method, path, protocol: 'HTTP/1.1', sourceIp: '127.0.0.1', userAgent: 'test' },
    },
  };
}
const parsed = (r: any) => JSON.parse(r.body);
afterEach(() => mock.restoreAll());
test('category search finds matching places beyond the first unfiltered results', async () => {
  mock.method(DynamoDBDocumentClient.prototype, 'send', async () => ({
    Items: [
      ...[1, 2, 3].map((n) => ({
        PK: `SHELTER#test-fuel-${n}`,
        SK: 'META',
        lat: 28.6139 + n / 10000,
        lng: 77.209,
        type: 'petrol_pump',
        rating_count: 0,
      })),
      {
        PK: 'SHELTER#test-tea',
        SK: 'META',
        lat: 28.615,
        lng: 77.209,
        type: 'tea_stall',
        rating_count: 0,
      },
    ],
  }));
  const response = await handler(
    event('GET', '/shelters/nearby', undefined, {
      lat: '28.6139',
      lng: '77.209',
      limit: '3',
      category: 'tea',
    }),
  );
  assert.equal(response.statusCode, 200);
  assert.deepEqual(
    parsed(response).shelters.map((s: any) => s.id),
    ['test-tea'],
  );
  assert.equal(
    (
      await handler(
        event('GET', '/shelters/nearby', undefined, {
          lat: '28.6139',
          lng: '77.209',
          category: 'invalid',
        }),
      )
    ).statusCode,
    400,
  );
});
test('nearby deduplicates cells, excludes distant results, computes real distance, and hides tokens', async () => {
  mock.method(DynamoDBDocumentClient.prototype, 'send', async (command: any) => {
    assert.ok(command instanceof QueryCommand);
    return {
      Items: [
        {
          PK: 'SHELTER#test-only',
          SK: 'META',
          name_en: 'TEST FIXTURE',
          lat: 28.614,
          lng: 77.209,
          rating_sum: 5,
          rating_count: 2,
          token: 'private',
          source: 'osm',
        },
        { PK: 'SHELTER#far-only', SK: 'META', lat: 30, lng: 77, rating_count: 0 },
      ],
    };
  });
  const result = await handler(
    event('GET', '/shelters/nearby', undefined, { lat: '28.6139', lng: '77.209', limit: '3' }),
  );
  assert.equal(result.statusCode, 200);
  const list = parsed(result).shelters;
  assert.equal(list.length, 1);
  assert.equal(list[0].distance_m, 11);
  assert.equal(list[0].rating_avg, 2.5);
  assert.equal(list[0].token, undefined);
  assert.match(list[0].navigation_url, /travelmode=driving/);
});
test('bad coordinates and unauthenticated writes never touch the database', async () => {
  const send = mock.method(DynamoDBDocumentClient.prototype, 'send', async () => {
    throw new Error('should not run');
  });
  assert.equal(
    (await handler(event('GET', '/shelters/nearby', undefined, { lat: 'NaN', lng: '77' })))
      .statusCode,
    400,
  );
  const e = event('POST', '/shelters', {});
  e.headers = {};
  assert.equal((await handler(e)).statusCode, 401);
  assert.equal(send.mock.callCount(), 0);
});
test('rating requires a visit and aggregates with an atomic duplicate guard', async () => {
  let transaction: any;
  mock.method(DynamoDBDocumentClient.prototype, 'send', async (command: any) => {
    if (command instanceof GetCommand)
      return { Item: { PK: 'SHELTER#fixture', SK: command.input.Key!.SK } };
    assert.ok(command instanceof TransactWriteCommand);
    transaction = command.input;
    return {};
  });
  const result = await handler(
    event('POST', '/shelters/fixture/ratings', { rating: 'good', comment: 'Test fixture comment' }),
  );
  assert.equal(result.statusCode, 200);
  assert.equal(transaction.TransactItems.length, 3);
  assert.equal(transaction.TransactItems[0].Put.ConditionExpression, 'attribute_not_exists(PK)');
  assert.equal(transaction.TransactItems[2].Update.ExpressionAttributeValues[':score'], 3);
});
test('coverage paginates live records and does not use seed totals', async () => {
  let calls = 0;
  mock.method(DynamoDBDocumentClient.prototype, 'send', async () =>
    ++calls === 1
      ? {
          Items: [{ state: 'Delhi' }, { state: 'Delhi' }],
          LastEvaluatedKey: { PK: 'cursor', SK: 'META' },
        }
      : { Items: [{ state: 'Haryana' }] },
  );
  const result = parsed(await handler(event('GET', '/coverage')));
  assert.equal(result.total, 3);
  assert.deepEqual(result.states, [
    { state: 'Delhi', count: 2 },
    { state: 'Haryana', count: 1 },
  ]);
  assert.equal(calls, 2);
});
