import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Haptics from "expo-haptics";
import { Ionicons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Alert,
  Animated,
  Easing,
  Image,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
  type ImageSourcePropType,
} from "react-native";
import { StatusBar } from "expo-status-bar";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { ScreenContainer } from "@/components/screen-container";
import {
  BALANCE,
  PRESTIGE_UPGRADES,
  RECIPES,
  UPGRADES,
  formatDuration,
  formatNumber,
  upgradeCost,
} from "@/game/config";
import {
  STORAGE_KEY,
  GameState,
  addBuns,
  applyOffline,
  autoIncome,
  buyPrestige,
  buyUpgrade,
  claimDaily,
  clickIncome,
  collectOffline,
  createInitialState,
  normalizeState,
  performRebirth,
  rebirthRequirement,
  starsForRebirth,
  grantAdReward,
  canUseRebirthAdSkip,
} from "@/game/state";
import { translate } from "@/i18n";
import { ReferenceAsset, ReferenceNavIcon, type ReferenceAssetKind } from "@/components/reference-assets";
import { GENERATED_ASSETS, RECIPE_ASSET_BY_INDEX } from "@/game/assets";
import { showInterstitialAd, showRewardedAd } from "@/lib/ads";

type Screen = "bake" | "upgrades" | "recipes" | "rebirth" | "prestige";
type FloatingReward = { id: number; value: number; golden: boolean };
type UpgradeOffer = { index: number; expiresAt: number };

const STATIC_UI_PREVIEW = false;

const colors = {
  background: "#FFF8EC",
  surface: "#FFF1D6",
  white: "#FFFCF6",
  bun: "#FFC85A",
  bunLight: "#FFE09A",
  terracotta: "#D86F55",
  ink: "#2E1A12",
  muted: "#765A4A",
  border: "#E8CFA8",
  locked: "#B9A89A",
  green: "#5C9A6B",
};

function Card({ children, style }: { children: React.ReactNode; style?: object }) {
  return <View style={[styles.card, style]}>{children}</View>;
}

function AssetImage({ source, size }: { source: ImageSourcePropType; size: number }) {
  return <Image source={source} resizeMode="contain" style={{ width: size, height: size }} />;
}

function PastryArtwork({ index, size }: { index: number; size: number }) {
  const source = RECIPE_ASSET_BY_INDEX[index];
  return source ? <AssetImage source={source} size={size} /> : null;
}

function PillButton({
  label,
  onPress,
  variant = "primary",
  icon,
  disabled = false,
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "secondary" | "danger";
  icon?: keyof typeof Ionicons.glyphMap;
  disabled?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pillButton,
        variant === "secondary" && styles.pillSecondary,
        variant === "danger" && styles.pillDanger,
        disabled && styles.disabled,
        pressed && !disabled && styles.pressed,
      ]}
    >
      {icon ? <Ionicons name={icon} size={16} color={variant === "primary" ? colors.ink : colors.white} /> : null}
      <Text style={[styles.pillText, variant !== "primary" && styles.pillTextLight]}>{label}</Text>
    </Pressable>
  );
}

function ResourceChip({ icon, value, label, onPress }: { icon: ReferenceAssetKind; value: string; label: string; onPress?: () => void }) {
  const content = (
    <>
      <ReferenceAsset kind={icon} size={23} />
      <View>
        <Text style={styles.resourceValue}>{value}</Text>
        <Text style={styles.resourceLabel}>{label}</Text>
      </View>
    </>
  );
  return onPress ? (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.resourceChip, pressed && styles.pressed]}>{content}</Pressable>
  ) : <View style={styles.resourceChip}>{content}</View>;
}

