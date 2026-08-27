import { describe, expect, it } from "vitest";

import { RECIPES, UPGRADES, upgradeCost } from "./config";
import {
  addBuns,
  applyOffline,
  autoIncome,
  buyUpgrade,
  calculateOfflineReward,
  collectOffline,
  createInitialState,
  normalizeState,
  performRebirth,
  rebirthRequirement,
} from "./state";

describe("Bakery Clicker economy", () => {
  it("adds current and lifetime buns together", () => {
    const state = addBuns(createInitialState(), 12);
    expect(state.currentBuns).toBe(12);
    expect(state.totalBaked).toBe(12);
  });

  it("buys a temporary upgrade only when affordable", () => {
    const initial = createInitialState();
    const blocked = buyUpgrade(initial, 0);
    expect(blocked).toEqual(initial);
    const funded = addBuns(initial, upgradeCost(UPGRADES[0], 0));
    const upgraded = buyUpgrade(funded, 0);
    expect(upgraded.upgradeLevels[0]).toBe(1);
    expect(upgraded.currentBuns).toBe(0);
  });

  it("rebirth resets temporary upgrades but keeps lifetime progress and stars", () => {
    const initial = createInitialState();
    const ready = { ...addBuns(initial, RECIPES[1].rebirthRequirement), upgradeLevels: [2, 1, 0, 0] };
    const reborn = performRebirth(ready);
    expect(reborn.currentBuns).toBe(0);
    expect(reborn.upgradeLevels.every((level) => level === 0)).toBe(true);
    expect(reborn.currentRecipeIndex).toBe(1);
    expect(reborn.totalBaked).toBe(RECIPES[1].rebirthRequirement);
    expect(reborn.stars).toBeGreaterThanOrEqual(1);
  });

  it("caps offline reward at eight hours and can collect it once", () => {
    const base = { ...createInitialState(), lastSaveAt: 0 };
    const producing = { ...base, upgradeLevels: [0, 1, 0, 0], lastSaveAt: Date.now() - 12 * 3600 * 1000 };
    const reward = calculateOfflineReward(producing, Date.now());
    expect(reward.durationSeconds).toBe(8 * 3600);
    const pending = applyOffline(producing, Date.now());
    expect(pending.pendingOffline?.reward).toBeGreaterThan(0);
    const collected = collectOffline(pending);
    expect(collected.currentBuns).toBeGreaterThan(0);
    expect(collectOffline(collected).currentBuns).toBe(collected.currentBuns);
  });

  it("normalizes malformed saved arrays to current config bounds", () => {
    const state = normalizeState({ currentBuns: -10, stars: 3.9, upgradeLevels: [999] });
    expect(state.currentBuns).toBe(0);
    expect(state.stars).toBe(3);
    expect(state.upgradeLevels.length).toBe(UPGRADES.length);
    expect(rebirthRequirement(state)).toBe(RECIPES[1].rebirthRequirement);
    expect(autoIncome(state)).toBe(0);
  });
});
