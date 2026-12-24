export const PRIMES = [2, 3, 5, 7, 11, 13] as const;

export interface CipherLevel {
  level: number;
  min: number;
  max: number;
  factorCount: [number, number];
  primes: number[];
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