export default function HomeScreen() {
  const [state, setState] = useState<GameState>(() => {
    const initial = createInitialState();
    return STATIC_UI_PREVIEW ? { ...initial, currentBuns: 12345, totalBaked: 12345, stars: 1234, dailyClaimed: false, upgradeLevels: [3, 4, 1, 2], prestigeLevels: [2, 1, 1] } : initial;
  });
  const [hydrated, setHydrated] = useState(false);
  const [activeScreen, setActiveScreen] = useState<Screen>("bake");
  const [showDaily, setShowDaily] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showRebirthConfirm, setShowRebirthConfirm] = useState(false);
  const [showAdRewards, setShowAdRewards] = useState(false);
  const [adBusy, setAdBusy] = useState(false);
  const [upgradeOffer, setUpgradeOffer] = useState<UpgradeOffer | null>(null);
  const [floatingRewards, setFloatingRewards] = useState<FloatingReward[]>([]);
  const [notice, setNotice] = useState("");
  const lastForegroundAdAt = useRef(Date.now());
  const pastryScale = useRef(new Animated.Value(1)).current;
  const rewardId = useRef(0);
  const locale = state.settings.language;
  const t = useCallback((key: string, params?: Record<string, string | number>) => translate(locale, key, params), [locale]);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    let mounted = true;
    if (STATIC_UI_PREVIEW) {
      setHydrated(true);
      return () => { mounted = false; };
    }
    AsyncStorage.getItem(STORAGE_KEY)
      .then((saved) => {
        if (!mounted) return;
        const loaded = saved ? normalizeState(JSON.parse(saved)) : createInitialState();
        setState(applyOffline(loaded));
        setHydrated(true);
      })
      .catch(() => {
        if (mounted) setHydrated(true);
      });
    return () => { mounted = false; };
  }, []);

  useEffect(() => {
    if (!hydrated || STATIC_UI_PREVIEW) return;
    const interval = setInterval(() => {
      setState((previous) => addBuns(previous, autoIncome(previous)));
    }, 1000);
    return () => clearInterval(interval);
  }, [hydrated]);

  useEffect(() => {
    if (!hydrated || STATIC_UI_PREVIEW) return;
    const interval = setInterval(() => {
      setUpgradeOffer((previous) => {
        if (previous && previous.expiresAt > Date.now()) return previous;
        const eligible = UPGRADES.map((upgrade, index) => ({ upgrade, index })).filter(({ upgrade }) => upgrade.unlockAtRebirth <= state.rebirthCount);
        if (eligible.length === 0) return null;
        const pick = eligible[Math.floor(Math.random() * eligible.length)];
        return { index: pick.index, expiresAt: Date.now() + 30000 };
      });
    }, 45000);
    return () => clearInterval(interval);
  }, [hydrated, state.rebirthCount]);

  useEffect(() => {
    if (!hydrated || STATIC_UI_PREVIEW) return;
    const interval = setInterval(() => {
      if (Date.now() - lastForegroundAdAt.current < 5 * 60 * 1000 || adBusy || showAdRewards || showDaily || showSettings || showRebirthConfirm) return;
      lastForegroundAdAt.current = Date.now();
      showInterstitialAd().catch(() => false);
    }, 10000);
    return () => clearInterval(interval);
  }, [hydrated, adBusy, showAdRewards, showDaily, showSettings, showRebirthConfirm]);

  useEffect(() => {
    if (!hydrated || STATIC_UI_PREVIEW) return;
    const timeout = setTimeout(() => {
      const persistable = { ...state, pendingOffline: null, lastSaveAt: Date.now() };
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(persistable)).catch(() => undefined);
    }, 900);
    return () => clearTimeout(timeout);
  }, [state, hydrated]);

  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(""), 2200);
    return () => clearTimeout(timeout);
  }, [notice]);

  const recipe = RECIPES[state.currentRecipeIndex];
  const nextRecipe = RECIPES[state.currentRecipeIndex + 1];
  const tapReward = clickIncome(state);
  const autoRate = autoIncome(state);
  const requirement = rebirthRequirement(state);
  const canRebirth = Number.isFinite(requirement) && state.currentBuns >= requirement;
  const progress = Number.isFinite(requirement) ? Math.min(1, state.currentBuns / requirement) : 1;
  const dailyAvailable = !state.dailyClaimed && (state.lastDailyClaimAt === 0 || Date.now() - state.lastDailyClaimAt >= 24 * 3600 * 1000);
  const offlineDuration = state.pendingOffline?.durationSeconds ?? 0;
  const offlineReward = state.pendingOffline?.reward ?? 0;
  const rebirthSkipAvailable = canUseRebirthAdSkip(state);

  const pulsePastry = useCallback(() => {
    pastryScale.setValue(0.94);
    Animated.timing(pastryScale, { toValue: 1, duration: 160, easing: Easing.out(Easing.quad), useNativeDriver: true }).start();
  }, [pastryScale]);

  const handleTap = useCallback(() => {
    if (STATIC_UI_PREVIEW) {
      pulsePastry();
      return;
    }
    setState((previous) => addBuns(previous, clickIncome(previous)));
    const currentReward = clickIncome(state);
    const id = rewardId.current++;
    setFloatingRewards((items) => [...items.slice(-3), { id, value: currentReward, golden: false }]);
    setTimeout(() => setFloatingRewards((items) => items.filter((item) => item.id !== id)), 850);
    pulsePastry();
    if (state.settings.vibration) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
  }, [pulsePastry, state]);

  const updateSetting = (key: "sound" | "music" | "vibration", value: boolean) => {
    setState((previous) => ({ ...previous, settings: { ...previous.settings, [key]: value } }));
    if (key === "vibration" && value) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
  };

  const handleClaimDaily = () => {
    if (STATIC_UI_PREVIEW || !dailyAvailable) return;
    setState((previous) => claimDaily(previous));
    setNotice(t("claimed"));
  };

  const handleCollectOffline = async (doubled = false) => {
    if (STATIC_UI_PREVIEW || !state.pendingOffline || state.pendingOffline.claimed || adBusy) return;
    if (!doubled) {
      setState((previous) => collectOffline(previous, false));
      setNotice(t("collect"));
      return;
    }
    setAdBusy(true);
    const rewarded = await showRewardedAd().catch(() => false);
    setState((previous) => collectOffline(previous, rewarded));
    setNotice(rewarded ? t("rewardGranted") : t("adUnavailable"));
    setAdBusy(false);
  };

  const handleAdReward = async (kind: "buns" | "stars" | "boost") => {
    if (STATIC_UI_PREVIEW || adBusy) return;
    setAdBusy(true);
    const rewarded = await showRewardedAd().catch(() => false);
    if (rewarded) {
      setState((previous) => grantAdReward(previous, kind));
      setNotice(t("rewardGranted"));
    } else {
      setNotice(t("adUnavailable"));
    }
    setAdBusy(false);
    setShowAdRewards(false);
  };

  const handleRebirthSkip = async () => {
    if (!rebirthSkipAvailable || adBusy) return;
    setAdBusy(true);
    const rewarded = await showRewardedAd().catch(() => false);
    if (rewarded) {
      setState((previous) => {
        const next = performRebirth(previous, true);
        return { ...next, rebirthAdSkips: [...previous.rebirthAdSkips, previous.currentRecipeIndex] };
      });
      setActiveScreen("bake");
      setNotice(t("rewardGranted"));
    } else {
      setNotice(t("adUnavailable"));
    }
    setAdBusy(false);
  };

  const confirmRebirth = () => {
    if (STATIC_UI_PREVIEW || !canRebirth) return;
    setState((previous) => performRebirth(previous));
    setShowRebirthConfirm(false);
    setNotice(t("starsEarned", { value: starsForRebirth(state) }));
    setActiveScreen("bake");
  };

  const resetProgress = () => {
    Alert.alert(t("resetProgress"), t("resetProgressWarning"), [
      { text: t("cancel"), style: "cancel" },
      { text: t("reset"), style: "destructive", onPress: () => { setState(createInitialState()); setShowSettings(false); } },
    ]);
  };

  if (!hydrated) {
    return <ScreenContainer containerClassName="bg-[#FFF8EC]"><View style={styles.loading}><AssetImage source={GENERATED_ASSETS.butterBun} size={44} /><Text style={styles.loadingText}>Warming the ovens…</Text></View></ScreenContainer>;
  }

  return (
    <ScreenContainer containerClassName="bg-[#FFF8EC]" edges={["top", "left", "right", "bottom"]}>
      <StatusBar style="dark" />
      <View style={styles.appShell}>
        <View style={[styles.topBar, { paddingTop: Math.max(30, insets.top + 14) }]}>

          <ResourceChip icon="bun" value={formatNumber(state.currentBuns)} label={t("buns")} />
          <View style={styles.topDivider} />
          <ResourceChip icon="star" value={formatNumber(state.stars)} label={t("stars")} onPress={() => setActiveScreen("prestige")} />
          <Pressable accessibilityLabel={t("settings")} onPress={() => setShowSettings(true)} style={({ pressed }) => [styles.settingsButton, pressed && styles.pressed]}>
            <Ionicons name="ellipsis-horizontal" size={24} color={colors.ink} />
          </Pressable>
        </View>

        {activeScreen === "bake" && (
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
            <View style={styles.dailyRow}>
              <Pressable onPress={() => setShowDaily(true)} style={({ pressed }) => [styles.dailyButton, pressed && styles.pressed]}>
                <ReferenceAsset kind="calendar" size={25} />
                <View><Text style={styles.dailyText}>{t("dailyReward")}</Text><Text style={styles.dailySubtext}>{dailyAvailable ? "Ready to claim" : "Come back tomorrow"}</Text></View>
                {dailyAvailable ? <View style={styles.readyDot} /> : null}
              </Pressable>
            </View>
            <View style={styles.heroBlock}>
              <Text style={styles.eyebrow}>{t("current").toUpperCase()} · {t("level", { value: state.currentRecipeIndex + 1 })}</Text>
              <Text style={styles.heroTitle}>{recipe.name.toUpperCase()}</Text>
              <View style={styles.sparkles}><Text style={styles.sparkle}>✦</Text><Text style={styles.sparkleSmall}>✦</Text><Text style={styles.sparkle}>✦</Text></View>
              <View style={styles.pastryStage}>
                {floatingRewards.map((item) => <Text key={item.id} style={styles.floatingReward}>+{formatNumber(item.value)}</Text>)}
                <Animated.View style={{ transform: [{ scale: pastryScale }] }}>
                  <Pressable accessibilityRole="button" accessibilityLabel={t("tapPastry", { value: formatNumber(tapReward) })} onPress={handleTap} style={({ pressed }) => [styles.pastryButton, pressed && styles.pastryButtonPressed]}>
                    <PastryArtwork index={state.currentRecipeIndex} size={198} />
                  </Pressable>
                </Animated.View>
              </View>
              <Text style={styles.tapHint}>{t("tapPastry", { value: formatNumber(tapReward) })}</Text>
            </View>
            <Card style={styles.statsCard}>
              <View style={styles.statBlock}><Text style={styles.statLabel}>{t("totalBaked").toUpperCase()}</Text><View style={styles.statValueRow}><AssetImage source={GENERATED_ASSETS.butterBun} size={25} /><Text style={styles.statValue}>{formatNumber(state.totalBaked)}</Text></View><Text style={styles.statFoot}>{t("allTime")}</Text></View>
              <View style={styles.statDivider} />
              <View style={styles.statBlock}><Text style={styles.statLabel}>{t("autoBake").toUpperCase()}</Text><View style={styles.statValueRow}><ReferenceAsset kind="oven" size={27} /><Text style={styles.statValue}>{formatNumber(autoRate)}</Text></View><Text style={styles.statFoot}>{t("perSecond")}</Text></View>
            </Card>
            <Pressable onPress={() => setShowAdRewards(true)} style={({ pressed }) => [styles.nextCard, pressed && styles.pressed]}>
              <View><Text style={styles.nextLabel}>{t("adRewards")}</Text><Text style={styles.nextCopy}>{t("adBonus")}</Text></View><ReferenceAsset kind="star" size={27} />
            </Pressable>
            {upgradeOffer && upgradeOffer.expiresAt > Date.now() ? <Pressable onPress={() => setActiveScreen("upgrades")} style={({ pressed }) => [styles.nextCard, pressed && styles.pressed]}><View><Text style={styles.offerKicker}>{t("upgradeOffer")}</Text><Text style={styles.nextLabel}>{UPGRADES[upgradeOffer.index].name}</Text><Text style={styles.nextCopy}>{t("offerExpires")}</Text></View><ReferenceAsset kind={UPGRADES[upgradeOffer.index].icon} size={28} /></Pressable> : null}
          </ScrollView>
        )}

        {activeScreen === "upgrades" && <UpgradesScreen state={state} t={t} onBuy={(index) => { if (!STATIC_UI_PREVIEW) setState((previous) => buyUpgrade(previous, index)); }} />}
        {activeScreen === "recipes" && <RecipesScreen state={state} t={t} />}
        {activeScreen === "rebirth" && <RebirthScreen state={state} t={t} requirement={requirement} progress={progress} canRebirth={canRebirth} skipAvailable={rebirthSkipAvailable} onConfirm={() => setShowRebirthConfirm(true)} onSkipAd={handleRebirthSkip} />}
        {activeScreen === "prestige" && <PrestigeScreen state={state} t={t} onBuy={(index) => { if (!STATIC_UI_PREVIEW) setState((previous) => buyPrestige(previous, index)); }} />}

        <View style={styles.bottomNav}>
          <NavItem icon="bake" label={t("bake")} active={activeScreen === "bake"} onPress={() => setActiveScreen("bake")} />
          <NavItem icon="upgrades" label={t("upgrades")} active={activeScreen === "upgrades"} onPress={() => setActiveScreen("upgrades")} />
          <NavItem icon="recipes" label={t("recipes")} active={activeScreen === "recipes"} onPress={() => setActiveScreen("recipes")} />
          <NavItem icon="rebirth" label={t("rebirth")} active={activeScreen === "rebirth"} onPress={() => setActiveScreen("rebirth")} />
        </View>
      </View>

      <Modal transparent visible={Boolean(state.pendingOffline && !state.pendingOffline.claimed)} animationType="fade" onRequestClose={() => handleCollectOffline(false)}>
        <View style={styles.modalBackdrop}><View style={styles.modalCard}><ReferenceAsset kind="oven" size={46} /><Text style={styles.modalTitle}>{t("welcomeBack")}</Text><Text style={styles.modalSubtitle}>{t("awayFor", { value: formatDuration(offlineDuration) })}</Text><Text style={styles.modalBody}>{t("offlineBuns", { value: formatNumber(offlineReward) })}</Text><Text style={styles.adHint}>{t("adBonusDescription")}</Text><View style={styles.modalActions}><PillButton label={t("collect")} onPress={() => handleCollectOffline(false)} variant="secondary" /><PillButton label={t("doubleReward")} onPress={() => handleCollectOffline(true)} /></View></View></View>
      </Modal>

      <Modal transparent visible={showAdRewards} animationType="slide" onRequestClose={() => setShowAdRewards(false)}>
        <View style={styles.modalBackdrop}><View style={styles.modalCard}><View style={styles.modalHeader}><View><Text style={styles.modalTitle}>{t("rewards")}</Text><Text style={styles.modalSubtitle}>{t("adRewards")}</Text></View><Pressable onPress={() => setShowAdRewards(false)}><Ionicons name="close" size={24} color={colors.ink} /></Pressable></View><View style={styles.adOfferRow}><ReferenceAsset kind="bun" size={35} /><Text style={styles.adOfferLabel}>{t("extraBuns")}</Text><PillButton label={t("watchAd")} onPress={() => handleAdReward("buns")} disabled={adBusy} /></View><View style={styles.adOfferRow}><ReferenceAsset kind="star" size={35} /><Text style={styles.adOfferLabel}>{t("extraStars")}</Text><PillButton label={t("watchAd")} onPress={() => handleAdReward("stars")} disabled={adBusy} /></View><View style={styles.adOfferRow}><ReferenceAsset kind="glove" size={35} /><Text style={styles.adOfferLabel}>{t("temporaryBoost")} </Text><PillButton label={t("watchAd")} onPress={() => handleAdReward("boost")} disabled={adBusy} /></View></View></View>
      </Modal>

      <Modal transparent visible={showDaily} animationType="slide" onRequestClose={() => setShowDaily(false)}>
        <View style={styles.modalBackdrop}><View style={[styles.modalCard, styles.dailyModal]}><View style={styles.modalHeader}><View><Text style={styles.modalTitle}>{t("dailyTitle")}</Text><Text style={styles.modalSubtitle}>{t("dailyReward")}</Text></View><Pressable onPress={() => setShowDaily(false)}><Ionicons name="close" size={24} color={colors.ink} /></Pressable></View><View style={styles.rewardGrid}>{BALANCE.dailyRewards.map((reward, index) => { const isToday = index === state.dailyDay; const claimed = index < state.dailyDay || (index === state.dailyDay && state.dailyClaimed); return <View key={index} style={[styles.rewardDay, isToday && styles.rewardDayToday, claimed && styles.rewardDayClaimed]}><Text style={styles.rewardDayLabel}>{t("day", { value: index + 1 })}</Text>{index === 6 ? <ReferenceAsset kind="glove" size={31} /> : <AssetImage source={RECIPE_ASSET_BY_INDEX[0]} size={29} />}<Text style={styles.rewardAmount}>{index === 6 ? `+${reward} ★` : `+${reward}`}</Text>{claimed ? <Text style={styles.claimedText}>{t("claimed")}</Text> : isToday ? <Text style={styles.todayText}>{t("claim")}</Text> : null}</View>; })}</View><PillButton label={dailyAvailable ? t("claim") : t("claimed")} onPress={handleClaimDaily} disabled={!dailyAvailable} /></View></View>
      </Modal>

      <Modal transparent visible={showRebirthConfirm} animationType="fade" onRequestClose={() => setShowRebirthConfirm(false)}>
        <View style={styles.modalBackdrop}><View style={styles.modalCard}><ReferenceAsset kind="star" size={46} /><Text style={styles.modalTitle}>{t("confirmRebirth")}</Text><Text style={styles.modalBody}>{t("resetWarning")}</Text><View style={styles.confirmPreview}><Text style={styles.confirmLine}><Text style={styles.confirmStrong}>{t("expectedStars")}: </Text>+{starsForRebirth(state)} ★</Text><Text style={styles.confirmLine}><Text style={styles.confirmStrong}>{t("nextRecipe")}: </Text>{nextRecipe?.name ?? t("noMoreRecipes")}</Text></View><View style={styles.modalActions}><PillButton label={t("cancel")} onPress={() => setShowRebirthConfirm(false)} variant="secondary" /><PillButton label={t("confirm")} onPress={confirmRebirth} /></View></View></View>
      </Modal>

      <Modal transparent visible={showSettings} animationType="slide" onRequestClose={() => setShowSettings(false)}>
        <View style={styles.modalBackdrop}><View style={[styles.modalCard, styles.settingsModal]}><View style={styles.modalHeader}><View><Text style={styles.modalTitle}>{t("settings")}</Text><Text style={styles.modalSubtitle}>Make the bakery feel like yours.</Text></View><Pressable onPress={() => setShowSettings(false)}><Ionicons name="close" size={24} color={colors.ink} /></Pressable></View><SettingRow label={t("sound")} value={state.settings.sound} onChange={(value) => updateSetting("sound", value)} /><SettingRow label={t("music")} value={state.settings.music} onChange={(value) => updateSetting("music", value)} /><SettingRow label={t("vibration")} value={state.settings.vibration} onChange={(value) => updateSetting("vibration", value)} /><Text style={styles.settingSection}>{t("language")}</Text><View style={styles.languageRow}><PillButton label={t("english")} onPress={() => setState((previous) => ({ ...previous, settings: { ...previous.settings, language: "en" } }))} variant={locale === "en" ? "primary" : "secondary"} /><PillButton label={t("russian")} onPress={() => setState((previous) => ({ ...previous, settings: { ...previous.settings, language: "ru" } }))} variant={locale === "ru" ? "primary" : "secondary"} /></View><Pressable onPress={resetProgress} style={({ pressed }) => [styles.resetButton, pressed && styles.pressed]}><Ionicons name="trash-outline" size={18} color={colors.terracotta} /><Text style={styles.resetText}>{t("resetProgress")}</Text></Pressable></View></View>
      </Modal>

      {notice ? <View style={styles.toast}><Text style={styles.toastText}>{notice}</Text></View> : null}
    </ScreenContainer>
  );
}

