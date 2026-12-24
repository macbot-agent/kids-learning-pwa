import { describe, expect, it } from 'vitest';
import {
  CIPHER_LEVELS,
  createFactorTree,
  generateCipher,
  getFirstCompositeLeafId,
  getLeafNodes,
  isComplete,
  isFactorTreeComplete,
  isPrime,
  layoutFactorTree,
  primeFactorize,
  splitBlock,
  splitFactorNode
} from '../logic';

describe('합성수 암호 로직', () => {
  it('생성된 암호는 단계 범위 안에 있고 소인수 곱과 일치한다', () => {
    for (const level of CIPHER_LEVELS) {
      for (let i = 0; i < 50; i += 1) {
        const { value, factors } = generateCipher(level);
        expect(value).toBeGreaterThanOrEqual(level.min);
        expect(value).toBeLessThanOrEqual(level.max);
        expect(factors.reduce((a, f) => a * f, 1)).toBe(value);
        expect(factors.every((f) => isPrime(f))).toBe(true);
        expect(primeFactorize(value)).toEqual(factors);
      }
    }
  });

  it('소수로만 쪼갤 수 있고, 모두 소수면 완성이다', () => {
    expect(splitBlock(60, 2)).toEqual([2, 30]);
    expect(splitBlock(60, 7)).toBeNull();
    expect(splitBlock(60, 4)).toBeNull();
    expect(isComplete([2, 2, 3, 5])).toBe(true);
    expect(isComplete([60])).toBe(false);
    expect(isComplete([2, 30])).toBe(false);
  });

  it('소인수분해 나무를 끝까지 쪼개면 완성되고 트리 좌표를 계산한다', () => {
    const t0 = createFactorTree(60);
    expect(getFirstCompositeLeafId(t0)).toBe('n-0');
    expect(isFactorTreeComplete(t0)).toBe(false);

    // 7로는 나눠지지 않아 null
    expect(splitFactorNode(t0, 'n-0', 7)).toBeNull();

    const t1 = splitFactorNode(t0, 'n-0', 2)!; // 2, 30
    expect(getLeafNodes(t1).map((n) => n.value)).toEqual([2, 30]);
    expect(getFirstCompositeLeafId(t1)).toBe('n-0-R');

    const t2 = splitFactorNode(t1, 'n-0-R', 2)!; // 2, 2, 15
    const t3 = splitFactorNode(t2, 'n-0-R-R', 3)!; // 2, 2, 3, 5
    expect(isFactorTreeComplete(t3)).toBe(true);
    expect(getFirstCompositeLeafId(t3)).toBeNull();

    const { nodes, edges } = layoutFactorTree(t3);
    expect(nodes).toHaveLength(7);
    expect(edges).toHaveLength(6);
  });
});
