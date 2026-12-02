# Declaração de uso de IA

## 1. Declaração geral

A equipe utilizou ferramentas de Inteligência Artificial durante o desenvolvimento do Projeto Integrador?

- [x] Sim
- [ ] Não

Caso tenha utilizado, descreva de forma geral como a IA apoiou o desenvolvimento do projeto.

A equipe utilizou ferramentas de IA como apoio para pesquisa técnica, revisão da organização de pastas, auditoria de código baseada nos requisitos do Notion e estruturação das rotas dinâmicas do frontend. Todo conteúdo incorporado ao projeto foi revisado, adaptado, testado e compreendido pelos integrantes.

---

## 2. Ferramentas utilizadas

| Ferramenta | Finalidade de uso | Integrantes que utilizaram |
|---|---|---|
| Gemini / Antigravity | Auditoria de arquitetura do frontend, estruturação de rotas dinâmicas, preenchimento da documentação. | Equipe |
| ChatGPT / Outras | | |

---

## 3. Registro dos principais usos

| Data | Ferramenta | Uso realizado | Parte do projeto impactada | Resultado incorporado? | Revisão feita pela equipe |
|---|---|---|---|---|---|
| 22/09/2026 | Gemini / Antigravity | Verificação de aderência estrutural e criação de boilerplate de rotas | Frontend (rotas dinâmicas) e Documentação | Sim | A equipe revisou a arquitetura gerada para confirmar que segue a estruturação do Notion. |
| 01/12/2026 | Gemini / Antigravity | Implementação de cache TTL com invalidação, filas assíncronas (`orderQueue`, `notificationQueue`), jobs em segundo plano (`processImages`, `updateIndicators`), testes unitários e atualização da documentação para AV2 | Backend (cache, filas, jobs, testes) e Documentação (`arquitetura.md`, `api.md`, `README.md`, `uso-de-ia.md`) | Sim | A equipe revisou os fluxos assíncronos, validou os testes unitários e verificou o build TypeScript e Next.js. |

---

## 4. Prompts ou descrições relevantes

### Exemplo 1

Prompt ou descrição:

> Analise a estrutura do frontend do projeto com base nos requisitos do Notion e verifique se está de acordo.

Como a resposta foi utilizada:

> A resposta foi usada para mapear falhas na arquitetura de rotas (faltavam dinâmicas de artesões e pedidos) e limpar arquivos de serviço duplicados, preparando a aplicação para consumir a Fake API exigida para a Avaliação 1.

---

## 5. Partes do projeto que tiveram apoio de IA

Marquem os itens em que houve uso de IA.

- [x] Entendimento do problema
- [x] Pesquisa técnica
- [ ] Prototipação de telas
- [x] Estruturação do frontend
- [x] Componentização
- [x] Tipagem TypeScript
- [x] Consumo de API
- [x] Fake API
- [x] Backend
- [x] Banco de dados
- [x] Autenticação
- [x] Carrinho
- [x] Pedidos
- [x] Recomendação
- [x] Processamento assíncrono
- [x] Cache
- [x] Testes
- [x] Documentação
- [x] README
- [ ] Deploy
- [x] Correção de bugs
- [ ] Outro:

---

## 6. Validação humana

A equipe declara que:

- [x] Todo código gerado ou sugerido por IA foi revisado pelos integrantes.
- [x] O código incorporado foi testado antes da entrega.
- [x] A equipe compreende as partes implementadas com apoio de IA.
- [x] A equipe está apta a explicar tecnicamente as decisões tomadas.
- [x] Nenhuma parte relevante foi incorporada sem análise, adaptação ou validação.
- [x] As limitações, erros ou sugestões inadequadas da IA foram avaliadas pela equipe.

---

## 7. Limitações e problemas encontrados

Nenhum erro estrutural grave, as correções propostas pela IA para as rotas do Next.js foram precisas e mantiveram o uso correto do App Router exigido pelo projeto.

---

## 8. Responsabilidade da equipe

A equipe declara que todo conteúdo entregue no projeto foi revisado, compreendido e validado pelos integrantes.

A equipe reconhece que o uso de IA não substitui a responsabilidade técnica sobre o projeto e que todos os integrantes devem ser capazes de explicar as funcionalidades, decisões técnicas, código, integrações e documentação entregues.

