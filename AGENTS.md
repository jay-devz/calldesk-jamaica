
## CallDesk (expo/)
- The app is the Expo phone app in `expo/`; there is no web app or backend. Why: the owner wants everything on the device, with no sign-in.
- All data goes through `expo/lib/calldesk/store.ts` (AsyncStorage, calls stored one month per key). Why: one place owns saving, so screens never write storage themselves.
- Rules that compute or decide (import, call order, streak, rates, best hour, CSV) live in `expo/lib/calldesk/logic.ts`, pure and tested by `logic.test.ts` with `bun test`. Why: they are the owner's rules and must stay testable without a phone.
- Calls are placed only through `expo/lib/calldesk/dialer.ts`, which falls back to the dialer when direct calling is unavailable or refused. Why: one fallback path for every Call button.
- Both color schemes share one dark palette in `expo/global.css` and `expo/lib/theme.ts`. Why: the app is used in the dark.
- `expo/modules/calldesk-dialer` is the Android Kotlin module for CallDesk as default phone app (InCallService, incoming and dial pad screens), with its manifest written by `expo/plugins/with-calldesk-dialer.js`; screens reach it only through `dialer.ts`.
