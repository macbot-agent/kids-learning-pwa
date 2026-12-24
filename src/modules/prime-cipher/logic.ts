export const PRIMES = [2, 3, 5, 7, 11, 13] as const;

export interface CipherLevel {
  level: number;
  min: number;
  max: number;
  factorCount: [number, number];
  primes: number[];
}

export interface FactorNode {
  id: string;
  value: number;
  left?: FactorNode;
  right?: FactorNode;
}

export interface PositionedFactorNode {
  id: string;
  value: number;
  x: number;
  y: number;
  depth: number;
  isLeaf: boolean;
  isPrimeLeaf: boolean;
}

export interface FactorTreeEdge {
  id: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export const CIPHER_LEVELS: CipherLevel[] = [
  { level: 1, min: 12, max: 36, factorCount: [2, 3], primes: [2, 3, 5] },
  { level: 2, min: 40, max: 120, factorCount: [3, 4], primes: [2, 3, 5, 7] },
  { level: 3, min: 120, max: 360, factorCount: [4, 5], primes: [2, 3, 5, 7] },
  { level: 4, min: 360, max: 1000, factorCount: [4, 6], primes: [2, 3, 5, 7, 11, 13] }
];

export function isPrime(n: number): boolean {
  if (n < 2) return false;
  for (let d = 2; d * d <= n; d += 1) {
    if (n % d === 0) return false;
  }
  return true;
}

export function primeFactorize(n: number): number[] {
  const factors: number[] = [];
  let rest = n;
  for (let d = 2; d * d <= rest; d += 1) {
    while (rest % d === 0) {
      factors.push(d);
      rest /= d;
    }
  }
  if (rest > 1) factors.push(rest);
  return factors;
}

/** 소인수를 먼저 뽑아 곱하므로 항상 풀리는 암호만 만든다. */
export function generateCipher(
  level: CipherLevel,
  random: () => number = Math.random
): { value: number; factors: number[] } {
  for (let attempt = 0; attempt < 200; attempt += 1) {
    const count =
      level.factorCount[0] +
      Math.floor(random() * (level.factorCount[1] - level.factorCount[0] + 1));
    const factors = Array.from(
      { length: count },
      () => level.primes[Math.floor(random() * level.primes.length)]
    ).sort((a, b) => a - b);
    const value = factors.reduce((acc, f) => acc * f, 1);
    if (value >= level.min && value <= level.max) return { value, factors };
  }
  const fallback = level.primes.slice(0, level.factorCount[0]);
  return { value: fallback.reduce((a, f) => a * f, 1), factors: fallback };
}

/** 블록을 소수 p로 쪼갠다. 나눠지지 않으면 null. */
export function splitBlock(block: number, prime: number): [number, number] | null {
  if (!isPrime(prime) || block % prime !== 0 || block / prime < 2) return null;
  return [prime, block / prime];
}

export function isComplete(blocks: number[]): boolean {
  return blocks.length > 1 && blocks.every((b) => isPrime(b));
}

export function createFactorTree(value: number): FactorNode {
  return { id: 'n-0', value };
}

export function getLeafNodes(node: FactorNode): FactorNode[] {
  if (!node.left && !node.right) return [node];
  return [
    ...(node.left ? getLeafNodes(node.left) : []),
    ...(node.right ? getLeafNodes(node.right) : [])
  ];
}

export function getFirstCompositeLeafId(root: FactorNode): string | null {
  const leaf = getLeafNodes(root).find((n) => !isPrime(n.value));
  return leaf ? leaf.id : null;
}

export function isFactorTreeComplete(root: FactorNode): boolean {
  return isComplete(getLeafNodes(root).map((n) => n.value));
}

export function splitFactorNode(
  root: FactorNode,
  nodeId: string,
  prime: number
): FactorNode | null {
  let changed = false;

  const visit = (node: FactorNode): FactorNode => {
    if (!node.left && !node.right) {
      if (node.id !== nodeId) return node;
      const parts = splitBlock(node.value, prime);
      if (!parts) return node;
      changed = true;
      return {
        ...node,
        left: { id: `${node.id}-L`, value: parts[0] },
        right: { id: `${node.id}-R`, value: parts[1] }
      };
    }
    const nextLeft = node.left ? visit(node.left) : undefined;
    const nextRight = node.right ? visit(node.right) : undefined;
    if (nextLeft === node.left && nextRight === node.right) return node;
    return { ...node, left: nextLeft, right: nextRight };
  };

  const nextRoot = visit(root);
  return changed ? nextRoot : null;
}

/**
 * 소인수분해 트리를 SVG 좌표로 배치한다.
 * 리프 노드를 가로로 균등 배치하고 부모 노드는 두 자식의 중앙에 둔다.
 */
export function layoutFactorTree(
  root: FactorNode,
  width = 760,
  height = 300
): { nodes: PositionedFactorNode[]; edges: FactorTreeEdge[] } {
  const leaves = getLeafNodes(root);
  const leafIndexMap = new Map<string, number>();
  leaves.forEach((leaf, idx) => leafIndexMap.set(leaf.id, idx));

  const getMaxDepth = (node: FactorNode, depth: number): number => {
    if (!node.left && !node.right) return depth;
    return Math.max(
      node.left ? getMaxDepth(node.left, depth + 1) : depth,
      node.right ? getMaxDepth(node.right, depth + 1) : depth
    );
  };

  const maxDepth = getMaxDepth(root, 0);
  const padX = 78;
  const padY = 46;
  const usableW = Math.max(1, width - padX * 2);
  const usableH = Math.max(1, height - padY * 2);

  const nodes: PositionedFactorNode[] = [];
  const edges: FactorTreeEdge[] = [];

  const place = (node: FactorNode, depth: number): PositionedFactorNode => {
    const isLeaf = !node.left && !node.right;
    const y = maxDepth === 0 ? Math.round(height * 0.44) : padY + (depth / maxDepth) * usableH;

    let x: number;
    if (isLeaf) {
      const idx = leafIndexMap.get(node.id) ?? 0;
      x = leaves.length === 1 ? width / 2 : padX + (idx / (leaves.length - 1)) * usableW;
    } else {
      const leftPos = node.left ? place(node.left, depth + 1) : null;
      const rightPos = node.right ? place(node.right, depth + 1) : null;
      if (leftPos && rightPos) {
        x = (leftPos.x + rightPos.x) / 2;
        edges.push(
          { id: `${node.id}-eL`, x1: x, y1: y, x2: leftPos.x, y2: leftPos.y },
          { id: `${node.id}-eR`, x1: x, y1: y, x2: rightPos.x, y2: rightPos.y }
        );
      } else {
        const only = leftPos ?? rightPos;
        x = only ? only.x : width / 2;
      }
    }

    const placed: PositionedFactorNode = {
      id: node.id,
      value: node.value,
      x: Math.round(x * 10) / 10,
      y: Math.round(y * 10) / 10,
      depth,
      isLeaf,
      isPrimeLeaf: isLeaf && isPrime(node.value)
    };
    nodes.push(placed);
    return placed;
  };

  place(root, 0);
  return { nodes, edges };
}
