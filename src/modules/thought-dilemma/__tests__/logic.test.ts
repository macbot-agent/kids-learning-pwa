import { describe, expect, it } from 'vitest';
import { buildDilemmaOutcome, calculateThoughtBalance } from '../logic';

describe('thought-dilemma logic', () => {
  it('A/B에 놓인 근거 카드 수에 따라 생각 저울 기울기를 계산한다', () => {
    expect(calculateThoughtBalance({ c1: 'A', c2: 'A', c3: 'B' }).lean).toBe('A');
    expect(calculateThoughtBalance({ c1: 'A', c2: 'B', c3: 'B' }).lean).toBe('B');
    expect(calculateThoughtBalance({ c1: 'A', c2: 'B' }).lean).toBe('balanced');
  });

  it('생각 메모 유무에 따라 reflected와 explored로 구분하고 is_solved를 두지 않는다', () => {
    const reflected = buildDilemmaOutcome('A', '추억이 더 중요해요', { c1: 'A' });
    expect(reflected.outcome_type).toBe('reflected');
    expect(reflected.is_solved).toBeUndefined();
    expect(reflected.reflection_text).toBe('추억이 더 중요해요');

    const explored = buildDilemmaOutcome('undecided', '   ', { c1: 'A', c2: 'B' });
    expect(explored.outcome_type).toBe('explored');
    expect(explored.is_solved).toBeUndefined();
    expect(explored.reflection_text).toBeUndefined();
  });
});
