# Flush Hour: Saving Violet

A Christmas platformer for the $5 Club. 10 levels, 3 bosses, one last stand at Jackson Park.

## Play it

Double-click `release/FlushHour.html`. That one file is the whole game: it works offline and needs no install.
**It is also the only file to send to friends.** They should download it first, then open it in a desktop browser with a keyboard.

| Action | Keys |
| --- | --- |
| Move | Arrow keys or A / D |
| Down, enter pipes | Down or S |
| Jump | Space or W |
| Run | Shift |
| Attack / use hose | J or X |
| Swap hose | K or C |
| Pause | Esc or P |

Every key can be changed in Settings, from the title or the pause menu. Settings also has assists (infinite lives, extra hearts, slower speed, infinite jumps). Progress is saved in the browser at every checkpoint. Lose all 5 lives and the run starts over; settings are kept.

## Work on it

Needs Node 22.

    npm install
    npm run dev            start a local version
    npm run build          rebuild release/FlushHour.html
    npm test               rules, physics and level checks
    npm run test:browser   plays the release file in Microsoft Edge (run the build first)

Add `?debug=1` to the address for debug tools: digits jump to a level, N next checkpoint, G god mode, H hitboxes.
Feel numbers are in `src/config/tuning.ts`, all names and dialogue in `src/config/story.ts`, levels in `src/levels/`.

## What was tested

- A bot using the real game physics finishes all 10 levels without being hit, with every checkpoint and all 30 iced capps, and beats every boss.
- In Edge, from the release file: a full run from level 1 to the credits, every boss, losing all 5 lives, rebinding jump mid-level and after a reload, pausing in levels, cutscenes and boss speeches, saving, and sound loading. Any console error or network request fails the tests.
- In Firefox: it starts, and levels 1, 4, 7 and 9 draw at full speed.

## Not tested

- A real gamepad. Support is written, but no controller was connected.
- Safari, Chrome, phones and tablets. There are no touch controls.
- How the music and effects sound to a person, and how hard the game feels to one. Only a bot has played it through.

## Choices made along the way

- The card has a "MERRY CHRISTMAS" heading, taken from the mockup.
- Golden mode makes you 12% faster so the Jackson Park hose chain works at normal and golden speed.
- Large enemies need golden mode; stomping them hurts. Tough Marko takes two stomps and ignores water.
- Water can slowly damage bosses, as well as stomps.
- Iced capps count as soon as you grab them. Practice and replays never cost or give lives.
- The best-time ghost only shows while the timer is on.
- Boss speeches play once per visit, so retries are quick. Esc always pauses, even if rebound.

Ideas for later are in `BACKLOG.md`.
