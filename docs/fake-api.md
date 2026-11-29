# Fake API do artpop

## 1. Objetivo

A Fake API é o modo local do frontend quando `NEXT_PUBLIC_API_URL` não está configurada. Com a variável definida, os services usam os endpoints reais para os fluxos já integrados; alguns recursos ainda usam `localStorage`, mocks ou cálculos locais.

A implementação está em `frontend/src/services/api/`.

> Esta camada é adequada para prototipação e demonstração local. Não deve ser usada para armazenar dados reais de usuários, pagamentos ou pedidos em produção.

## 2. Princípios atuais

- Os componentes consomem services, não acessam diretamente os mocks de produtos quando existe um service equivalente.
- No modo local, o catálogo combina `demoProducts` com produtos publicados no navegador.
- No modo local, os dados persistidos pertencem ao navegador e não são compartilhados entre usuários ou dispositivos.
- Eventos customizados, como `cart-updated` e `auth-updated`, atualizam componentes que dependem de carrinho ou sessão.
- Com a API configurada, o backend é a fonte de verdade para catálogo, anúncios, estoque, carrinho, pedidos e curadoria.

## 3. Persistência local

| Chave | Service | Conteúdo |
| --- | --- | --- |
| `origem:products` | `produtos.service.ts` | Produtos publicados ou alterações locais de estoque |
| `origem:cart` | `carrinho.service.ts` | Itens do carrinho |
| `origem:shipping-selection` | `carrinho.service.ts` | Opção de frete selecionada |
| `origem:artisan-profile` | `usuarios.service.ts` | Perfil local do artesão |
| `origem:favorites` | `favoritos.service.ts` | IDs das obras aplaudidas |
| `origem:accounts` | `auth.service.ts` | Contas da Fake API |
| `origem:session` | `auth.service.ts` | Sessão atual do usuário |
| `origem:login-attempts` | `auth.service.ts` | Contagem e bloqueio temporário de tentativas |
| `origem:payment-profile` | `pedidos.service.ts` | Token, bandeira e últimos dígitos do cartão |
| `origem:orders` | `pedidos.service.ts` | Pedidos criados localmente |

## 4. Domínios e contratos

### 4.1 Produtos e catálogo

Service: `produtos.service.ts`

Operações atuais:

- `readProducts()` lê produtos publicados localmente.
- `readCatalogProducts()` combina mocks e produtos locais, evitando duplicação por ID.
- `createProduct(draft)` cria uma obra com `crypto.randomUUID()`.
- `updateProduct(productId, updates)` atualiza uma obra.
- `updateProductStock(productId, stock)` atualiza estoque.

Contrato resumido:

```ts
interface Product {
  id: string;
  title: string;
  category: 'ceramica' | 'madeira' | 'textil' | 'joalheria' | 'outros' | '';
  technique: string;
  price: number;
  stock: number;
  weightKg: number;
  lengthCm: number;
  widthCm: number;
  heightCm: number;
  description: string;
  mainImage: string;
  additionalImages: string[];
  createdAt: string;
  artisanCity: string;
  artisanName?: string;
  artisanBio?: string;
}
```

Produtos mockados sem imagem recebem uma imagem de catálogo no frontend. No backend, as imagens devem ser armazenadas em um serviço de objetos ou CDN, e o banco deve guardar apenas as URLs e metadados.

### 4.2 Artesãos e recomendações

Services:

- `artesoes.service.ts`
- `recomendacoes.services.ts`

Operações atuais:

- `readArtisans()` agrupa produtos por artesão ou município.
- `readArtisanById(id)` consulta o perfil público e suas obras.
- `readRelatedProducts(product, limit)` retorna produtos relacionados por categoria e técnica.

No modo local, o perfil é derivado de mocks, produtos e perfil local. Com a API configurada, a listagem e o relacionamento entre artesão e produto usam IDs persistidos pelo backend.

### 4.3 Autenticação

Service: `auth.service.ts`

Operações atuais:

- `register(name, email, password, phone, cpf, role)` valida e cria uma conta.
- `login(email, password)` valida credenciais e cria uma sessão.
- `getCurrentUser()` lê a sessão atual.
- `logout()` remove a sessão e limpa dados temporários de compra.

