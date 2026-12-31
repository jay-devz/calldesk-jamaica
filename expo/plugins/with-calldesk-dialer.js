const { AndroidConfig, withAndroidManifest } = require("expo/config-plugins");

const PKG = "expo.modules.calldeskdialer";

const PERMISSIONS = [
  "android.permission.CALL_PHONE",
  "android.permission.READ_PHONE_STATE",
  "android.permission.USE_FULL_SCREEN_INTENT",
  "android.permission.POST_NOTIFICATIONS",
  // For the proximity wake lock that blanks the screen at the ear.
  "android.permission.WAKE_LOCK",
];

const name = (value) => ({ $: { "android:name": value } });

/** Replaces an entry of the same name, so running prebuild again does not duplicate it. */
function upsert(list = [], entry) {
  return [...list.filter((item) => item.$["android:name"] !== entry.$["android:name"]), entry];
}

const screen = {
  "android:theme": "@android:style/Theme.Material.NoActionBar",
  "android:excludeFromRecents": "true",
};

/** Everything Android needs before CallDesk can be the default phone app. */
function withCalldeskManifest(config) {
  return withAndroidManifest(config, (config) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(config.modResults);

    app.service = upsert(app.service, {
      $: {
        "android:name": `${PKG}.CallDeskInCallService`,
        "android:permission": "android.permission.BIND_INCALL_SERVICE",
        "android:exported": "true",
      },
      "meta-data": [{ $: { "android:name": "android.telecom.IN_CALL_SERVICE_UI", "android:value": "true" } }],
      "intent-filter": [{ action: [name("android.telecom.InCallService")] }],
    });

    app.activity = upsert(app.activity, {
      $: {
        "android:name": `${PKG}.DialPadActivity`,
        "android:exported": "true",
        ...screen,
      },
      "intent-filter": [
        { action: [name("android.intent.action.DIAL")], category: [name("android.intent.category.DEFAULT")] },
        {
          action: [name("android.intent.action.DIAL"), name("android.intent.action.VIEW")],
          category: [name("android.intent.category.DEFAULT"), name("android.intent.category.BROWSABLE")],
          data: [{ $: { "android:scheme": "tel" } }],
        },
      ],
    });

    app.activity = upsert(app.activity, {
      $: {
        "android:name": `${PKG}.IncomingCallActivity`,
        "android:exported": "false",
        "android:launchMode": "singleTask",
        "android:taskAffinity": "",
        "android:showWhenLocked": "true",
        "android:turnScreenOn": "true",
        ...screen,
      },
    });

    app.receiver = upsert(app.receiver, {
      $: { "android:name": `${PKG}.CallActionReceiver`, "android:exported": "false" },
    });

    return config;
  });
}

module.exports = function withCalldeskDialer(config) {
  return withCalldeskManifest(AndroidConfig.Permissions.withPermissions(config, PERMISSIONS));
};
