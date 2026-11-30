const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const typescript = require('typescript');

require.extensions['.ts'] = (module, filename) => {
  const source = fs.readFileSync(filename, 'utf8');
  const { outputText } = typescript.transpileModule(source, {
    compilerOptions: {
      module: typescript.ModuleKind.CommonJS,
      target: typescript.ScriptTarget.ES2020,
      esModuleInterop: true,
    },
  });
  module._compile(outputText, filename);
};

process.env.NEXT_PUBLIC_API_URL = 'http://localhost:3333';
const { setApiToken } = require('../src/services/api/client.ts');
const { SESSION_KEY } = require('../src/services/api/auth-session.ts');
const { createProduct, saveProductChanges } = require('../src/services/api/produtos.service.ts');
const { addProductToCart } = require('../src/services/api/carrinho.service.ts');
const { fetchArtisanOrders, placeOrder } = require('../src/services/api/pedidos.service.ts');
const { fetchArtisanProfile, saveArtisanProfile } = require('../src/services/api/usuarios.service.ts');

let values;

test.beforeEach(() => {
  values = new Map();
  const localStorage = {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, String(value)),
    removeItem: (key) => values.delete(key),
    key: (index) => Array.from(values.keys())[index] ?? null,
    get length() { return values.size; },
  };
  global.localStorage = localStorage;
  global.window = {
    localStorage,
    dispatchEvent: () => true,
    location: { pathname: '/checkout', assign() {} },
  };
  global.fetch = async () => {
    throw new Error('Unexpected API request.');
  };
  values.set(SESSION_KEY, JSON.stringify({
    id: 'buyer-1',
    name: 'Pessoa',
    email: 'pessoa@example.test',
    role: 'buyer',
    expiresAt: Date.now() + 60_000,
  }));
  setApiToken('access-token');
});

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

test('publica produtos pela API com valores numéricos e sem confiar no artisanId do cliente', async () => {
  const requests = [];
  const product = { id: 'product-1', title: 'Vaso', price: 12.5, stock: 2 };
  global.fetch = async (url, init) => {
    requests.push({ url, init });
    return jsonResponse(product, 201);
  };

  const created = await createProduct({
    title: 'Vaso',
    category: 'ceramica',
    technique: 'Modelagem',
    price: '12.50',
    stock: '2',
    weightKg: '1.2',
    lengthCm: '20',
    widthCm: '18',
    heightCm: '12',
    description: 'Feito à mão.',
    mainImage: 'data:image/png;base64,photo',
    additionalImages: [],
  }, 'untrusted-artisan-id');

  const payload = JSON.parse(requests[0].init.body);
  assert.equal(requests[0].url, 'http://localhost:3333/api/produtos');
  assert.equal(requests[0].init.method, 'POST');
  assert.equal(requests[0].init.headers.Authorization, 'Bearer access-token');
  assert.equal(payload.price, 12.5);
  assert.equal(payload.stock, 2);
  assert.equal(payload.artisanId, undefined);
  assert.deepEqual(created, product);
});

test('edita um produto pela API e limpa a marca de medidas estimadas quando elas são corrigidas', async () => {
  let request;
  global.fetch = async (url, init) => {
    request = { url, init };
    return jsonResponse({ id: 'product-1', shippingMeasurementsEstimated: false });
  };

  await saveProductChanges('product-1', {
    title: 'Vaso',
    category: 'ceramica',
    technique: 'Modelagem',
    price: '12.50',
    stock: '2',
    weightKg: '1.5',
    lengthCm: '20',
    widthCm: '18',
    heightCm: '12',
    description: 'Feito à mão.',
    mainImage: 'photo',
    additionalImages: [],
  }, {
    id: 'product-1',
    title: 'Vaso',
    category: 'ceramica',
    technique: 'Modelagem',
    price: 12.5,
    stock: 2,
    weightKg: 1.2,
    lengthCm: 20,
    widthCm: 18,
    heightCm: 12,
    description: 'Feito à mão.',
    mainImage: 'photo',
    additionalImages: [],
    createdAt: new Date().toISOString(),
    artisanCity: 'Recife',
    shippingMeasurementsEstimated: true,
  });

  assert.equal(request.url, 'http://localhost:3333/api/produtos/product-1');
  assert.equal(request.init.method, 'PATCH');
  assert.equal(JSON.parse(request.init.body).shippingEstimated, false);
  assert.equal(JSON.parse(request.init.body).weightKg, 1.5);
});

