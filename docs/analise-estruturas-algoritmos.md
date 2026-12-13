# Estruturas de dados e algoritmos no artpop

Este material registra as implementações próprias de AED feitas em TypeScript e explica, em termos simples, como foram aplicadas na vitrine e no monitor. As estruturas não usam `Array.sort`, `Map` ou `Set` para executar as operações que a atividade pede para implementar.

## Onde aparecem no projeto

| Técnica | Arquivo ou uso | Por que foi aplicada |
| --- | --- | --- |
| Lista encadeada | `frontend/src/lib/aed/data-structures.ts` (`LinkedList`) | Armazena elementos em nós ligados; permite estudar inserção e remoção sem deslocar os demais itens. |
| Pilha | `frontend/src/lib/aed/data-structures.ts` (`Stack`) | Demonstra o comportamento LIFO: o último elemento inserido é o primeiro removido. |
| Fila | `frontend/src/lib/aed/data-structures.ts` (`Queue`) | Demonstra FIFO: o primeiro elemento inserido é o primeiro atendido. |
| Fila circular | `SystemMonitor.tsx` e `CircularQueue` | Mantém apenas as 36 amostras mais recentes do monitor, reutilizando posições antigas. |
| Tabela hash | `MarketplaceProducts.tsx` e `HashTable` | Remove técnicas repetidas do catálogo sem percorrer uma lista de resultados a cada inserção. |
| Árvore binária de busca | `SystemMonitor.tsx` e `BinarySearchTree` | Ordena as leituras recentes de CPU para calcular sua mediana. |
| Insertion, selection, merge e quick sort | Seletor “Algoritmo AED” na vitrine | Permite ordenar os mesmos produtos com quatro implementações próprias e comparar o resultado. |
| Busca sequencial | `ProductDetail.tsx` e `sequentialSearch` | Localiza o produto solicitado percorrendo o catálogo, sem depender de `.find()`. |
| Busca binária | Seletor “Busca” da vitrine e `binarySearch` | Procura títulos exatos. A implementação ordena uma cópia pelo título antes da busca; títulos iguais são mantidos. |

## Complexidade

`n` representa o número de elementos. A complexidade descreve como o trabalho cresce quando a entrada aumenta; não é uma medida fixa de tempo.

| Técnica | Melhor caso | Caso médio | Pior caso | Memória extra |
| --- | --- | --- | --- | --- |
| Lista encadeada: acessar por índice | O(1) | O(n) | O(n) | O(1) por operação |
| Lista encadeada: inserir no início | O(1) | O(1) | O(1) | O(1) |
| Lista encadeada: inserir/remover por índice | O(1) | O(n) | O(n) | O(1) |
| Pilha: `push`, `pop`, `peek` | O(1) | O(1) amortizado para `push` | O(n) para `push` quando o vetor interno precisa crescer; O(1) para `pop`/`peek` | O(n) |
| Fila: `enqueue`, `dequeue`, `front` | O(1) | O(1) | O(1) | O(1) por operação |
| Fila circular: `enqueue`, `dequeue` | O(1) | O(1) | O(1) | O(capacidade) |
| Tabela hash: `set`, `get`, `delete` | O(1) | O(1) | O(n) | O(n) |
| Árvore de busca: inserir, buscar, remover | O(1) | O(log n) se razoavelmente balanceada | O(n) | O(h), onde `h` é a altura |
| Insertion sort | O(n) | O(n²) | O(n²) | O(n), pois a implementação preserva a entrada |
| Selection sort | O(n²) | O(n²) | O(n²) | O(n), pois a implementação preserva a entrada |
| Merge sort | O(n log n) | O(n log n) | O(n log n) | O(n) |
| Quick sort | O(n log n) | O(n log n) | O(n²) | O(log n) em média e O(n) no pior caso, pela recursão |
| Busca sequencial | O(1) | O(n) | O(n) | O(1) |
| Busca binária | O(1) | O(log n) | O(log n) | O(1) |

Observações:

- A tabela hash usa buckets. Colisões são guardadas no mesmo bucket; assim, muitas colisões podem fazer uma operação chegar a O(n).
- A árvore não se rebalanceia automaticamente. Se as chaves entrarem já ordenadas, ela pode ficar parecida com uma lista e suas operações chegam a O(n).
- A busca binária só está correta quando a lista e o comparador usam a mesma ordem.
- A opção binária da vitrine busca título completo. Para esta demonstração, a lista é ordenada antes da busca; em uma busca isolada isso custa O(n log n), então a opção evidencia o algoritmo, mas não é necessariamente mais rápida que a busca por trecho.
- Insertion sort é simples e pode funcionar bem em listas pequenas ou quase ordenadas; merge sort tem custo mais previsível; selection sort faz poucas trocas, mas ainda compara O(n²) pares; quick sort costuma ser rápido, mas pode atingir O(n²).

## Testes

Os testes verificam entradas vazias e pequenas, valores repetidos, colisões, redimensionamento da tabela hash, remoções da árvore e o comportamento FIFO/LIFO das estruturas.

Na pasta `frontend`, execute:

```powershell
npm run test:unit -- tests/aed.test.cjs
```

Para executar todos os testes de unidade do frontend:

```powershell
npm run test:unit
```

Na vitrine, escolha um critério de ordenação e alterne o seletor **Algoritmo AED**. Os quatro algoritmos preservam os empates na ordem original e não modificam a lista recebida. No painel administrativo, o histórico de métricas usa uma fila circular limitada e a mediana recente de CPU é ordenada por uma árvore binária de busca.