function NavItem({ icon, label, active, onPress }: { icon: "bake" | "upgrades" | "recipes" | "rebirth"; label: string; active: boolean; onPress: () => void }) {
  return <Pressable onPress={onPress} style={({ pressed }) => [styles.navItem, active && styles.navItemActive, pressed && styles.pressed]}><ReferenceNavIcon kind={icon} size={24} active={active} /><Text style={[styles.navLabel, active && styles.navLabelActive]}>{label}</Text></Pressable>;
}

function UpgradesScreen({ state, t, onBuy }: { state: GameState; t: (key: string, params?: Record<string, string | number>) => string; onBuy: (index: number) => void }) {
  return <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}><SectionHeader title={t("upgradesTitle")} /><View style={styles.balanceBanner}><AssetImage source={GENERATED_ASSETS.butterBun} size={36} /><View><Text style={styles.balanceBannerValue}>{formatNumber(state.currentBuns)} {t("buns")}</Text></View></View>{UPGRADES.map((upgrade, index) => { const level = state.upgradeLevels[index]; const cost = upgradeCost(upgrade, level); const isMaxed = level >= upgrade.maxLevel; const locked = upgrade.unlockAtRebirth > state.rebirthCount; return <Card key={upgrade.id} style={[styles.listCard, locked && styles.recipeLocked]}><View style={styles.cardIcon}><ReferenceAsset kind={upgrade.icon} size={31} /></View><View style={styles.listCardCopy}><Text style={styles.listCardTitle}>{upgrade.name}</Text><Text style={styles.levelText}>{locked ? t("requiresRebirth", { value: upgrade.unlockAtRebirth }) : `${t("level", { value: level })} · ${upgrade.unit}`}</Text></View><Pressable disabled={locked || isMaxed || state.currentBuns < cost} onPress={() => onBuy(index)} style={({ pressed }) => [styles.buyButton, (locked || isMaxed || state.currentBuns < cost) && styles.buyButtonDisabled, pressed && styles.pressed]}><Text style={styles.buyButtonTitle}>{locked ? t("locked") : isMaxed ? t("maxed") : t("buy")}</Text>{!locked && !isMaxed ? <Text style={styles.buyButtonCost}>{formatNumber(cost)} Buns</Text> : null}</Pressable></Card>; })}</ScrollView>;
}