test('adiciona ao carrinho no servidor e devolve a quantidade persistida', async () => {
  const requests = [];
  let cart = [];
  const product = {
    id: 'product-1',
    title: 'Vaso',
    category: 'ceramica',
    technique: 'Modelagem',
    description: 'Feito à mão.',
    price: 12.5,
    stock: 5,
    weightKg: 1.2,
    lengthCm: 20,
    widthCm: 18,
    heightCm: 12,
    mainImage: 'photo',
    additionalImages: [],
    createdAt: new Date().toISOString(),
    artisanId: 'artisan-1',
    artisanName: 'Artesã',
    artisanCity: 'Recife',
    artisanBio: '',
  };
  global.fetch = async (url, init) => {
    requests.push({ url, init });
    if (url.endsWith('/api/produtos/product-1')) return jsonResponse(product);
    if (url.endsWith('/api/carrinho') && init.method === undefined) return jsonResponse(cart);
    if (url.endsWith('/api/carrinho/product-1') && init.method === 'PUT') {
      const { quantity } = JSON.parse(init.body);
      cart = [{ ...product, artisanId: product.artisanId, quantity }];
      return new Response(null, { status: 204 });
    }
    throw new Error(`Unexpected API request: ${url}`);
  };

  const updatedCart = await addProductToCart(product, {
    id: 'buyer-1',
    name: 'Pessoa',
    email: 'pessoa@example.test',
    role: 'buyer',
  }, 2);

  assert.equal(updatedCart.length, 1);
  assert.equal(updatedCart[0].quantity, 2);
  assert.equal(requests.find(({ init }) => init.method === 'PUT').url, 'http://localhost:3333/api/carrinho/product-1');
  assert.deepEqual(JSON.parse(requests.find(({ init }) => init.method === 'PUT').init.body), { quantity: 2 });
});

test('checkout envia cupom, frete e dados mínimos de pagamento e recebe o pedido persistido', async () => {
  const requests = [];
  const cartItem = {
    id: 'product-1',
    title: 'Vaso',
    artisanName: 'Artesã',
    artisanCity: 'Recife',
    price: 12.5,
    quantity: 2,
    stock: 5,
    weightKg: 1.2,
    lengthCm: 20,
    widthCm: 18,
    heightCm: 12,
    category: 'ceramica',
    mainImage: 'photo',
  };
  const order = {
    id: 'order-1',
    createdAt: new Date().toISOString(),
    items: [{ id: 'product-1', title: 'Vaso', quantity: 2, price: 12.5 }],
    total: 34,
    discount: 2.5,
    shipping: { name: 'PAC', price: 12, deliveryTime: '8 a 12 dias úteis' },
    status: 'Pendente',
    payment: { brand: 'Pix', last4: 'PIX' },
  };
  values.set('origem:coupon:buyer-1', JSON.stringify({ code: 'ARTPOP10' }));
  values.set('origem:shipping-selection:buyer-1', JSON.stringify({
    id: 'PAC',
    name: 'PAC',
    description: 'Entrega econômica',
    price: 12,
    deliveryTime: '8 a 12 dias úteis',
  }));
  global.fetch = async (url, init) => {
    requests.push({ url, init });
    if (url.endsWith('/api/carrinho')) return jsonResponse([cartItem]);
    if (url.endsWith('/api/pedidos/checkout')) return jsonResponse(order, 201);
    throw new Error(`Unexpected API request: ${url}`);
  };

  const createdOrder = await placeOrder({
    token: 'discarded-token',
    brand: 'Pix',
    last4: 'PIX',
    updatedAt: new Date().toISOString(),
  });

  const checkout = requests.find(({ url }) => url.endsWith('/api/pedidos/checkout'));
  assert.deepEqual(JSON.parse(checkout.init.body), {
    couponCode: 'ARTPOP10',
    shipping: { name: 'PAC', price: 12, deliveryTime: '8 a 12 dias úteis' },
    payment: { brand: 'Pix', last4: 'PIX' },
  });
  assert.equal(createdOrder.id, 'order-1');
  assert.equal(values.has('origem:coupon:buyer-1'), false);
  assert.equal(values.has('origem:shipping-selection:buyer-1'), false);
});

