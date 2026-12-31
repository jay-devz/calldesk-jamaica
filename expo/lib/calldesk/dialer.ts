import { requireOptionalNativeModule } from "expo";
import type * as IntentLauncherModule from "expo-intent-launcher";
import { useEffect, useState } from "react";
import { Linking, PermissionsAndroid, Platform } from "react-native";

import CalldeskDialer, { type CurrentCall } from "@/modules/calldesk-dialer";

import { telUri } from "./logic";

// Android only, and only in a build that includes it: a plain import would close an older build at launch.
const IntentLauncher: typeof IntentLauncherModule | null =
  Platform.OS === "android" && requireOptionalNativeModule("ExpoIntentLauncher") ? require("expo-intent-launcher") : null;

export type { CurrentCall };

/** Jamaica's police and fire/ambulance numbers, and the international ones. */
const EMERGENCY = ["110", "119", "112", "911"];

/** incall: placed by CallDesk as the phone app. direct: the call was placed by the app. dialer: the phone's dialer was opened with the number. none: this device cannot call. */
export type DialResult = "incall" | "direct" | "dialer" | "none";

/** Whether this build can place a call itself (Android, with the phone permission still to be granted). */
export const directCallSupported = IntentLauncher !== null;

export async function directCallAllowed(): Promise<boolean> {
  if (!IntentLauncher) return false;
  return PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CALL_PHONE).catch(() => false);
}

async function askDirectCall(): Promise<boolean> {
  if (!IntentLauncher) return false;
  try {
    if (await PermissionsAndroid.check(PermissionsAndroid.PERMISSIONS.CALL_PHONE)) return true;
    const answer = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.CALL_PHONE, {
      title: "Let CallDesk place calls",
      message: "CallDesk calls each lead for you, so you never have to tap the number. Without this it opens the dialer instead.",
      buttonPositive: "Continue",
    });
    return answer === PermissionsAndroid.RESULTS.GRANTED;
  } catch {
    return false;
  }
}

async function openDialer(phone: string): Promise<DialResult> {
  if (Platform.OS === "web") return "none";
  try {
    await Linking.openURL(telUri(phone));
    return "dialer";
  } catch {
    return "none";
  }
}

/** Whether this build can be made the phone app. */
export const inCallSupported = CalldeskDialer !== null;

export async function isDefaultDialer(): Promise<boolean> {
  return CalldeskDialer ? CalldeskDialer.isDefaultDialer().catch(() => false) : false;
}

/** Asks Android to make CallDesk the phone app. False when declined or not possible. */
export async function requestDefaultDialer(): Promise<boolean> {
  if (!CalldeskDialer) return false;
  try {
    const granted = await CalldeskDialer.requestDefaultDialer();
    // Without this, Android 13+ cannot show the incoming call.
    if (granted && Number(Platform.Version) >= 33) await PermissionsAndroid.request("android.permission.POST_NOTIFICATIONS");
    return granted;
  } catch {
    return false;
  }
}

/** The call in progress: undefined until first read, null when there has been none. A finished call stays as "disconnected". */
export function useCurrentCall(): CurrentCall | null | undefined {
  const [call, setCall] = useState<CurrentCall | null | undefined>(CalldeskDialer ? undefined : null);
  useEffect(() => {
    if (!CalldeskDialer) return;
    let heard = false;
    const sub = CalldeskDialer.addListener("onCallChanged", (next) => {
      heard = true;
      setCall(next);
    });
    CalldeskDialer.getCurrentCall()
      .catch(() => null)
      .then((found) => {
        if (!heard) setCall(found);
      });
    return () => sub.remove();
  }, []);
  return call;
}

const ignore = () => {};

export const callControls = {
  answer: () => void CalldeskDialer?.answer().catch(ignore),
  reject: () => void CalldeskDialer?.reject().catch(ignore),
  hangUp: () => void CalldeskDialer?.hangUp().catch(ignore),
  setMuted: (on: boolean) => void CalldeskDialer?.setMuted(on).catch(ignore),
  setSpeaker: (on: boolean) => void CalldeskDialer?.setSpeaker(on).catch(ignore),
  setHold: (on: boolean) => void CalldeskDialer?.setHold(on).catch(ignore),
  sendDtmf: (digit: string) => void CalldeskDialer?.sendDtmf(digit).catch(ignore),
};

/**
 * Places the call inside CallDesk when it is the phone app; else directly where Android allows it; else opens the
 * dialer with the number filled in.
 */
export async function placeCall(phone: string): Promise<DialResult> {
  if (CalldeskDialer && (await isDefaultDialer())) {
    try {
      await CalldeskDialer.placeCall(telUri(phone).slice("tel:".length));
      return "incall";
    } catch {
      // Fall through to the ways that worked before.
    }
  }
  // Only the system may place an emergency call for another app: go straight there, with no permission prompt.
  if (EMERGENCY.includes(phone.replace(/\D/g, ""))) return openDialer(phone);
  if (IntentLauncher && (await askDirectCall())) {
    try {
      // Resolves only when the call screen closes, so it is not awaited; a refusal falls back to the dialer.
      IntentLauncher.startActivityAsync("android.intent.action.CALL", { data: telUri(phone) }).catch(() => openDialer(phone));
      return "direct";
    } catch {
      return openDialer(phone);
    }
  }
  return openDialer(phone);
}
