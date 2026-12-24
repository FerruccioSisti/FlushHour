# Flush Hour: Saving Violet

A Christmas platformer for the $5 Club. 15 levels, 5 bosses, a closing shift, a group chat gauntlet and one last stand at Jackson Park.

## Play it

**Online: https://ferrucciosisti.github.io/FlushHour/** in a desktop browser with a keyboard.

**Offline:** download `release/FlushHour.html` and double-click it. That one file is the whole game and needs no install.
The online and offline versions keep separate saves.

| Action | Keys |
| --- | --- |
| Move | Arrow keys or A / D |
| Down, enter pipes | Down or S |
| Jump | Space or W |
| Run | Shift |
| Attack / use hose | J or X |
| Swap hose | K or C |
| Pause | Esc or P |

Every key can be changed in Settings, from the title or the pause menu. Settings also has assists (infinite lives, extra hearts, slower speed, infinite jumps, hold instead of tap to break a grapple). Progress is saved in the browser at every checkpoint. Lose all 5 lives and the run starts over; settings are kept.

## Work on it

Needs Node 22.

    npm install
    npm run dev            start a local version
    npm run build          rebuild release/FlushHour.html
    npm run deploy         put the built release file online (pushes the gh-pages branch)
    npm test               rules, physics and level checks
    npm run test:browser   plays the release file in Microsoft Edge (run the build first)

Add `?debug=1` to the address for debug tools: digits jump to levels 1 to 10, Shift + digit to 11 and up, N next checkpoint, G god mode, H hitboxes.
Open `Preview all iced capps.html` (or add `?allcapps=1` to the address) to see the game as if it were beaten with all 45 iced capps. Nothing is saved while previewing, so real progress is untouched.
Feel numbers are in `src/config/tuning.ts`, all names and dialogue in `src/config/story.ts`, levels in `src/levels/`, their order in `src/levels/order.ts`.

## Songs

Seven recorded songs from `expansion/audio` are built into the release file (about 7 MB in total), with loop points in `music.json`. Everything else is synthesized in `src/engine/music.ts`.

| Song | Where it plays |
| --- | --- |
| club_theme | Christmas card, title screen, The Group Chat and its rematches |
| club_theme_boss | The ending once Zein hands over the $5 bill, and the credits |
| moe_theme | Splash Zone |
| marko_theme | Stretch Goals, including the tougher Marko duel |
| adam_theme | Catdog Park and Adam's boss fight |
| jackson_theme | Jackson Park, its opening scene and the last stand |
| zein_theme | Zein Tower and the final fight |

If a browser cannot decode a song, a synthesized track plays in its place.

## What was tested

- A bot using the real game physics finishes all 15 levels with every checkpoint and all 45 iced capps, and beats every boss with 3 hearts and stomps alone. It has perfect timing, so this proves the game can be finished, not that it is easy.
- Grapples break at 4 taps a second and with the hold option. Lunch Rush orders cannot get stuck. Zein never buys the floor away from under you.
- In Edge, from the release file: a full run from level 1 to the credits, every boss, losing all 5 lives, rebinding jump mid-level and after a reload, pausing in levels, cutscenes and boss speeches, saving, sound loading, all seven songs looping without a gap or click, and the right song in every level, boss fight, the ending and the credits, including after losing a life. Any console error or network request fails the tests.
- In Firefox: it starts, and the five new levels and Zein Tower draw at full speed.

## Not tested

- A real gamepad. Support is written, but no controller was connected.
- Safari, Chrome, phones and tablets. There are no touch controls.
- How the music and effects sound to a person, and how hard the game feels to one. Only a bot has played it through.

## Choices made along the way

- The card has a "MERRY CHRISTMAS" heading, taken from the mockup.
- Golden mode makes you 12% faster so the Jackson Park hose chain works at normal and golden speed.
- Large enemies need golden mode; stomping them hurts. Tough Marko takes two stomps and ignores water.
- Golden Hoses switch to the gold music, except in Jackson Park and Zein Tower, where the level's song keeps playing (`keepMusic` in the level file).
- Water can slowly damage bosses, as well as stomps.
- Iced capps count as soon as you grab them. Practice and replays never cost or give lives.
- The best-time ghost only shows while the timer is on.
- A run saved by the first version stays in the same level. The new levels before it can be played in any order.
- Old best times and iced capps from the first version's last level do not carry over, because Zein Tower replaced it.
- The Group Chat has five checkpoints, one after each rematch.
- Arsh can only be stomped while he is down, and you land on his legs. Otherwise he blocks.
- Boss speeches play once per visit, so retries are quick. Esc always pauses, even if rebound.

Ideas for later are in `BACKLOG.md`.
