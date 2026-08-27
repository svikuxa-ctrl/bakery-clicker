export type UpgradeKind = "click" | "auto" | "offline";
export type UpgradeIcon = "glove" | "oven" | "tray" | "sign" | "whisk" | "steam" | "glaze" | "bun" | "rollingPin" | "coolingRack" | "sprinkles" | "bowl" | "timer" | "flour" | "ovenMitt" | "book" | "box" | "bell" | "butter" | "starPipe" | "starlightOven" | "finalBake";

export type Recipe = {
  id: string;
  name: string;
  description: string;
  multiplier: number;
  rebirthRequirement: number;
  accent: string;
  emoji: string;
};

export type UpgradeDefinition = {
  id: string;
  name: string;
  description: string;
  kind: UpgradeKind;
  icon: UpgradeIcon;
  unlockAtRebirth: number;
  baseCost: number;
  costGrowth: number;
  valuePerLevel: number;
  maxLevel: number;
  unit: string;
};

export type PrestigeDefinition = {
  id: string;
  name: string;
  description: string;
  baseCost: number;
  costGrowth: number;
  valuePerLevel: number;
  maxLevel: number;
  unit: string;
};

export const BALANCE = {
  baseTapBuns: 1,
  baseAutoBunsPerSecond: 0,
  offlineCapHours: 8,
  offlineShare: 0.75,
  starsBaseDivisor: 100,
  starsPerEligibleCycle: 1,
  dailyRewards: [500, 10000, 50000, 250000, 1000000, 5000000, 25000000],
  adMultiplier: 2,
  temporaryBoostSeconds: 30,
  rebirthAdSkipCycles: [0, 4, 8],
} as const;

export const RECIPES: Recipe[] = [
  { id: "butter-bun", name: "Butter Bun", description: "House recipe.", multiplier: 1, rebirthRequirement: 250, accent: "#FFC85A", emoji: "🥯" },
  { id: "cinnamon-roll", name: "Cinnamon Roll", description: "Warm swirl.", multiplier: 2, rebirthRequirement: 1200, accent: "#D98C59", emoji: "🍥" },
  { id: "berry-tart", name: "Berry Tart", description: "Berry glaze.", multiplier: 3.5, rebirthRequirement: 5500, accent: "#DB7D76", emoji: "🥧" },
  { id: "honey-croissant", name: "Honey Croissant", description: "Golden layers.", multiplier: 6, rebirthRequirement: 22000, accent: "#F0B44B", emoji: "🥐" },
  { id: "chocolate-danish", name: "Chocolate Danish", description: "Chocolate folds.", multiplier: 10, rebirthRequirement: 80000, accent: "#9C654C", emoji: "🍫" },
  { id: "moon-pie", name: "Moon Pie", description: "Night bake.", multiplier: 16, rebirthRequirement: 300000, accent: "#7C7EC3", emoji: "🌙" },
  { id: "pistachio-bun", name: "Pistachio Bun", description: "Green finish.", multiplier: 24, rebirthRequirement: 1000000, accent: "#A6B96D", emoji: "🥯" },
  { id: "apricot-twist", name: "Apricot Twist", description: "Folded pastry.", multiplier: 35, rebirthRequirement: 3200000, accent: "#ED9A5B", emoji: "🥐" },
  { id: "caramel-knot", name: "Caramel Knot", description: "Caramel ribbons.", multiplier: 52, rebirthRequirement: 10000000, accent: "#B8784A", emoji: "🍥" },
  { id: "midnight-bun", name: "Midnight Bun", description: "Night bake.", multiplier: 78, rebirthRequirement: 30000000, accent: "#6E659C", emoji: "🌙" },
  { id: "maple-pecan-bun", name: "Maple Pecan Bun", description: "Maple crunch.", multiplier: 115, rebirthRequirement: 90000000, accent: "#C47A46", emoji: "🥯" },
  { id: "lemon-cream-swirl", name: "Lemon Cream Swirl", description: "Citrus cream.", multiplier: 170, rebirthRequirement: 270000000, accent: "#F2D36F", emoji: "🍥" },
  { id: "raspberry-glaze", name: "Raspberry Glaze", description: "Pink glaze.", multiplier: 250, rebirthRequirement: 810000000, accent: "#C96878", emoji: "🥧" },
  { id: "vanilla-cloud", name: "Vanilla Cloud", description: "Vanilla cream.", multiplier: 370, rebirthRequirement: 2400000000, accent: "#E8D7B0", emoji: "☁" },
  { id: "apple-crumble", name: "Apple Crumble", description: "Apple spice.", multiplier: 550, rebirthRequirement: 7200000000, accent: "#C86D5B", emoji: "🍎" },
  { id: "salted-caramel", name: "Salted Caramel", description: "Salted ribbon.", multiplier: 820, rebirthRequirement: 21000000000, accent: "#B96B45", emoji: "🍮" },
  { id: "sesame-ring", name: "Sesame Ring", description: "Toasted sesame.", multiplier: 1220, rebirthRequirement: 63000000000, accent: "#D1A15F", emoji: "⭕" },
  { id: "coffee-bun", name: "Coffee Bun", description: "Coffee crumb.", multiplier: 1800, rebirthRequirement: 189000000000, accent: "#8B5C4B", emoji: "☕" },
  { id: "matcha-knot", name: "Matcha Knot", description: "Matcha cream.", multiplier: 2700, rebirthRequirement: 567000000000, accent: "#78966A", emoji: "🍵" },
  { id: "starlight-brioche", name: "Starlight Brioche", description: "Star glaze.", multiplier: 4000, rebirthRequirement: 1700000000000, accent: "#7065A2", emoji: "★" },
];

