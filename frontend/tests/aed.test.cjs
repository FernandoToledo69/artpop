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
    },
  });
  module._compile(outputText, filename);
};

const {
  insertionSort,
  selectionSort,
  mergeSort,
  quickSort,
  sequentialSearch,
  binarySearch,
} = require('../src/lib/aed/algorithms.ts');
const {
  BinarySearchTree,
  CircularQueue,
  HashTable,
  LinkedList,
  Queue,
  Stack,
} = require('../src/lib/aed/data-structures.ts');
const {
  searchProductsByQuery,
  sortProductsByOrder,
} = require('../src/components/marketplace/marketplace-filters.ts');

const compareNumbers = (first, second) => first - second;

test('quatro ordenações produzem a mesma ordem sem alterar a entrada', () => {
  const input = [7, 2, 5, 2, -1, 9];
  const expected = [-1, 2, 2, 5, 7, 9];

  for (const sort of [insertionSort, selectionSort, mergeSort, quickSort]) {
    assert.deepEqual(sort(input, compareNumbers), expected);
  }
  assert.deepEqual(input, [7, 2, 5, 2, -1, 9]);
  assert.deepEqual(mergeSort([], compareNumbers), []);
  assert.deepEqual(quickSort([1], compareNumbers), [1]);
});

test('buscas sequencial e binária encontram valores e tratam ausência', () => {
  const values = [8, 3, 5, 1, 3];
  assert.equal(sequentialSearch(values, 5, compareNumbers), 2);
  assert.equal(sequentialSearch(values, 4, compareNumbers), -1);

  const sorted = mergeSort(values, compareNumbers);
  const firstDuplicate = binarySearch(sorted, 3, compareNumbers);
  assert.equal(sorted[firstDuplicate], 3);
  assert.equal(firstDuplicate, 1);
  assert.equal(binarySearch(sorted, 4, compareNumbers), -1);
});

test('a vitrine aplica os quatro algoritmos e mantém a ordem dos empates', () => {
  const products = [
    { id: 'medium', price: 20 },
    { id: 'first-tie', price: 10 },
    { id: 'second-tie', price: 10 },
  ];
  const expected = ['first-tie', 'second-tie', 'medium'];

  for (const algorithm of ['insertion', 'selection', 'merge', 'quick']) {
    assert.deepEqual(
      sortProductsByOrder(products, 'price-asc', algorithm).map((product) => product.id),
      expected,
    );
  }
  assert.deepEqual(products.map((product) => product.id), ['medium', 'first-tie', 'second-tie']);
});

test('a vitrine oferece busca sequencial por trecho e binária por título exato', () => {
  const products = [
    { id: 'one', title: 'Vaso Azul', technique: 'Cerâmica', artisanCity: 'Recife' },
    { id: 'two', title: 'Vaso Azul', technique: 'Torno', artisanCity: 'Olinda' },
    { id: 'three', title: 'Prato Azul', technique: 'Cerâmica', artisanCity: 'Recife' },
  ];

  assert.deepEqual(searchProductsByQuery(products, 'torno').map((product) => product.id), ['two']);
  assert.deepEqual(searchProductsByQuery(products, 'VASO AZUL', 'binary').map((product) => product.id), ['one', 'two']);
  assert.deepEqual(searchProductsByQuery(products, 'Vaso', 'binary'), []);
});

test('lista encadeada insere, consulta, remove e mantém as pontas corretas', () => {
  const list = new LinkedList();
  list.append('b');
  list.prepend('a');
  assert.equal(list.insertAt(2, 'c'), true);
  assert.equal(list.insertAt(8, 'x'), false);
  assert.equal(list.find((value) => value === 'b'), 'b');
  assert.deepEqual(list.toArray(), ['a', 'b', 'c']);
  assert.equal(list.removeAt(1), 'b');
  assert.equal(list.removeAt(1), 'c');
  assert.equal(list.removeAt(0), 'a');
  assert.equal(list.length, 0);
  list.append('depois de vazia');
  assert.deepEqual(list.toArray(), ['depois de vazia']);
});

test('pilha segue LIFO e fila segue FIFO', () => {
  const stack = new Stack();
  stack.push('primeiro');
  stack.push('segundo');
  assert.equal(stack.peek(), 'segundo');
  assert.equal(stack.pop(), 'segundo');
  assert.equal(stack.pop(), 'primeiro');
  assert.equal(stack.pop(), undefined);

  const queue = new Queue();
  queue.enqueue('primeiro');
  queue.enqueue('segundo');
  assert.equal(queue.front(), 'primeiro');
  assert.equal(queue.dequeue(), 'primeiro');
  assert.equal(queue.dequeue(), 'segundo');
  assert.equal(queue.dequeue(), undefined);
});

test('fila circular mantém somente os itens mais recentes e valida capacidade', () => {
  assert.throws(() => new CircularQueue(0), RangeError);
  const queue = new CircularQueue(3);
  queue.enqueue('a');
  queue.enqueue('b');
  queue.enqueue('c');
  queue.enqueue('d');
  assert.deepEqual(queue.toArray(), ['b', 'c', 'd']);
  assert.equal(queue.dequeue(), 'b');
  assert.deepEqual(queue.toArray(), ['c', 'd']);

  const optionalValues = new CircularQueue(2);
  optionalValues.enqueue(undefined);
  assert.deepEqual(optionalValues.toArray(), [undefined]);
});

test('tabela hash resolve colisões, atualiza valores e redimensiona', () => {
  const table = new HashTable(1);
  for (let index = 0; index < 20; index += 1) table.set(`chave-${index}`, index);
  table.set('chave-4', 400);

  assert.equal(table.size, 20);
  assert.equal(table.get('chave-4'), 400);
  assert.equal(table.get('chave-19'), 19);
  assert.equal(table.has('inexistente'), false);
  assert.equal(table.delete('chave-4'), true);
  assert.equal(table.has('chave-4'), false);
  assert.equal(table.delete('chave-4'), false);
});

test('árvore binária busca, percorre em ordem e remove nós com dois filhos', () => {
  const tree = new BinarySearchTree(compareNumbers);
  for (const value of [8, 3, 10, 1, 6, 14, 4, 7, 13]) tree.insert(value, `produto-${value}`);
  assert.equal(tree.search(6), 'produto-6');
  assert.equal(tree.search(99), undefined);
  assert.deepEqual(tree.inOrder().map((entry) => entry.key), [1, 3, 4, 6, 7, 8, 10, 13, 14]);
  assert.equal(tree.delete(3), true);
  assert.equal(tree.delete(3), false);
  assert.deepEqual(tree.inOrder().map((entry) => entry.key), [1, 4, 6, 7, 8, 10, 13, 14]);
  assert.equal(tree.size, 8);
});