function RecipesScreen({ state, t }: { state: GameState; t: (key: string, params?: Record<string, string | number>) => string }) {
  return <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}><SectionHeader title={t("recipesTitle")} subtitle={t("recipesSubtitle")} />{RECIPES.map((recipe, index) => { const unlocked = index <= state.highestUnlockedRecipeIndex; const current = index === state.currentRecipeIndex; return <Card key={recipe.id} style={[styles.recipeCard, !unlocked && styles.recipeLocked]}><View style={[styles.recipeBadge, { backgroundColor: unlocked ? recipe.accent : colors.locked }, !unlocked && styles.recipeBadgeLocked]}><PastryArtwork index={index} size={43} />{!unlocked ? <View style={styles.lockBadge}><Ionicons name="lock-closed" size={11} color={colors.white} /></View> : null}</View><View style={styles.recipeCopy}><View style={styles.recipeTitleRow}><Text style={styles.listCardTitle}>{recipe.name}</Text>{current ? <Text style={styles.currentBadge}>{t("current")}</Text> : null}</View>      <Text style={styles.multiplierText}>{unlocked ? `×${recipe.multiplier} income` : t("locked")}</Text></View></Card>; })}</ScrollView>;
}

function RebirthScreen({ state, t, requirement, progress, canRebirth, skipAvailable, onConfirm, onSkipAd }: { state: GameState; t: (key: string, params?: Record<string, string | number>) => string; requirement: number; progress: number; canRebirth: boolean; skipAvailable: boolean; onConfirm: () => void; onSkipAd: () => void }) {
  const current = RECIPES[state.currentRecipeIndex];
  const next = RECIPES[state.currentRecipeIndex + 1];
  return <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}><SectionHeader title={t("rebirthTitle")} subtitle={t("rebirthSubtitle")} /><View style={styles.rebirthHero}><View style={[styles.recipeBadge, styles.rebirthBadge, { backgroundColor: current.accent }]}><PastryArtwork index={state.currentRecipeIndex} size={78} /></View><Ionicons name="arrow-forward" size={22} color={colors.muted} /><View style={[styles.recipeBadge, styles.rebirthBadge, { backgroundColor: next?.accent ?? colors.locked }]}>{next ? <PastryArtwork index={state.currentRecipeIndex + 1} size={78} /> : <ReferenceAsset kind="star" size={52} />}</View></View><View style={styles.rebirthNames}><View><Text style={styles.smallCaps}>{t("current")}</Text><Text style={styles.rebirthRecipeName}>{current.name}</Text></View><View style={{ alignItems: "flex-end" }}><Text style={styles.smallCaps}>{t("nextRecipe")}</Text><Text style={styles.rebirthRecipeName}>{next?.name ?? t("noMoreRecipes")}</Text></View></View><Card style={styles.progressCard}><View style={styles.progressHeader}><Text style={styles.statLabel}>{t("requires", { value: formatNumber(requirement) })}</Text><Text style={styles.progressValue}>{formatNumber(state.currentBuns)} / {formatNumber(requirement)}</Text></View><View style={styles.progressTrack}><View style={[styles.progressFill, { width: `${Math.round(progress * 100)}%` }]} /></View><View style={styles.rewardPreview}><Text style={styles.rewardPreviewLabel}>{t("expectedStars")}</Text><Text style={styles.rewardPreviewValue}>+{starsForRebirth(state)} ★</Text></View></Card><View style={[styles.readyBanner, canRebirth ? styles.readyBannerOn : styles.readyBannerOff]}><Ionicons name={canRebirth ? "sparkles" : "time-outline"} size={21} color={canRebirth ? colors.green : colors.muted} /><Text style={[styles.readyBannerText, canRebirth && { color: colors.green }]}>{canRebirth ? t("ready") : t("notReady")}</Text></View><Card style={styles.warningCard}><Ionicons name="refresh-circle-outline" size={22} color={colors.terracotta} /><Text style={styles.warningText}>{t("resetWarning")}</Text></Card><PillButton label={next ? t("confirmRebirth") : t("noMoreRecipes")} onPress={onConfirm} disabled={!canRebirth || !next} variant={canRebirth ? "primary" : "secondary"} />{skipAvailable ? <PillButton label={t("watchAdSkip")} onPress={onSkipAd} disabled={false} variant="secondary" /> : null}</ScrollView>;
}

