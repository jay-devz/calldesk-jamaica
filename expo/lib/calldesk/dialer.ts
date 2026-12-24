import { requireOptionalNativeModule } from "expo";
import type * as IntentLauncherModule from "expo-intent-launcher";
import { Linking, PermissionsAndroid, Platform } from "react-native";

import { telUri } from "./logic";

// Android only, and only in a build that includes it: a plain import would close an older build at launch.
const IntentLauncher: typeof IntentLauncherModule | null =
  Platform.OS === "android" && requireOptionalNativeModule("ExpoIntentLauncher") ? require("expo-intent-launcher") : null;

/** direct: the call was placed by the app. dialer: the phone's dialer was opened with the number. none: this device cannot call. */
export type DialResult = "direct" | "dialer" | "none";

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

/** Calls the number directly where Android allows it, and otherwise opens the dialer with the number filled in. */
export async function placeCall(phone: string): Promise<DialResult> {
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
