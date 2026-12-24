# CallDesk Jamaica

Build me an Android app for Create a new mobile app for Android called CallDesk. Build all of it
in this one go. Don't ask me questions; make sensible choices.

It is for one person making 35-100 cold calls a day to small
businesses in Jamaica. Fast, one-handed, dark mode, large buttons.
Store data on the device. No sign-in, backend or AI features.

Screens:
1. Today: calls made vs daily target (default 50), calling streak,
   callbacks due, next lead.
2. Lead: name, niche, phone, notes, call history. Call button.
   Outcomes in one tap: No answer, Not interested, Callback, Booked.
   Callback asks date and time and sets a notification.
3. Leads: search, filter by niche and outcome, add, edit, delete,
   paste-in import of "name, niche, phone" lines, skip duplicates.
4. Scripts: editable call scripts and objection replies per niche,
   viewable from the lead screen.
5. Stats: calls, pick-up rate, booking rate, by day, week and niche,
   plus best hour to call.
6. Settings: daily target, countdown length, CSV export.

Auto-dial mode: Start calls leads in order using CALL_PHONE. After
each call, show outcome buttons, count down 5 seconds, call the next.
Include Pause and Skip. If any part isn't possible, say so and fall
back to opening the dialer.

Include 5 sample leads with obviously fake numbers.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/9e9268e8-7539-4bd0-9b04-c890685fba5e).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
