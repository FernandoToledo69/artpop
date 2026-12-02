const test = require('node:test');
const assert = require('node:assert/strict');

const { calculateCouponDiscount } = require('../dist/config/coupons.js');
const { cacheClient } = require('../dist/cache/redis.client.js');
const { authService } = require('../dist/services/auth.service.js');
const { usuariosRepository } = require('../dist/repositories/usuarios.repository.js');

test('calculateCouponDiscount aplica descontos válidos e ignora códigos inválidos', () => {
  assert.equal(calculateCouponDiscount(100, 'ARTPOP10'), 10);
  assert.equal(calculateCouponDiscount(200, 'cultura25'), 50);
  assert.equal(calculateCouponDiscount(100, 'INVALIDO'), 0);
  assert.equal(calculateCouponDiscount(100, undefined), 0);
});

test('authService.login bloqueia temporariamente após 5 tentativas inválidas', async () => {
  await cacheClient.clear();
  const originalFind = usuariosRepository.findByEmailWithArtisan;
  usuariosRepository.findByEmailWithArtisan = async () => null;

  try {
    for (let i = 0; i < 5; i += 1) {
      await assert.rejects(
        () => authService.login('lockout@example.com', 'errada'),
        (err) => err.statusCode === 401,
      );
    }

    await assert.rejects(
      () => authService.login('lockout@example.com', 'errada'),
      (err) => err.statusCode === 429,
    );
  } finally {
    usuariosRepository.findByEmailWithArtisan = originalFind;
    await cacheClient.clear();
  }
});