function PrestigeScreen({ state, t, onBuy }: { state: GameState; t: (key: string, params?: Record<string, string | number>) => string; onBuy: (index: number) => void }) {
  return <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.screenContent}><SectionHeader title={t("prestigeTitle")} /><View style={styles.starsBanner}><ReferenceAsset kind="star" size={38} /><View><Text style={styles.starsBannerValue}>{formatNumber(state.stars)} {t("stars")}</Text></View></View>{PRESTIGE_UPGRADES.map((upgrade, index) => { const level = state.prestigeLevels[index]; const cost = upgradeCost(upgrade, level); const maxed = level >= upgrade.maxLevel; return <Card key={upgrade.id} style={styles.listCard}><View style={[styles.cardIcon, styles.starIcon]}><ReferenceAsset kind="star" size={31} /></View><View style={styles.listCardCopy}><Text style={styles.listCardTitle}>{upgrade.name}</Text><Text style={styles.levelText}>{t("level", { value: level })} · {upgrade.unit}</Text></View><Pressable disabled={maxed || state.stars < cost} onPress={() => onBuy(index)} style={({ pressed }) => [styles.buyButton, (maxed || state.stars < cost) && styles.buyButtonDisabled, pressed && styles.pressed]}><Text style={styles.buyButtonTitle}>{maxed ? t("maxed") : t("buy")}</Text>{!maxed ? <Text style={styles.buyButtonCost}>{cost} ★</Text> : null}</Pressable></Card>; })}</ScrollView>;
}

