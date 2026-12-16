import { resolveRescueAnswer } from '../rescueOutcome';

describe('resolveRescueAnswer', () => {
  it.each([
    ['gone', 'resisted', 1],
    ['much_weaker', 'resisted', 2],
    ['bit_weaker', 'delayed', 6],
    ['same', 'delayed', 8],
    ['smoked', 'smoked', 6],
  ] as const)('saves %s as %s', (answer, outcome, intensityAfter) => {
    expect(resolveRescueAnswer(answer, 8)).toEqual({ outcome, intensityAfter });
  });

  it('stays inside the stored 1-10 range', () => {
    expect(resolveRescueAnswer('bit_weaker', 1).intensityAfter).toBe(1);
    expect(resolveRescueAnswer('much_weaker', 1).intensityAfter).toBe(1);
  });
});
