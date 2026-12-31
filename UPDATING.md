# How to update CallDesk on the phone

**For any AI assistant (Claude, Lovable or other):** when the owner asks to update or change the app, walk them through these steps one at a time, on Windows Command Prompt. They are not expected to remember them. First ask: "Have you set up this computer before (is there a `C:\cd\repo` folder)?"

## Where changes are made

- Screens, buttons, text, app logic: Lovable (syncs to GitHub `main`).
- Phone call behaviour (Kotlin): `expo/modules/calldesk-dialer` and `expo/plugins/with-calldesk-dialer.js`. Lovable must not edit these; use Claude.

## A. New computer only (once per computer)

Install Git, Node.js and Android Studio (with the Android SDK and CMake). Then:

1. Command Prompt **as administrator**, then restart the PC:

       reg add HKLM\SYSTEM\CurrentControlSet\Control\FileSystem /v LongPathsEnabled /t REG_DWORD /d 1 /f

2. Check the Ninja version in `%LOCALAPPDATA%\Android\Sdk\cmake\<version>\bin` with `ninja --version`. If it is below 1.12, replace `ninja.exe` with the one from https://github.com/ninja-build/ninja/releases (keep a backup).
3. Download the code to a short path:

       mkdir C:\cd
       cd /d C:\cd
       git clone https://github.com/jay-devz/calldesk-jamaica.git repo

## B. Every update

Plug in the phone (USB debugging on). Run `adb devices` to get its ID (adb is in `%LOCALAPPDATA%\Android\Sdk\platform-tools`).

    cd /d C:\cd\repo
    git pull
    cd expo
    npm install --no-package-lock
    npx expo prebuild -p android
    npx expo run:android --variant release --device PHONE_ID

If the install reports a signature mismatch, do not uninstall before exporting leads and calls from the app's Settings.

## C. Only if code was changed on this computer

After it works on the phone:

    cd /d C:\cd\repo
    git add -A
    git status
    git commit -m "Describe the change"
    git pull --no-rebase
    git push

Check `git status` first: no `build` folders or `.env` files should be listed.

## First time on a new phone

Open CallDesk, Settings, "Make CallDesk the phone app". If Android blocks it: phone Settings, Apps, CallDesk, the three-dot menu, "Allow restricted settings".
