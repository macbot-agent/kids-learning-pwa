import { describe, expect, it } from 'vitest';
import {
  CIPHER_LEVELS,
  generateCipher,
  isComplete,
  isPrime,
  primeFactorize,
  splitBlock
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
});
