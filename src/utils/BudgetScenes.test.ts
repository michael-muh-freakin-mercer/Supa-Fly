import { describe, expect, it } from 'vitest';
import { BUDGET_SCENES, DIAL, remarkBand, sceneIndex, snapBudget } from './BudgetScenes';

describe('BudgetScenes', () => {
  it('starts at the bus and ends on the beach', () => {
    expect(BUDGET_SCENES[sceneIndex(DIAL.min)]?.id).toBe('bus');
    expect(BUDGET_SCENES[sceneIndex(DIAL.max)]?.id).toBe('beach');
  });

  it('moves on to the next scene at its boundary', () => {
    expect(BUDGET_SCENES[sceneIndex(449)]?.id).toBe('bus');
    expect(BUDGET_SCENES[sceneIndex(450)]?.id).toBe('cleveland');
  });

  it('gives every budget on the dial a remark', () => {
    expect(remarkBand(300)).toBe(0);
    expect(remarkBand(1500)).toBe(8);
    expect(remarkBand(5000)).toBe(15);
  });

  it('snaps to the step and keeps the budget on the dial', () => {
    expect(snapBudget(1234)).toBe(1250);
    expect(snapBudget(10)).toBe(DIAL.min);
    expect(snapBudget(9000)).toBe(DIAL.max);
  });
});
