import { BALANCE, PRESTIGE_UPGRADES, RECIPES, UPGRADES, formatDuration, upgradeCost } from "./config";

export type Settings = {
  sound: boolean;
  music: boolean;
  vibration: boolean;
  language: "en" | "ru";
};

export type PendingOffline = {
  durationSeconds: number;
  reward: number;
  claimed: boolean;
};

export type GameState = {
  currentBuns: number;
  totalBaked: number;
  stars: number;
  currentRecipeIndex: number;
  highestUnlockedRecipeIndex: number;
  rebirthCount: number;
  upgradeLevels: number[];
  prestigeLevels: number[];
  lastSaveAt: number;
  lastDailyClaimAt: number;
  dailyDay: number;
  dailyClaimed: boolean;
  settings: Settings;
  pendingOffline: PendingOffline | null;
  temporaryBoostUntil: number;
  rebirthAdSkips: number[];
};

export const STORAGE_KEY = "bakery-clicker-save-v1";

export function createInitialState(): GameState {
  return {
    currentBuns: 0,
    totalBaked: 0,
    stars: 0,
    currentRecipeIndex: 0,
    highestUnlockedRecipeIndex: 0,
    rebirthCount: 0,
    upgradeLevels: UPGRADES.map(() => 0),
    prestigeLevels: PRESTIGE_UPGRADES.map(() => 0),
    lastSaveAt: Date.now(),
    lastDailyClaimAt: 0,
    dailyDay: 0,
    dailyClaimed: false,
    settings: { sound: true, music: true, vibration: true, language: "en" },
    pendingOffline: null,
    temporaryBoostUntil: 0,
    rebirthAdSkips: [],
  };
}

export function normalizeState(raw: unknown): GameState {
  const initial = createInitialState();
  if (!raw || typeof raw !== "object") return initial;
  const candidate = raw as Partial<GameState>;
  return {
    ...initial,
    ...candidate,
    currentBuns: Math.max(0, Number(candidate.currentBuns) || 0),
    totalBaked: Math.max(0, Number(candidate.totalBaked) || 0),
    stars: Math.max(0, Math.floor(Number(candidate.stars) || 0)),
    currentRecipeIndex: Math.min(Math.max(0, Math.floor(Number(candidate.currentRecipeIndex) || 0)), RECIPES.length - 1),
    highestUnlockedRecipeIndex: Math.min(Math.max(0, Math.floor(Number(candidate.highestUnlockedRecipeIndex) || 0)), RECIPES.length - 1),
    rebirthCount: Math.max(0, Math.floor(Number(candidate.rebirthCount) || 0)),
    upgradeLevels: UPGRADES.map((_, index) => Math.min(Math.max(0, Math.floor(Number(candidate.upgradeLevels?.[index]) || 0)), UPGRADES[index].maxLevel)),
    prestigeLevels: PRESTIGE_UPGRADES.map((_, index) => Math.min(Math.max(0, Math.floor(Number(candidate.prestigeLevels?.[index]) || 0)), PRESTIGE_UPGRADES[index].maxLevel)),
    lastSaveAt: Number(candidate.lastSaveAt) || Date.now(),
    lastDailyClaimAt: Number(candidate.lastDailyClaimAt) || 0,
    dailyDay: Math.min(Math.max(0, Math.floor(Number(candidate.dailyDay) || 0)), 6),
    dailyClaimed: Boolean(candidate.dailyClaimed),
    settings: {
      sound: candidate.settings?.sound ?? true,
      music: candidate.settings?.music ?? true,
      vibration: candidate.settings?.vibration ?? true,
      language: candidate.settings?.language === "ru" ? "ru" : "en",
    },
    pendingOffline: null,
    temporaryBoostUntil: Math.max(0, Number(candidate.temporaryBoostUntil) || 0),
    rebirthAdSkips: Array.isArray(candidate.rebirthAdSkips) ? candidate.rebirthAdSkips.filter((index): index is number => Number.isInteger(index) && index >= 0) : [],
  };
}

export function prestigeValue(state: GameState, id: string) {
  const index = PRESTIGE_UPGRADES.findIndex((item) => item.id === id);
  return index >= 0 ? state.prestigeLevels[index] * PRESTIGE_UPGRADES[index].valuePerLevel : 0;
}

export function clickIncome(state: GameState) {
  const recipe = RECIPES[state.currentRecipeIndex];
  const clickFlat = [0, 4, 8, 12, 16, 18].reduce((sum, index) => sum + (state.upgradeLevels[index] ?? 0) * UPGRADES[index].valuePerLevel, 0);
  const tapPercent = [3, 6, 7, 10, 14, 19].reduce((sum, index) => sum + (state.upgradeLevels[index] ?? 0) * UPGRADES[index].valuePerLevel, 0) + prestigeValue(state, "starry-gloves");
  const boost = state.temporaryBoostUntil > Date.now() ? 2 : 1;
  return (BALANCE.baseTapBuns + clickFlat) * recipe.multiplier * (1 + tapPercent / 100) * boost;
}

export function autoIncome(state: GameState) {
  const recipe = RECIPES[state.currentRecipeIndex];
  const flatAuto = [1, 2, 5, 9, 11, 13, 15, 17, 18].reduce((sum, index) => sum + (state.upgradeLevels[index] ?? 0) * UPGRADES[index].valuePerLevel, 0);
  const autoPercent = prestigeValue(state, "oven-efficiency");
  const boost = state.temporaryBoostUntil > Date.now() ? 2 : 1;
  return (BALANCE.baseAutoBunsPerSecond + flatAuto) * recipe.multiplier * (1 + autoPercent / 100) * boost;
}

