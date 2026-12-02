// Regression: ISSUE-001 — artisan address fields must persist through the API.
// Found by /qa on 2026-11-29
// Report: ../../../.gstack/tmp/qa-reports/run-20261129T233403Z/qa-report-postgresql-2026-11-29.md

require('dotenv/config');
const assert = require('node:assert/strict');
const test = require('node:test');

let baseUrl = process.env.QA_API_URL ?? '';
let server;
let prisma;

async function request(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const contentType = response.headers.get('content-type') ?? '';
  return {
    status: response.status,
    contentType,
    payload: response.status === 204
      ? null
      : contentType.includes('application/json')
        ? await response.json()
        : await response.text(),
  };
}

test.before(async () => {
  if (baseUrl) return;
  const dbModule = require('../dist/config/database.js');
  prisma = dbModule.prisma;
  try {
    await prisma.$connect();
  } catch {
    prisma = null;
    return;
  }
  const { app } = require('../dist/app.js');
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', () => {
      const address = server.address();
      baseUrl = `http://127.0.0.1:${address.port}`;
      resolve();
    });
  });
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  if (prisma) {
    await prisma.$disconnect();
  }
});

test('artisan address fields persist in the private profile and stay out of public profiles', async (t) => {
  if (!baseUrl) {
    t.skip('PostgreSQL não está disponível e QA_API_URL não foi informada.');
    return;
  }

  const login = await request('/api/auth/login', {
    method: 'POST',
    body: { email: 'ana.lima@email.com', password: '123456' },
  });
  assert.equal(login.status, 200);

  const address = {
    address: 'Rua QA',
    addressNumber: '10',
    addressComplement: 'Sala de teste',
  };
  const save = await request('/api/artesoes/perfil', {
    method: 'PATCH',
    token: login.payload.token,
    body: {
      name: 'QA Artisan',
      city: 'Recife',
      state: 'PE',
      phone: '(81) 99999-0000',
      bio: 'Synthetic QA profile.',
      avatarImage: '',
      ...address,
    },
  });
  assert.equal(save.status, 200);
  assert.deepEqual(
    Object.fromEntries(Object.keys(address).map((field) => [field, save.payload[field]])),
    address,
  );

  const reloaded = await request('/api/usuarios/perfil', { token: login.payload.token });
  assert.equal(reloaded.status, 200);
  assert.deepEqual(
    Object.fromEntries(Object.keys(address).map((field) => [field, reloaded.payload.artisan[field]])),
    address,
  );

  const publicProfile = await request(`/api/artesoes/${encodeURIComponent(reloaded.payload.artisan.id)}`);
  assert.equal(publicProfile.status, 200, `Unexpected public profile response: ${publicProfile.contentType}`);
  assert.ok(Object.keys(address).every((field) => !Object.hasOwn(publicProfile.payload, field)));
});