function SectionHeader({ title, subtitle }: { title: string; subtitle?: string }) { return <View style={styles.sectionHeader}><Text style={styles.sectionTitle}>{title}</Text>{subtitle ? <Text style={styles.sectionSubtitle}>{subtitle}</Text> : null}</View>; }
function SettingRow({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) { return <View style={styles.settingRow}><Text style={styles.settingLabel}>{label}</Text><Switch value={value} onValueChange={onChange} trackColor={{ false: colors.border, true: colors.bun }} thumbColor={value ? colors.ink : colors.white} /> </View>; }

const styles = StyleSheet.create({
  appShell: { flex: 1, backgroundColor: colors.background },
  topBar: { flexDirection: "row", alignItems: "center", gap: 12, backgroundColor: colors.surface, borderBottomWidth: 2, borderBottomColor: colors.ink, borderBottomLeftRadius: 24, borderBottomRightRadius: 24, paddingHorizontal: 17, paddingVertical: 17, minHeight: 92 },
  brandMark: { width: 46, height: 46, borderRadius: 23, backgroundColor: colors.bun, borderWidth: 2, borderColor: colors.ink, alignItems: "center", justifyContent: "center" },
  brandEmoji: { fontSize: 24 },
  resourceChip: { flex: 1, flexDirection: "row", alignItems: "center", gap: 9, minWidth: 94 },
  resourceIcon: { fontSize: 22 },
  resourceValue: { color: colors.ink, fontSize: 24, fontWeight: "900", lineHeight: 26 },
  resourceLabel: { color: colors.ink, fontSize: 11, fontWeight: "900", letterSpacing: 1.2, textTransform: "uppercase" },
  topDivider: { height: 35, width: 2, backgroundColor: colors.ink },
  settingsButton: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  scrollContent: { paddingHorizontal: 15, paddingTop: 18, paddingBottom: 100 },
  dailyRow: { alignItems: "flex-start" },
  dailyButton: { flexDirection: "row", alignItems: "center", gap: 10, backgroundColor: colors.terracotta, borderWidth: 2, borderColor: colors.ink, borderRadius: 22, paddingHorizontal: 14, paddingVertical: 9, shadowColor: colors.ink, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.2, shadowRadius: 0, elevation: 3 },
  dailyText: { color: colors.white, fontSize: 13, fontWeight: "900", letterSpacing: 0.5 },
  dailySubtext: { color: "#FFE6DC", fontSize: 10, fontWeight: "700", marginTop: 2 },
  readyDot: { width: 9, height: 9, borderRadius: 5, backgroundColor: colors.bun, marginLeft: 2 },
  heroBlock: { alignItems: "center", paddingTop: 24 },
  eyebrow: { color: colors.muted, fontSize: 11, fontWeight: "900", letterSpacing: 1.4 },
  heroTitle: { color: colors.ink, fontSize: 34, fontWeight: "900", letterSpacing: 1.2, marginTop: 6 },
  sparkles: { height: 25, flexDirection: "row", alignItems: "center", gap: 8, marginTop: 2 },
  sparkle: { color: colors.bun, fontSize: 25 },
  sparkleSmall: { color: colors.terracotta, fontSize: 15 },
  pastryStage: { height: 255, width: "100%", alignItems: "center", justifyContent: "center", position: "relative" },
  pastryButton: { width: 206, height: 206, alignItems: "center", justifyContent: "center" },
  pastryButtonPressed: { opacity: 0.82, transform: [{ scale: 0.98 }] },
  pastryEmoji: { fontSize: 100, textAlign: "center", transform: [{ rotate: "-8deg" }] },
  pastrySlash: { position: "absolute", width: 74, height: 21, borderWidth: 4, borderColor: colors.ink, borderRadius: 14, top: 58, left: 71, transform: [{ rotate: "-17deg" }] },
  pastryShine: { position: "absolute", width: 22, height: 8, borderTopWidth: 3, borderColor: "#FFF0C1", top: 43, left: 60, transform: [{ rotate: "-22deg" }] },
  floatingReward: { position: "absolute", top: 23, color: colors.terracotta, fontSize: 22, fontWeight: "900", zIndex: 3 },
  tapHint: { color: colors.ink, fontSize: 17, fontWeight: "800", marginTop: 0 },
  recipeDescription: { color: colors.muted, fontSize: 12, fontWeight: "600", marginTop: 5, textAlign: "center" },
  card: { backgroundColor: colors.white, borderWidth: 2, borderColor: colors.ink, borderRadius: 22, padding: 15, shadowColor: colors.ink, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 0, elevation: 3 },
  statsCard: { marginTop: 18, flexDirection: "row", alignItems: "center", paddingVertical: 17 },
  statBlock: { flex: 1, alignItems: "center" },
  statDivider: { width: 2, height: 70, backgroundColor: colors.ink },
  statLabel: { color: colors.ink, fontSize: 11, fontWeight: "900", letterSpacing: 0.7 },
  statValueRow: { flexDirection: "row", alignItems: "center", gap: 6, marginTop: 5 },
  statIcon: { fontSize: 22 },
  statValue: { color: colors.ink, fontSize: 28, fontWeight: "900" },
  statFoot: { color: colors.terracotta, fontSize: 11, fontWeight: "800", marginTop: 1 },
  nextCard: { marginTop: 14, backgroundColor: colors.bunLight, borderWidth: 2, borderColor: colors.ink, borderRadius: 20, padding: 15, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  offerKicker: { color: colors.terracotta, fontSize: 10, fontWeight: "900", letterSpacing: 1, textTransform: "uppercase" },
  nextLabel: { color: colors.ink, fontSize: 17, fontWeight: "900" },
  nextCopy: { color: colors.muted, fontSize: 11, fontWeight: "600", marginTop: 3, maxWidth: 245 },
  bottomNav: { position: "absolute", left: 10, right: 10, bottom: 8, minHeight: 72, backgroundColor: colors.white, borderWidth: 2, borderColor: colors.ink, borderRadius: 24, flexDirection: "row", alignItems: "center", justifyContent: "space-around", paddingHorizontal: 5, shadowColor: colors.ink, shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.14, shadowRadius: 0, elevation: 5 },
  navItem: { alignItems: "center", justifyContent: "center", borderRadius: 18, minWidth: 72, minHeight: 60, paddingHorizontal: 8 },
  navItemActive: { backgroundColor: colors.bun },
  navLabel: { color: colors.muted, fontSize: 10, fontWeight: "800", marginTop: 3 },
  navLabelActive: { color: colors.ink, fontWeight: "900" },
  screenContent: { paddingHorizontal: 15, paddingTop: 25, paddingBottom: 105 },
  sectionHeader: { marginBottom: 17 },
  sectionTitle: { color: colors.ink, fontSize: 30, lineHeight: 35, fontWeight: "900" },
  sectionSubtitle: { color: colors.muted, fontSize: 13, lineHeight: 19, fontWeight: "600", marginTop: 5 },
  balanceBanner: { backgroundColor: colors.bunLight, borderWidth: 2, borderColor: colors.ink, borderRadius: 18, padding: 13, flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  balanceBannerIcon: { fontSize: 30 },
  balanceBannerValue: { color: colors.ink, fontSize: 19, fontWeight: "900" },
  balanceBannerCaption: { color: colors.muted, fontSize: 11, fontWeight: "700", marginTop: 2 },
  listCard: { flexDirection: "row", alignItems: "center", marginBottom: 11, padding: 12 },
  cardIcon: { width: 44, height: 44, borderRadius: 14, backgroundColor: colors.bunLight, alignItems: "center", justifyContent: "center", marginRight: 10 },
  cardIconText: { color: colors.terracotta, fontSize: 23, fontWeight: "900" },
  starIcon: { backgroundColor: "#FFF0B7" },
  listCardCopy: { flex: 1, paddingRight: 4 },
  listCardTitle: { color: colors.ink, fontSize: 16, fontWeight: "900" },
  listCardDescription: { color: colors.muted, fontSize: 11, lineHeight: 15, fontWeight: "600", marginTop: 3 },
  levelText: { color: colors.terracotta, fontSize: 11, fontWeight: "800", marginTop: 5 },
  buyButton: { backgroundColor: colors.bun, borderWidth: 1.5, borderColor: colors.ink, borderRadius: 13, minWidth: 68, alignItems: "center", paddingHorizontal: 7, paddingVertical: 7 },
  buyButtonDisabled: { backgroundColor: colors.border, borderColor: colors.locked },
  buyButtonTitle: { color: colors.ink, fontSize: 11, fontWeight: "900" },
  buyButtonCost: { color: colors.muted, fontSize: 9, fontWeight: "800", marginTop: 2 },
  infoStrip: { backgroundColor: colors.surface, borderRadius: 16, padding: 12, flexDirection: "row", gap: 8, alignItems: "flex-start", marginTop: 4 },
  infoStripText: { flex: 1, color: colors.muted, fontSize: 11, lineHeight: 16, fontWeight: "600" },
  recipeCard: { flexDirection: "row", alignItems: "center", marginBottom: 11, padding: 12 },
  recipeLocked: { opacity: 0.58 },
  recipeBadge: { width: 58, height: 58, borderRadius: 18, borderWidth: 2, borderColor: colors.ink, alignItems: "center", justifyContent: "center", marginRight: 12, overflow: "hidden", position: "relative" },
  recipeBadgeLocked: { opacity: 0.62 },
  lockBadge: { position: "absolute", right: 3, bottom: 3, width: 18, height: 18, borderRadius: 9, backgroundColor: colors.ink, alignItems: "center", justifyContent: "center" },
  rebirthBadge: { width: 88, height: 88, borderRadius: 22, marginRight: 0 },
  recipeEmoji: { fontSize: 32 },
  recipeCopy: { flex: 1 },
  recipeTitleRow: { flexDirection: "row", alignItems: "center", gap: 7 },
  currentBadge: { color: colors.green, backgroundColor: "#E3F2E4", borderRadius: 7, paddingHorizontal: 6, paddingVertical: 3, fontSize: 9, fontWeight: "900", textTransform: "uppercase" },
  multiplierText: { color: colors.terracotta, fontSize: 12, fontWeight: "900", marginTop: 5 },
  rebirthHero: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18, marginBottom: 10 },
  rebirthNames: { flexDirection: "row", justifyContent: "space-between", marginBottom: 17 },
  smallCaps: { color: colors.muted, fontSize: 10, fontWeight: "900", letterSpacing: 1, textTransform: "uppercase" },
  rebirthRecipeName: { color: colors.ink, fontSize: 16, fontWeight: "900", marginTop: 4 },
  progressCard: { marginBottom: 12 },
  progressHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  progressValue: { color: colors.terracotta, fontSize: 12, fontWeight: "900" },
  progressTrack: { backgroundColor: colors.bunLight, height: 14, borderRadius: 8, overflow: "hidden", marginTop: 12, borderWidth: 1, borderColor: colors.border },
  progressFill: { height: "100%", backgroundColor: colors.bun, borderRadius: 8 },
  rewardPreview: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 15 },
  rewardPreviewLabel: { color: colors.muted, fontSize: 12, fontWeight: "800" },
  rewardPreviewValue: { color: colors.ink, fontSize: 22, fontWeight: "900" },
  readyBanner: { borderRadius: 15, padding: 12, flexDirection: "row", gap: 8, alignItems: "center", marginBottom: 12 },
  readyBannerOn: { backgroundColor: "#E3F2E4" },
  readyBannerOff: { backgroundColor: colors.surface },
  readyBannerText: { color: colors.muted, fontSize: 13, fontWeight: "900" },
  warningCard: { flexDirection: "row", gap: 9, alignItems: "flex-start", marginBottom: 15, backgroundColor: "#FFF0E8", borderColor: colors.terracotta },
  warningText: { color: colors.muted, flex: 1, fontSize: 12, lineHeight: 17, fontWeight: "600" },
  starsBanner: { backgroundColor: "#FFF0B7", borderWidth: 2, borderColor: colors.ink, borderRadius: 18, padding: 13, flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 12 },
  starsBannerIcon: { color: colors.terracotta, fontSize: 35 },
  starsBannerValue: { color: colors.ink, fontSize: 19, fontWeight: "900" },
  starsBannerCaption: { color: colors.muted, fontSize: 11, fontWeight: "700", marginTop: 2 },
  pillButton: { flexDirection: "row", gap: 7, alignItems: "center", justifyContent: "center", backgroundColor: colors.bun, borderWidth: 2, borderColor: colors.ink, borderRadius: 15, paddingVertical: 12, paddingHorizontal: 17, minHeight: 46, shadowColor: colors.ink, shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.15, shadowRadius: 0, elevation: 3 },
  pillSecondary: { backgroundColor: colors.terracotta, borderColor: colors.ink },
  pillDanger: { backgroundColor: colors.terracotta },
  pillText: { color: colors.ink, fontSize: 13, fontWeight: "900" },
  pillTextLight: { color: colors.white },
  disabled: { opacity: 0.55 },
  pressed: { opacity: 0.78, transform: [{ scale: 0.98 }] },
  modalBackdrop: { flex: 1, backgroundColor: "rgba(46,26,18,0.42)", alignItems: "center", justifyContent: "center", padding: 18 },
  modalCard: { backgroundColor: colors.background, borderWidth: 2, borderColor: colors.ink, borderRadius: 26, width: "100%", padding: 21, shadowColor: colors.ink, shadowOffset: { width: 0, height: 6 }, shadowOpacity: 0.25, shadowRadius: 0, elevation: 8 },
  dailyModal: { maxHeight: "86%" },
  settingsModal: { alignSelf: "flex-end" },
  modalIcon: { fontSize: 43, textAlign: "center", marginBottom: 6 },
  modalTitle: { color: colors.ink, fontSize: 25, fontWeight: "900" },
  modalSubtitle: { color: colors.muted, fontSize: 13, fontWeight: "700", marginTop: 3 },
  modalBody: { color: colors.ink, fontSize: 15, lineHeight: 22, fontWeight: "700", textAlign: "center", marginVertical: 15 },
  adHint: { color: colors.muted, fontSize: 11, textAlign: "center", lineHeight: 16, fontWeight: "600", marginBottom: 14 },
  modalActions: { flexDirection: "row", gap: 9 },
  adOfferRow: { flexDirection: "row", alignItems: "center", gap: 9, borderBottomWidth: 1, borderBottomColor: colors.border, paddingVertical: 10 },
  adOfferLabel: { flex: 1, color: colors.ink, fontSize: 13, fontWeight: "900" },
  modalHeader: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", marginBottom: 17 },
  rewardGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "space-between", marginBottom: 17 },
  rewardDay: { width: "30.8%", minHeight: 96, backgroundColor: colors.surface, borderRadius: 15, padding: 8, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: colors.border },
  rewardDayToday: { backgroundColor: colors.bunLight, borderWidth: 2, borderColor: colors.ink },
  rewardDayClaimed: { backgroundColor: "#E3F2E4", borderColor: colors.green },
  rewardDayLabel: { color: colors.muted, fontSize: 9, fontWeight: "900", textTransform: "uppercase" },
  rewardDayIcon: { fontSize: 25, marginVertical: 3 },
  rewardAmount: { color: colors.ink, fontSize: 11, fontWeight: "900" },
  claimedText: { color: colors.green, fontSize: 9, fontWeight: "900", marginTop: 3 },
  todayText: { color: colors.terracotta, fontSize: 9, fontWeight: "900", marginTop: 3 },
  confirmPreview: { backgroundColor: colors.surface, borderRadius: 15, padding: 12, marginBottom: 15 },
  confirmLine: { color: colors.muted, fontSize: 13, fontWeight: "700", marginVertical: 2 },
  confirmStrong: { color: colors.ink, fontWeight: "900" },
  settingRow: { minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: 1, borderBottomColor: colors.border },
  settingLabel: { color: colors.ink, fontSize: 14, fontWeight: "800" },
  settingSection: { color: colors.muted, fontSize: 11, fontWeight: "900", letterSpacing: 0.8, textTransform: "uppercase", marginTop: 18, marginBottom: 9 },
  languageRow: { flexDirection: "row", gap: 9 },
  resetButton: { flexDirection: "row", alignItems: "center", gap: 8, justifyContent: "center", paddingVertical: 14, marginTop: 17, borderTopWidth: 1, borderTopColor: colors.border },
  resetText: { color: colors.terracotta, fontSize: 13, fontWeight: "900" },
  toast: { position: "absolute", left: 30, right: 30, bottom: 95, backgroundColor: colors.ink, borderRadius: 15, padding: 12, alignItems: "center" },
  toastText: { color: colors.white, fontSize: 12, fontWeight: "800" },
  loading: { flex: 1, alignItems: "center", justifyContent: "center", backgroundColor: colors.background },
  loadingMark: { fontSize: 64 },
  loadingText: { color: colors.ink, fontWeight: "800", fontSize: 16, marginTop: 12 },
});
