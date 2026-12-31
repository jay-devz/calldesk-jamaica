# CallDesk Jamaica

Android app for making cold calls to small businesses in Jamaica: Today, Leads, Scripts, Stats, Settings and auto-dial. It can be set as the phone app, so calls happen on its own call screen. Data is stored on the phone; no sign-in or backend.

## Updating the app

Read [UPDATING.md](UPDATING.md) first. AI assistants: walk the owner through it one step at a time.

## Project layout

- `expo/`: the app. Run all commands from this folder.
- `expo/modules/calldesk-dialer/` and `expo/plugins/with-calldesk-dialer.js`: the Android call screen (Kotlin). Not edited through Lovable.

Built with [Lovable](https://lovable.dev/projects/9e9268e8-7539-4bd0-9b04-c890685fba5e); changes pushed to `main` sync both ways.
```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