Papéis disponíveis:

```ts
type UserRole = 'buyer' | 'artisan' | 'admin';
```

Medidas presentes no protótipo:

- Hash SHA-256 da senha usando Web Crypto.
- Validação de CPF e telefone.
- CPF armazenado como hash e últimos quatro dígitos.
- Telefone armazenado mascarado.
- Sessão com validade de oito horas.
- Bloqueio local após cinco tentativas inválidas por um minuto.

Essas medidas não substituem autenticação de servidor. O hash da Fake API pode ser inspecionado pelo usuário do navegador e o `localStorage` pode ser alterado manualmente.

### 4.4 Carrinho e frete

Service: `carrinho.service.ts`

Operações atuais:

- `readCart()`
- `addToCart(product, quantity)`
- `updateCartItemQuantity(productId, quantity)`
- `removeFromCart(productId)`
- `clearCart()`
- `calculateShipping(postalCode)`
- `saveShippingSelection(option)`
- `readShippingSelection()`

No modo local, o visitante pode navegar e montar o carrinho sem login. Com a API configurada, as operações de carrinho exigem usuário autenticado, de acordo com as rotas do backend.

A cotação de frete continua simulada no frontend com base nos dois primeiros dígitos do CEP e no peso tarifável do carrinho. Retorna PAC e Sedex com preço e prazo estimados; o backend recebe a opção escolhida no checkout, mas ainda não calcula a cotação com uma transportadora ou regra de servidor. Os campos de envio são obrigatórios ao anunciar ou editar uma obra. Ao ler anúncios antigos sem medidas, o modo local os completa com estimativas por categoria e os sinaliza para revisão pelo artesão.

### 4.5 Pedidos e pagamentos

Service: `pedidos.service.ts`

Contrato resumido:

```ts
interface Order {
  id: string;
  createdAt: string;
  items: CartItem[];
  total: number;
  shipping?: {
    name: string;
    price: number;
    deliveryTime: string;
  };
  status: 'Pendente' | 'Enviado' | 'Concluído' | 'Cancelado';
  payment: {
    brand: 'Visa' | 'Mastercard' | 'Elo' | 'Cartão' | 'Pix';
    last4: string;
  };
}
```

Operações atuais:

- `readOrders()`
- `createOrder(payment)`
- `cancelOrder(orderId)`
- `tokenizeCard(details)`
- `readPaymentProfile()`
- `savePaymentProfile(profile)`

Métodos de pagamento disponíveis no checkout:

- Pix: chave local de demonstração e QR Code gerado por serviço externo.
- Cartão de crédito: tokenização simulada e validação de Luhn.
- Cartão de débito: usa o mesmo fluxo simulado de cartão.
- Cupons: `cupons.service.ts` mantém cinco códigos fictícios e calcula desconto percentual no carrinho.

`createOrder` recusa a operação se não houver sessão autenticada ou itens no carrinho. Ao criar o pedido, o estoque local é reduzido e o carrinho é limpo.

### 4.6 Favoritos e aplausos

Service: `favoritos.service.ts`

- `readFavoriteIds()` retorna IDs aplaudidos.
- `isFavorite(productId)` verifica um ID.
- `toggleFavorite(productId)` adiciona ou remove o aplauso.

A lista é atualmente anônima e local. No backend, favoritos devem estar associados ao usuário autenticado.

### 4.7 Administração

Service: `admin.service.ts`

- `readAdminSnapshot()` reúne produtos, pedidos e artesãos.
- `updateOrderStatus(orderId, status)` atualiza o status de um pedido.

No protótipo, não existe autorização real. A rota administrativa deve ser protegida por papel de usuário no backend futuro.

## 5. Fluxo de compra atual

```mermaid
sequenceDiagram
  participant V as Visitante
  participant C as Carrinho
  participant L as Login
  participant P as Checkout
  participant F as Fake API

  V->>C: Adiciona produto
  C->>F: Salva em origem:cart
  V->>P: Continua para pagamento
  alt Sem sessão
    P->>L: Redireciona para /login
    L->>F: Cria origem:session
    L-->>P: Retorna ao fluxo autenticado
  else Com sessão
    P->>F: Lê sessão e cartão
  end
  P->>F: Cria pedido
  F->>F: Valida sessão, reduz estoque e limpa carrinho
```