test('carrega pedidos de venda pelo endpoint restrito ao artesão', async () => {
  let requestUrl = '';
  global.fetch = async (url) => {
    requestUrl = url;
    return jsonResponse([]);
  };

  assert.deepEqual(await fetchArtisanOrders('artisan-1'), []);
  assert.equal(requestUrl, 'http://localhost:3333/api/pedidos/artesao');
});

test('atualiza o perfil do artesão pela API e mantém a sessão alinhada com o nome salvo', async () => {
  let request;
  global.fetch = async (url, init) => {
    request = { url, init };
    return jsonResponse({ ok: true });
  };

  const profile = await saveArtisanProfile({
    name: 'Nome atualizado',
    email: 'pessoa@example.test',
    phone: '(81) 99999-1234',
    address: 'Rua da Arte',
    addressNumber: '10',
    addressComplement: '',
    city: 'Recife',
    state: 'PE',
    bio: 'Trabalho autoral.',
    avatarImage: 'data:image/jpeg;base64,avatar',
  });

  assert.equal(request.url, 'http://localhost:3333/api/artesoes/perfil');
  assert.equal(request.init.method, 'PATCH');
  assert.deepEqual(JSON.parse(request.init.body), {
    name: 'Nome atualizado',
    city: 'Recife',
    state: 'PE',
    phone: '(81) 99999-1234',
    bio: 'Trabalho autoral.',
    avatarImage: 'data:image/jpeg;base64,avatar',
    address: 'Rua da Arte',
    addressNumber: '10',
    addressComplement: '',
  });
  assert.equal(profile.name, 'Nome atualizado');
  assert.equal(JSON.parse(values.get(SESSION_KEY)).name, 'Nome atualizado');
  const storedProfile = JSON.parse(values.get('origem:artisan-profile:buyer-1'));
  assert.equal('address' in storedProfile, false);
  assert.equal('addressNumber' in storedProfile, false);
  assert.equal('addressComplement' in storedProfile, false);
});

test('recupera endereço persistido do perfil do artesão pela API', async () => {
  global.fetch = async () => jsonResponse({
    name: 'Pessoa',
    email: 'pessoa@example.test',
    phone: '(81) 99999-1234',
    artisan: {
      name: 'Nome atualizado',
      phone: '(81) 99999-1234',
      city: 'Recife',
      state: 'PE',
      address: 'Rua da Arte',
      addressNumber: '10',
      addressComplement: 'Sala 2',
      bio: 'Trabalho autoral.',
      avatarImage: '',
    },
  });

  const profile = await fetchArtisanProfile();
  assert.equal(profile.address, 'Rua da Arte');
  assert.equal(profile.addressNumber, '10');
  assert.equal(profile.addressComplement, 'Sala 2');
  const storedProfile = JSON.parse(values.get('origem:artisan-profile:buyer-1'));
  assert.equal('address' in storedProfile, false);
  assert.equal('addressNumber' in storedProfile, false);
  assert.equal('addressComplement' in storedProfile, false);
});