export const UPGRADES: UpgradeDefinition[] = [
  { id: "stronger-hands", name: "Stronger Hands", description: "", kind: "click", icon: "glove", unlockAtRebirth: 0, baseCost: 35, costGrowth: 1.65, valuePerLevel: 1, maxLevel: 12, unit: "+1 tap" },
  { id: "bigger-oven", name: "Bigger Oven", description: "", kind: "auto", icon: "oven", unlockAtRebirth: 0, baseCost: 70, costGrowth: 1.72, valuePerLevel: 1, maxLevel: 15, unit: "+1 / sec" },
  { id: "second-tray", name: "Second Tray", description: "", kind: "auto", icon: "tray", unlockAtRebirth: 1, baseCost: 240, costGrowth: 1.82, valuePerLevel: 1, maxLevel: 10, unit: "+1 / sec" },
  { id: "bakery-sign", name: "Bakery Sign", description: "", kind: "click", icon: "sign", unlockAtRebirth: 1, baseCost: 450, costGrowth: 2, valuePerLevel: 10, maxLevel: 8, unit: "+10% income" },
  { id: "whisk-master", name: "Whisk Master", description: "", kind: "click", icon: "whisk", unlockAtRebirth: 2, baseCost: 1600, costGrowth: 2.05, valuePerLevel: 2, maxLevel: 10, unit: "+2 tap" },
  { id: "steam-oven", name: "Steam Oven", description: "", kind: "auto", icon: "steam", unlockAtRebirth: 3, baseCost: 5500, costGrowth: 2.15, valuePerLevel: 5, maxLevel: 8, unit: "+5 / sec" },
  { id: "glaze-counter", name: "Glaze Counter", description: "", kind: "click", icon: "glaze", unlockAtRebirth: 4, baseCost: 18000, costGrowth: 2.25, valuePerLevel: 20, maxLevel: 6, unit: "+20% income" },
  { id: "bun-stamp", name: "Bun Stamp", description: "", kind: "click", icon: "bun", unlockAtRebirth: 5, baseCost: 60000, costGrowth: 2.35, valuePerLevel: 50, maxLevel: 5, unit: "+50% income" },
  { id: "rolling-pin", name: "Rolling Pin", description: "", kind: "click", icon: "rollingPin", unlockAtRebirth: 6, baseCost: 180000, costGrowth: 2.4, valuePerLevel: 3, maxLevel: 8, unit: "+3 tap" },
  { id: "cooling-rack", name: "Cooling Rack", description: "", kind: "auto", icon: "coolingRack", unlockAtRebirth: 7, baseCost: 520000, costGrowth: 2.45, valuePerLevel: 10, maxLevel: 8, unit: "+10 / sec" },
  { id: "sprinkle-box", name: "Sprinkle Box", description: "", kind: "click", icon: "sprinkles", unlockAtRebirth: 8, baseCost: 1500000, costGrowth: 2.5, valuePerLevel: 30, maxLevel: 6, unit: "+30% income" },
  { id: "mixing-bowl", name: "Mixing Bowl", description: "", kind: "auto", icon: "bowl", unlockAtRebirth: 9, baseCost: 4300000, costGrowth: 2.55, valuePerLevel: 18, maxLevel: 8, unit: "+18 / sec" },
  { id: "bake-timer", name: "Bake Timer", description: "", kind: "click", icon: "timer", unlockAtRebirth: 10, baseCost: 12000000, costGrowth: 2.6, valuePerLevel: 6, maxLevel: 7, unit: "+6 tap" },
  { id: "flour-silo", name: "Flour Silo", description: "", kind: "auto", icon: "flour", unlockAtRebirth: 11, baseCost: 34000000, costGrowth: 2.65, valuePerLevel: 30, maxLevel: 7, unit: "+30 / sec" },
  { id: "oven-mitt", name: "Oven Mitt", description: "", kind: "click", icon: "ovenMitt", unlockAtRebirth: 12, baseCost: 95000000, costGrowth: 2.7, valuePerLevel: 60, maxLevel: 6, unit: "+60% income" },
  { id: "recipe-book", name: "Recipe Book", description: "", kind: "auto", icon: "book", unlockAtRebirth: 13, baseCost: 270000000, costGrowth: 2.75, valuePerLevel: 55, maxLevel: 7, unit: "+55 / sec" },
  { id: "gift-box", name: "Gift Box", description: "", kind: "click", icon: "box", unlockAtRebirth: 14, baseCost: 760000000, costGrowth: 2.8, valuePerLevel: 100, maxLevel: 5, unit: "+100% income" },
  { id: "bakery-bell", name: "Bakery Bell", description: "", kind: "auto", icon: "bell", unlockAtRebirth: 15, baseCost: 2100000000, costGrowth: 2.85, valuePerLevel: 100, maxLevel: 6, unit: "+100 / sec" },
  { id: "butter-churn", name: "Butter Churn", description: "", kind: "click", icon: "butter", unlockAtRebirth: 16, baseCost: 6000000000, costGrowth: 2.9, valuePerLevel: 8, maxLevel: 7, unit: "+8 tap" },
  { id: "star-pipe", name: "Star Piping", description: "", kind: "auto", icon: "starPipe", unlockAtRebirth: 17, baseCost: 17000000000, costGrowth: 2.95, valuePerLevel: 180, maxLevel: 5, unit: "+180 / sec" },
  { id: "starlight-oven", name: "Starlight Oven", description: "", kind: "auto", icon: "starlightOven", unlockAtRebirth: 18, baseCost: 48000000000, costGrowth: 3, valuePerLevel: 350, maxLevel: 5, unit: "+350 / sec" },
  { id: "final-bake", name: "Final Bake", description: "", kind: "click", icon: "finalBake", unlockAtRebirth: 19, baseCost: 135000000000, costGrowth: 3.1, valuePerLevel: 250, maxLevel: 5, unit: "+250% income" },
];