export function offlineShare(state: GameState) {
  return Math.min(1, BALANCE.offlineShare + prestigeValue(state, "offline-bakery"));
}

export function starsForRebirth(state: GameState) {
  const recipe = RECIPES[state.currentRecipeIndex];
  const progressFactor = Math.max(1, state.currentBuns / Math.max(1, recipe.rebirthRequirement));
  return Math.max(1, Math.min(99, Math.floor(Math.sqrt(progressFactor * state.currentRecipeIndex + 1) * BALANCE.starsPerEligibleCycle)));
}

export function rebirthRequirement(state: GameState) {
  const next = RECIPES[state.currentRecipeIndex + 1];
  if (!next) return Number.POSITIVE_INFINITY;
  return Math.ceil(next.rebirthRequirement * (1 - Math.min(0.5, prestigeValue(state, "offline-bakery") * 0.02)));
}

export function calculateOfflineReward(state: GameState, now = Date.now()) {
  const elapsedSeconds = Math.max(0, Math.min((now - state.lastSaveAt) / 1000, BALANCE.offlineCapHours * 3600));
  return {
    durationSeconds: elapsedSeconds,
    reward: autoIncome(state) * elapsedSeconds * offlineShare(state),
  };
}

export function addBuns(state: GameState, amount: number): GameState {
  const safeAmount = Math.max(0, amount);
  return { ...state, currentBuns: state.currentBuns + safeAmount, totalBaked: state.totalBaked + safeAmount };
}

export function buyUpgrade(state: GameState, index: number) {
  const definition = UPGRADES[index];
  if (!definition) return state;
  if (definition.unlockAtRebirth > state.rebirthCount) return state;
  const level = state.upgradeLevels[index] ?? 0;
  const cost = upgradeCost(definition, level);
  if (level >= definition.maxLevel || state.currentBuns < cost) return state;
  const levels = [...state.upgradeLevels];
  levels[index] = level + 1;
  return { ...state, currentBuns: state.currentBuns - cost, upgradeLevels: levels };
}

export function buyPrestige(state: GameState, index: number) {
  const definition = PRESTIGE_UPGRADES[index];
  if (!definition) return state;
  const level = state.prestigeLevels[index] ?? 0;
  const cost = upgradeCost(definition, level);
  if (level >= definition.maxLevel || state.stars < cost) return state;
  const levels = [...state.prestigeLevels];
  levels[index] = level + 1;
  return { ...state, stars: state.stars - cost, prestigeLevels: levels };
}

export function performRebirth(state: GameState, bypassRequirement = false): GameState {
  const nextIndex = state.currentRecipeIndex + 1;
  if (nextIndex >= RECIPES.length || (!bypassRequirement && state.currentBuns < rebirthRequirement(state))) return state;
  const reward = starsForRebirth(state);
  return {
    ...state,
    currentBuns: 0,
    stars: state.stars + reward,
    rebirthCount: state.rebirthCount + 1,
    currentRecipeIndex: nextIndex,
    highestUnlockedRecipeIndex: Math.max(state.highestUnlockedRecipeIndex, nextIndex),
    upgradeLevels: UPGRADES.map(() => 0),
    pendingOffline: null,
    temporaryBoostUntil: 0,
    lastSaveAt: Date.now(),
  };
}

export function claimDaily(state: GameState, now = Date.now()): GameState {
  const dayIndex = state.dailyDay;
  if (state.dailyClaimed) return state;
  const bunsReward = BALANCE.dailyRewards[dayIndex] ?? 25;
  const next = addBuns(state, dayIndex === 6 ? 0 : bunsReward);
  return {
    ...next,
    stars: next.stars + (dayIndex === 6 ? bunsReward : 0),
    lastDailyClaimAt: now,
    dailyDay: (dayIndex + 1) % 7,
    dailyClaimed: true,
  };
}

export function canClaimDaily(state: GameState, now = Date.now()) {
  return !state.dailyClaimed && (state.lastDailyClaimAt === 0 || now - state.lastDailyClaimAt >= 24 * 3600 * 1000);
}

export function applyOffline(state: GameState, now = Date.now()): GameState {
  const reward = calculateOfflineReward(state, now);
  if (reward.reward < 0.5) return { ...state, lastSaveAt: now };
  return { ...state, pendingOffline: { ...reward, claimed: false }, lastSaveAt: now };
}

export function collectOffline(state: GameState, doubled = false): GameState {
  if (!state.pendingOffline || state.pendingOffline.claimed) return state;
  const reward = state.pendingOffline.reward * (doubled ? BALANCE.adMultiplier : 1);
  const next = addBuns(state, reward);
  return { ...next, pendingOffline: { ...state.pendingOffline, claimed: true } };
}

export function offlineSummary(state: GameState) {
  if (!state.pendingOffline) return "";
  return `Away for ${formatDuration(state.pendingOffline.durationSeconds)}`;
}

export type AdRewardKind = "buns" | "stars" | "boost";

export function grantAdReward(state: GameState, kind: AdRewardKind): GameState {
  if (kind === "buns") return addBuns(state, Math.max(25, clickIncome(state) * 25));
  if (kind === "stars") return { ...state, stars: state.stars + 1 };
  return { ...state, temporaryBoostUntil: Date.now() + BALANCE.temporaryBoostSeconds * 1000 };
}

export function canUseRebirthAdSkip(state: GameState) {
  return (BALANCE.rebirthAdSkipCycles as readonly number[]).includes(state.currentRecipeIndex) &&
    !state.rebirthAdSkips.includes(state.currentRecipeIndex) &&
    state.currentRecipeIndex < RECIPES.length - 1;
}
