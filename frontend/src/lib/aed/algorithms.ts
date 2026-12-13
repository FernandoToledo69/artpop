export type SortAlgorithm = 'insertion' | 'selection' | 'merge' | 'quick';
export type SearchAlgorithm = 'sequential' | 'binary';

export function insertionSort<T>(items: readonly T[], compare: (first: T, second: T) => number): T[] {
  const sorted = [...items];
  for (let index = 1; index < sorted.length; index += 1) {
    const current = sorted[index];
    let position = index - 1;
    while (position >= 0 && compare(sorted[position], current) > 0) {
      sorted[position + 1] = sorted[position];
      position -= 1;
    }
    sorted[position + 1] = current;
  }
  return sorted;
}

export function selectionSort<T>(items: readonly T[], compare: (first: T, second: T) => number): T[] {
  const sorted = [...items];
  for (let start = 0; start < sorted.length - 1; start += 1) {
    let smallest = start;
    for (let index = start + 1; index < sorted.length; index += 1) {
      if (compare(sorted[index], sorted[smallest]) < 0) smallest = index;
    }
    if (smallest !== start) [sorted[start], sorted[smallest]] = [sorted[smallest], sorted[start]];
  }
  return sorted;
}

export function mergeSort<T>(items: readonly T[], compare: (first: T, second: T) => number): T[] {
  if (items.length < 2) return [...items];
  const middle = Math.floor(items.length / 2);
  const left = mergeSort(items.slice(0, middle), compare);
  const right = mergeSort(items.slice(middle), compare);
  const merged: T[] = [];
  let leftIndex = 0;
  let rightIndex = 0;

  while (leftIndex < left.length && rightIndex < right.length) {
    if (compare(left[leftIndex], right[rightIndex]) <= 0) merged.push(left[leftIndex++]);
    else merged.push(right[rightIndex++]);
  }
  return merged.concat(left.slice(leftIndex), right.slice(rightIndex));
}

export function quickSort<T>(items: readonly T[], compare: (first: T, second: T) => number): T[] {
  const sorted = [...items];
  const sortRange = (left: number, right: number): void => {
    let first = left;
    let last = right;
    const pivot = sorted[Math.floor((left + right) / 2)];

    while (first <= last) {
      while (compare(sorted[first], pivot) < 0) first += 1;
      while (compare(sorted[last], pivot) > 0) last -= 1;
      if (first <= last) {
        [sorted[first], sorted[last]] = [sorted[last], sorted[first]];
        first += 1;
        last -= 1;
      }
    }

    if (left < last) sortRange(left, last);
    if (first < right) sortRange(first, right);
  };

  if (sorted.length > 1) sortRange(0, sorted.length - 1);
  return sorted;
}

export function sortWithAlgorithm<T>(
  items: readonly T[],
  compare: (first: T, second: T) => number,
  algorithm: SortAlgorithm,
): T[] {
  switch (algorithm) {
    case 'insertion': return insertionSort(items, compare);
    case 'selection': return selectionSort(items, compare);
    case 'merge': return mergeSort(items, compare);
    case 'quick': return quickSort(items, compare);
  }
}

export function sequentialSearch<T, K>(
  items: readonly T[],
  target: K,
  compare: (item: T, target: K) => number,
): number {
  for (let index = 0; index < items.length; index += 1) {
    if (compare(items[index], target) === 0) return index;
  }
  return -1;
}

export function sequentialFilter<T>(items: readonly T[], matches: (item: T) => boolean): T[] {
  const result: T[] = [];
  for (const item of items) {
    if (matches(item)) result.push(item);
  }
  return result;
}

export function binarySearch<T, K>(
  sortedItems: readonly T[],
  target: K,
  compare: (item: T, target: K) => number,
): number {
  let low = 0;
  let high = sortedItems.length - 1;
  let found = -1;
  while (low <= high) {
    const middle = Math.floor((low + high) / 2);
    const order = compare(sortedItems[middle], target);
    if (order < 0) low = middle + 1;
    else {
      if (order === 0) found = middle;
      high = middle - 1;
    }
  }
  return found;
}
