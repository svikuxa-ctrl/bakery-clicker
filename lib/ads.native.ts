import { AdEventType, InterstitialAd, RewardedAd, RewardedAdEventType } from "react-native-google-mobile-ads";
import { shouldDoubleReward } from "./ad-policy";

const TEST_REWARDED_ID = "ca-app-pub-3940256099942544/5224354917";

export async function showInterstitialAd(): Promise<boolean> {
  const ad = InterstitialAd.createForAdRequest("ca-app-pub-3940256099942544/1033173712", { requestNonPersonalizedAdsOnly: true });
  return await new Promise<boolean>((resolve) => {
    let settled = false;
    let timeout: ReturnType<typeof setTimeout>;
    const cleanups: Array<() => void> = [];
    const finish = (shown: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      cleanups.forEach((cleanup) => cleanup());
      resolve(shown);
    };
    cleanups.push(ad.addAdEventListener(AdEventType.LOADED, () => { ad.show().catch(() => finish(false)); }));
    cleanups.push(ad.addAdEventListener(AdEventType.CLOSED, () => finish(true)));
    cleanups.push(ad.addAdEventListener(AdEventType.ERROR, () => finish(false)));
    timeout = setTimeout(() => finish(false), 12000);
    ad.load();
  });
}

export async function showRewardedAd(): Promise<boolean> {
  const ad = RewardedAd.createForAdRequest(TEST_REWARDED_ID, { requestNonPersonalizedAdsOnly: true });
  return await new Promise<boolean>((resolve) => {
    let settled = false;
    let timeout: ReturnType<typeof setTimeout>;
    const cleanups: Array<() => void> = [];
    const finish = (earned: boolean) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      cleanups.forEach((cleanup) => cleanup());
      resolve(shouldDoubleReward(true, earned));
    };
    cleanups.push(ad.addAdEventListener(RewardedAdEventType.LOADED, () => { ad.show().catch(() => finish(false)); }));
    cleanups.push(ad.addAdEventListener(RewardedAdEventType.EARNED_REWARD, () => finish(true)));
    cleanups.push(ad.addAdEventListener(AdEventType.CLOSED, () => finish(false)));
    cleanups.push(ad.addAdEventListener(AdEventType.ERROR, () => finish(false)));
    timeout = setTimeout(() => finish(false), 12000);
    ad.load();
  });
}