## 6. Integração com o backend real

Os services mantêm o modo Fake API como fallback e selecionam chamadas HTTP quando `NEXT_PUBLIC_API_URL` está configurada.

### 6.1 Cliente HTTP

O cliente implementado em `frontend/src/services/api/client.ts` envia o JWT como Bearer, usa cookies de refresh, tenta renovar a sessão em respostas `401` e propaga erros HTTP para a interface. O endereço da API deve apontar para o backend; não configure o frontend para acessar o PostgreSQL.

### 6.2 Mapeamento atual de endpoints

| Fluxo | Endpoint | Acesso |
| --- | --- | --- |
| Catálogo e anúncios | `GET/POST /api/produtos`, `GET/PATCH/DELETE /api/produtos/:id` | Público; escrita por artesão/proprietário |
| Artesãos e perfil | `GET /api/artesaos`, `GET /api/artesaos/:id`, `GET /api/usuarios/perfil`, `PATCH /api/artesaos/perfil` | Público ou autenticado |
| Carrinho | `GET/DELETE /api/carrinho`, `PUT/DELETE /api/carrinho/:productId` | Usuário autenticado |
| Pedidos do comprador | `POST /api/pedidos/checkout`, `GET /api/pedidos`, `PATCH /api/pedidos/:id/status` | Comprador autenticado |
| Pedidos do artesão | `GET /api/pedidos/artesao`, `PATCH /api/pedidos/:id/status` | Artesão autenticado e proprietário |
| Painel administrativo | `/api/produtos`, `/api/pedidos`, `/api/artesaos`, `/api/admin/*` | Admin autenticado |
| Recomendações | `GET /api/recomendacoes` | Público |

Favoritos, cotação de frete e métodos de pagamento continuam locais ou simulados. O perfil público do artesão é sincronizado com a API; endereço, número e complemento ainda são mantidos apenas no navegador.

### 6.3 Autenticação e autorização

O backend usa senha com hash, JWT de acesso, refresh token em cookie `HttpOnly` e autorização por papel/propriedade. Recuperação de senha, MFA e gateway de pagamento não estão implementados; consulte [`api.md`](./api.md) para o contrato atual.

### 6.4 Pedidos e estoque

A criação do pedido já revalida preços e estoque no servidor e grava pedido e itens em transação:

1. Validar sessão e itens.
2. Reconsultar preços e estoque no servidor.
3. Reservar ou baixar estoque atomicamente.
4. Calcular frete e total no servidor.
5. Criar o pedido e seus itens e limpar o carrinho.

O desconto é recalculado no backend. O frete e o meio de pagamento ainda são simulados; não há cobrança por gateway, webhook nem devolução automática de estoque ao cancelar.

### 6.5 Dados pessoais e LGPD

- CPF deve ser criptografado ou protegido conforme a necessidade de negócio.
- Dados de pagamento não devem ser armazenados pela aplicação; usar token do gateway.
- Separar dados públicos do perfil dos dados privados da conta.
- Implementar consentimento, finalidade, retenção, exportação, correção e exclusão.
- Registrar auditoria de acesso a dados sensíveis.
- Configurar backups, controle de acesso e política de retenção.

### 6.6 Próximos passos

1. Persistir endereço do artesão no backend e decidir o modelo de endereço de entrega.
2. Substituir cotação de frete e pagamento simulados por integrações de servidor.
3. Migrar favoritos e outros dados de negócio restantes.
4. Adicionar cache ou processamento assíncrono somente quando houver requisito e evidência de uso.

## 7. Limitações conhecidas

- Os fluxos integrados dependem do PostgreSQL e da configuração da API.
- `localStorage` não oferece isolamento, criptografia ou sincronização entre dispositivos.
- O QR Code Pix depende de um serviço externo e não representa uma cobrança.
- O token de pagamento e o frete são simulados; não há gateway nem transportadora real.
- Endereço do artesão, favoritos e dados do perfil de pagamento permanecem locais.
- A Fake API não substitui controles de segurança, LGPD e auditoria de produção.
