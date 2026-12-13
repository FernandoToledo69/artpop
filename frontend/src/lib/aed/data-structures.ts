interface ListNode<T> {
  value: T;
  next: ListNode<T> | null;
}

export class LinkedList<T> {
  private head: ListNode<T> | null = null;
  private tail: ListNode<T> | null = null;
  private count = 0;

  get length(): number {
    return this.count;
  }

  append(value: T): void {
    const node: ListNode<T> = { value, next: null };
    if (this.tail) this.tail.next = node;
    else this.head = node;
    this.tail = node;
    this.count += 1;
  }

  prepend(value: T): void {
    const node: ListNode<T> = { value, next: this.head };
    this.head = node;
    if (!this.tail) this.tail = node;
    this.count += 1;
  }

  get(index: number): T | undefined {
    if (!Number.isInteger(index) || index < 0 || index >= this.count) return undefined;
    let node = this.head;
    for (let position = 0; position < index; position += 1) node = node!.next;
    return node!.value;
  }

  insertAt(index: number, value: T): boolean {
    if (!Number.isInteger(index) || index < 0 || index > this.count) return false;
    if (index === 0) {
      this.prepend(value);
      return true;
    }
    if (index === this.count) {
      this.append(value);
      return true;
    }

    let previous = this.head!;
    for (let position = 1; position < index; position += 1) previous = previous.next!;
    previous.next = { value, next: previous.next };
    this.count += 1;
    return true;
  }

  removeAt(index: number): T | undefined {
    if (!Number.isInteger(index) || index < 0 || index >= this.count) return undefined;

    if (index === 0) {
      const removed = this.head!;
      this.head = removed.next;
      this.count -= 1;
      if (this.count === 0) this.tail = null;
      return removed.value;
    }

    let previous = this.head!;
    for (let position = 1; position < index; position += 1) previous = previous.next!;
    const removed = previous.next!;
    previous.next = removed.next;
    this.count -= 1;
    if (removed === this.tail) this.tail = previous;
    return removed.value;
  }

  find(predicate: (value: T) => boolean): T | undefined {
    let node = this.head;
    while (node) {
      if (predicate(node.value)) return node.value;
      node = node.next;
    }
    return undefined;
  }

  toArray(): T[] {
    const values: T[] = [];
    let node = this.head;
    while (node) {
      values.push(node.value);
      node = node.next;
    }
    return values;
  }
}

export class Stack<T> {
  private readonly values: T[] = [];

  get length(): number {
    return this.values.length;
  }

  push(value: T): void {
    this.values.push(value);
  }

  pop(): T | undefined {
    return this.values.pop();
  }

  peek(): T | undefined {
    return this.values[this.values.length - 1];
  }
}

interface QueueNode<T> {
  value: T;
  next: QueueNode<T> | null;
}

export class Queue<T> {
  private head: QueueNode<T> | null = null;
  private tail: QueueNode<T> | null = null;
  private count = 0;

  get length(): number {
    return this.count;
  }

  enqueue(value: T): void {
    const node: QueueNode<T> = { value, next: null };
    if (this.tail) this.tail.next = node;
    else this.head = node;
    this.tail = node;
    this.count += 1;
  }

  dequeue(): T | undefined {
    if (!this.head) return undefined;
    const value = this.head.value;
    this.head = this.head.next;
    this.count -= 1;
    if (this.count === 0) this.tail = null;
    return value;
  }

  front(): T | undefined {
    return this.head?.value;
  }
}

export class CircularQueue<T> {
  private readonly values: Array<{ value: T } | undefined>;
  private start = 0;
  private count = 0;

  constructor(readonly capacity: number) {
    if (!Number.isInteger(capacity) || capacity < 1) {
      throw new RangeError('A capacidade da fila circular deve ser um inteiro positivo.');
    }
    this.values = new Array<{ value: T } | undefined>(capacity);
  }

  get length(): number {
    return this.count;
  }

  enqueue(value: T): void {
    const position = (this.start + this.count) % this.capacity;
    this.values[position] = { value };
    if (this.count === this.capacity) this.start = (this.start + 1) % this.capacity;
    else this.count += 1;
  }

  dequeue(): T | undefined {
    if (this.count === 0) return undefined;
    const value = this.values[this.start]?.value;
    this.values[this.start] = undefined;
    this.start = (this.start + 1) % this.capacity;
    this.count -= 1;
    return value;
  }

  toArray(): T[] {
    return Array.from({ length: this.count }, (_, index) =>
      this.values[(this.start + index) % this.capacity]!.value,
    );
  }
}