export const PRESTIGE_UPGRADES: PrestigeDefinition[] = [
  { id: "oven-efficiency", name: "Oven Efficiency", description: "", baseCost: 2, costGrowth: 2.2, valuePerLevel: 15, maxLevel: 8, unit: "+15% auto" },
  { id: "offline-bakery", name: "Offline Bakery", description: "", baseCost: 3, costGrowth: 2.35, valuePerLevel: 0.1, maxLevel: 3, unit: "+10% offline" },
  { id: "starry-gloves", name: "Starry Gloves", description: "", baseCost: 5, costGrowth: 2.5, valuePerLevel: 10, maxLevel: 6, unit: "+10% tap" },
];

export function upgradeCost(definition: { baseCost: number; costGrowth: number }, level: number) {
  return Math.ceil(definition.baseCost * Math.pow(definition.costGrowth, level));
}

export function formatNumber(value: number, decimals = 0) {
  if (!Number.isFinite(value)) return "0";
  if (Math.abs(value) < 1000) return value.toFixed(decimals).replace(/\.0+$/, "");
  const units = ["K", "M", "B", "T"];
  let current = Math.abs(value);
  let unitIndex = -1;
  while (current >= 1000 && unitIndex < units.length - 1) {
    current /= 1000;
    unitIndex += 1;
  }
  const rounded = current >= 100 ? current.toFixed(0) : current >= 10 ? current.toFixed(1) : current.toFixed(2);
  return `${value < 0 ? "-" : ""}${rounded.replace(/\.0+$/, "")}${units[unitIndex]}`;
}

export function formatDuration(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safe / 3600);
  const minutes = Math.floor((safe % 3600) / 60);
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${minutes}m ${safe % 60}s`;
}