interface HashEntry<V> {
  key: string;
  value: V;
}

export class HashTable<V> {
  private buckets: Array<Array<HashEntry<V>>>;
  private count = 0;

  constructor(initialCapacity = 16) {
    if (!Number.isInteger(initialCapacity) || initialCapacity < 1) {
      throw new RangeError('A capacidade inicial da tabela hash deve ser um inteiro positivo.');
    }
    this.buckets = Array.from({ length: initialCapacity }, () => []);
  }

  get size(): number {
    return this.count;
  }

  set(key: string, value: V): void {
    const bucket = this.buckets[this.hash(key)];
    const existing = bucket.find((entry) => entry.key === key);
    if (existing) {
      existing.value = value;
      return;
    }

    bucket.push({ key, value });
    this.count += 1;
    if (this.count / this.buckets.length > 0.75) this.resize(this.buckets.length * 2);
  }

  get(key: string): V | undefined {
    return this.buckets[this.hash(key)].find((entry) => entry.key === key)?.value;
  }

  has(key: string): boolean {
    return this.buckets[this.hash(key)].some((entry) => entry.key === key);
  }

  delete(key: string): boolean {
    const bucket = this.buckets[this.hash(key)];
    const index = bucket.findIndex((entry) => entry.key === key);
    if (index < 0) return false;
    bucket.splice(index, 1);
    this.count -= 1;
    return true;
  }

  keys(): string[] {
    return this.buckets.flatMap((bucket) => bucket.map((entry) => entry.key));
  }

  private hash(key: string): number {
    let hash = 2166136261;
    for (let index = 0; index < key.length; index += 1) {
      hash ^= key.charCodeAt(index);
      hash = Math.imul(hash, 16777619);
    }
    return (hash >>> 0) % this.buckets.length;
  }

  private resize(capacity: number): void {
    const entries = this.buckets.flat();
    this.buckets = Array.from({ length: capacity }, () => []);
    for (const entry of entries) this.buckets[this.hash(entry.key)].push(entry);
  }
}

interface TreeNode<K, V> {
  key: K;
  value: V;
  left: TreeNode<K, V> | null;
  right: TreeNode<K, V> | null;
}

export class BinarySearchTree<K, V> {
  private root: TreeNode<K, V> | null = null;
  private count = 0;

  constructor(private readonly compare: (first: K, second: K) => number) {}

  get size(): number {
    return this.count;
  }

  insert(key: K, value: V): void {
    const add = (node: TreeNode<K, V> | null): TreeNode<K, V> => {
      if (!node) {
        this.count += 1;
        return { key, value, left: null, right: null };
      }
      const order = this.compare(key, node.key);
      if (order === 0) node.value = value;
      else if (order < 0) node.left = add(node.left);
      else node.right = add(node.right);
      return node;
    };
    this.root = add(this.root);
  }

  search(key: K): V | undefined {
    let node = this.root;
    while (node) {
      const order = this.compare(key, node.key);
      if (order === 0) return node.value;
      node = order < 0 ? node.left : node.right;
    }
    return undefined;
  }

  delete(key: K): boolean {
    let deleted = false;
    const remove = (node: TreeNode<K, V> | null): TreeNode<K, V> | null => {
      if (!node) return null;
      const order = this.compare(key, node.key);
      if (order < 0) node.left = remove(node.left);
      else if (order > 0) node.right = remove(node.right);
      else {
        deleted = true;
        if (!node.left) return node.right;
        if (!node.right) return node.left;
        let successor = node.right;
        while (successor.left) successor = successor.left;
        node.key = successor.key;
        node.value = successor.value;
        node.right = removeSuccessor(node.right, successor.key, this.compare);
      }
      return node;
    };
    this.root = remove(this.root);
    if (deleted) this.count -= 1;
    return deleted;
  }

  inOrder(): Array<{ key: K; value: V }> {
    const entries: Array<{ key: K; value: V }> = [];
    const visit = (node: TreeNode<K, V> | null): void => {
      if (!node) return;
      visit(node.left);
      entries.push({ key: node.key, value: node.value });
      visit(node.right);
    };
    visit(this.root);
    return entries;
  }
}

function removeSuccessor<K, V>(
  node: TreeNode<K, V>,
  key: K,
  compare: (first: K, second: K) => number,
): TreeNode<K, V> | null {
  if (compare(key, node.key) < 0) {
    if (node.left) node.left = removeSuccessor(node.left, key, compare);
    return node;
  }
  return node.right;
}
