# One-shot build prompt

Build a complete, polished, browser-based 2D side-scrolling platformer called **Flush Hour: Saving Violet**. It is a Christmas gift for my friends, and most of the characters are based on them. It should feel as tight as a classic 16-bit platformer: run, jump, stomp, grab power-ups, beat bosses. Finish the whole thing in this session. Don't stop to ask me questions. If something is unclear, pick the sensible option and list it at the end.

## 0. Read this first

Everything you need is in this folder:

- `assets/sprites/*.png`: finished pixel art, 1x scale, transparent, horizontal frame strips
- `assets/sprites/sprites.json`: frame sizes, animation ranges, hitboxes, `feetY`, and the theme for each level
- `assets/audio/voice_short.mp3` and `voice_full.mp3`: the celebration voice line
- `reference/cast-sheet.png` and `reference/scene-mockups.png`: who is who, and how a finished screen should look

Look at both reference images and `sprites.json` before writing code. **Use the supplied sprites. Do not redraw, replace, or regenerate the characters.** All character sprites face right, so flip them for left. If you need art that isn't supplied (backgrounds, particles, UI panels, the world map, a few level gimmicks), make it in code as pixel art that matches the same palette and dark `#17121f` outline.

This is an original game. Don't use names, sprites, music, sounds, or level layouts from any existing game.

## 1. Tech

- Vite + TypeScript + plain Canvas 2D. No game engine, no runtime dependencies, no network calls.
- Internal resolution 384x216, 16px tiles, scaled by the largest integer that fits the window, letterboxed, `imageSmoothingEnabled = false`. Add a fullscreen toggle.
- **Everything visible is pixel art**, including text. Use a bitmap pixel font you build in code. No system fonts, no smooth gradients, no antialiased shapes, no emoji. Snap drawing to whole pixels.
- Fixed 60 Hz simulation with an accumulator, so it plays the same on 60, 144 and 240 Hz monitors. Clamp long frames.
- Keep levels as data files (readable tile maps plus an entity list), separate from engine code.
- Keep all names, the title, dialogue, and the gift message in one file, `src/config/story.ts`, so I can edit them easily.
- `npm run dev`, `npm run build`, `npm test`, all working on Windows.
- `npm run build` must output two things: `dist/` as a static site with relative paths, and `release/FlushHour.html`, **one self-contained file** with all art and audio inlined that runs by double-clicking it (`file://`). That file is how I'll send it to friends.

## 2. Game feel (get this right before building levels)

Starting values. Tune by feel, but keep them in one config file:

- Walk 85 px/s, run 130 px/s, quick acceleration, short skid when turning
- Full jump about 68 px high (4 tiles), 0.4 s to the top, falling gravity 1.3x rising gravity, capped fall speed
- Variable jump height: releasing early cuts the jump
- 100 ms coyote time, 120 ms jump buffer, 4 px corner correction on ceilings
- Stomp bounces the player, and holding jump gives a higher bounce. Be generous: if the player is falling and their feet are above the enemy's middle, it counts as a stomp
- Player hitbox comes from `sprites.json` and never changes with power-ups
- Camera looks ahead in the facing direction, has a vertical dead zone, and stays inside the level
- Juice: squash and stretch, landing dust, stomp stars, 3 to 5 frame hit pause, light screen shake, water particles

## 3. Cast

| Sprite | Name | Role |
|---|---|---|
| `hammoudi` | Hammoudi | Player. Confident, says very little |
| `violet` | Violet | Hammoudi's girlfriend, kidnapped in the intro, rescued at the end. Always has an iced capp. Give her personality: she heckles Zein from the cage and helps win the final fight |
| `zein` | Dark Lord Zein | Final boss. Money-print suit, gaming headset, blames everything on lag |
| `rooch` | Rooch | Hammoudi's jacked friend with the gold banana necklace. Gives tips and helps out |
| `moe` | Moe | Basic enemy. Walks, turns at walls, one stomp. Use the `squash` frame when stomped, then he pops up dizzy and wanders off screen |
| `marko` | Marko | A teacher who is far too flexible. Appears from level 5 on. See his attack below |
| `youssef` | Youssef | Huge broccoli hair and a trench coat. Never an enemy. Rescued in level 9, an ally afterwards |
| `julian` | Julian "Larper" Macocie | Level 3 boss |
| `adam` | Adam "Catdog" Youssef | Level 6 boss, summons giant cat and dog paws |
| `floatmingo` | Floatmingo | Drifts on a sine path. Safe to bounce on, sinks after a second |
| `plunger_snapper` | Plunger | Pops out of pipes. Can't be stomped. Never comes out while the player stands on or right beside the pipe |
| `headset_bat` | Headset Bat | Hangs, then swoops |
| `shade_crawler`, `shade_brute` | Shades | The generic villains of Jackson Park, level 9 only |

**Marko's attack**, always in this order:
1. `windup` (about 0.7 s): hands on knees, wiggling, tongue out, with a rubber-band creak that rises in pitch.
2. `stretch`: his arm shoots out horizontally up to 8 tiles, then snaps back. Build it from repeated `marko_arm` segments ending in `marko_hand`, drawn behind his body and starting at `stretchArmAnchor` in `sprites.json`. Mirror all of it when he faces left. It stops at walls. The arm hurts, and can be jumped over with a normal jump.
3. `splits` (about 1.2 s): the snap-back drops him into the splits, stuck. This is the easy moment to stomp him, though a stomp works any time. Use `hitboxByAnim` for these poses.

When beaten he boings away like a rubber band and leaves a `sticky_note` with a random compliment such as "You are thoughtful!" Put the compliments in `story.ts`. In level 5 only, add one tougher Marko near the end who stretches from ledge to ledge, and whose outstretched arm you can stand on as a bridge once it's been stretched for half a second.

Keep the humor friendly and about the situations (lag, socks, bidets, broccoli hair, flexibility, leg day). No jokes about anyone's body.

**Rooch** appears in every level near something new, with a speech bubble that triggers by walking near him, never blocks movement, and shows the player's *current* key bindings rather than hard-coded keys. After 2 lives lost at the same checkpoint he shows up there with a free Chrome Hose. In the final boss fight he swings in once to drop a power-up.

## 4. Power-ups: bidet hoses

They pop out of prize blocks (the ones with a water drop). Player starts with 3 hearts.

| Sprite | Effect |
|---|---|
| `hose_heart` Chrome Hose | Heals 1 heart, or adds a temporary 4th heart at full health |
| `hose_jet` Jet Hose | Double jump with a downward water jet |
| `hose_blast` Blaster Hose | Attack fires a water blast (`water_blast`), max 3 on screen, beats regular enemies in one hit, douses fire, pushes switches |
| `hose_hover` Hover Hose | Hold jump in the air to glide for up to 1.2 s, refills on landing |
| `hose_gold` Golden Hose | 10 s of invincibility and extra speed, and touching enemies defeats them. Sparkle trail, gold outline, special music. Flash clearly in the last 2 s. **First appears in level 9**, then once in level 10 |

- Jet, Blaster and Hover are "equipped" hoses. Hold one and keep one in reserve, swap with a key. Getting hit costs a heart, not the hose. Losing a life loses the equipped hose, not the reserve.
- Show the equipped hose with a small colored water effect on Hammoudi and an icon in the HUD.
- **Levels are designed around the power-ups they hand out, and must always be beatable with them.** If a section needs a hose, that hose comes from a block right before it that refills, so nobody can get stuck without it. Sections that don't hand one out must be doable without one.

Collectibles: `tp_roll` is the coin (100 gives an extra life). Each level hides 3 `iced_capp` cups for Violet, called "iced capps" in all text. Don't add any real coffee chain logo. Checkpoints use `checkpoint`. Each level ends at `goal_flush`: jump and pull the chain, higher grab gives a bigger bonus, then a big flush and confetti.

### Hearts, lives, and the reset

- 3 hearts per life. Start with **5 lives**, shown in the HUD with the `extra_life` icon ($5 bill, a nod to the $5 Club). Cap at 9.
- Extra lives: a $5 bill hidden in most levels, a rare drop from enemies (about 3%, at most one per level), and every 100 rolls. Each hidden bill can be collected once per run.
- A hit costs one heart, with 1.5 s of flicker protection. A pit costs one heart and returns you to the last safe ground.
- **Out of hearts:** lose a life, quick transition, back at the last checkpoint with 3 hearts.
- **Out of lives:** cut instantly to a completely black screen with sound and music off. After half a second, show only this white pixel text, centered: `Sorry my internet cut out`. Hold it for about 3 seconds (skippable after 1), then go back to the title screen. **The whole run resets to level 1** with 5 lives and nothing collected. This is an inside joke, so don't soften it, explain it, or add a "Game Over" screen.
- What survives a reset: settings, best times, unlocks, and the record of the furthest level reached.

## 5. Voice line rules

- `voice_short`: any power-up, extra life, iced capp, or secret found
- `voice_full`: level complete, boss beaten, Youssef rescued, and final victory
- There are only these two clips. Don't edit or stretch them
- Never overlap it with itself. `voice_full` interrupts `voice_short`. When a boss win and level complete happen together, play it once. 4 s cooldown on `voice_short`; during cooldown play a normal chime. Don't play it for toilet paper rolls or checkpoints.
- Duck the music while it plays. It gets its own volume slider.

## 6. Other audio

Synthesize everything else with the Web Audio API in a retro chip style: jump, double jump, stomp, hurt, roll pickup, block hit, water shot, glide, checkpoint, pipe, flush, boss hit, boss defeat, menu move/confirm/back, and a distinct warning sound for each boss attack. Compose original looping chiptune music: title, map, at least 5 level tracks spread over the 10 levels, boss, final boss, Jackson Park, Golden Hose, victory. Start audio only after the first key press or click.

## 7. The 10 levels

Use the theme with the matching order in `sprites.json` (ground tile `ground_<id>`, sky colors). Each level is 180 to 260 tiles wide, takes about 1.5 to 3 minutes the first time, and has 2 checkpoints, 3 iced capps, at least one secret area, and a parallax background with 3 layers. Each has **one signature idea** that is introduced safely, developed, then combined with something else. They must not feel like the same level recolored.

1. **Leg Day** (gym): teaches run, jump, stomp, prize blocks. Trampolines and barbell platforms that tip when you stand on one end.
2. **Splash Zone** (rocky shore): the tide rises and falls on a visible timer, covering and uncovering paths. Water slows you down, it doesn't kill you. Introduces Jet Hose and chains of Floatmingo bounces.
3. **Sock Hop** (gold tinsel house party): slippery dance floor and light-up tiles that turn solid on the beat. **Boss: Julian "Larper" Macocie.** Enters with an over-the-top speech. Slides across the floor in his socks (jump over him), throws socks, slips and falls after hitting a wall. Stomp him then. 3 hits.
4. **Porcelain Depths** (pipes): enterable pipes linking two layers, water jets that launch you, Plungers. Introduces Blaster Hose.
5. **Stretch Goals** (Marko's school): bulletin boards with sticky notes and a "STAY FLEXIBLE" sign. Everything stretches: rubber-band platforms that sag and launch you, elastic ropes to swing on, and Marko as the main enemy. Ends with the tougher Marko bridge section.
6. **Catdog Park** (stormy park): lightning marks the ground, then strikes it. **Boss: Adam "Catdog" Youssef.** Shadows show where giant paws will slam. The cat paw is quick and swipes, the dog paw is slow and makes a ground wave. Climb a resting paw to reach and stomp him. 4 hits.
7. **Howling Woods** (night): low gravity (60%) wherever the moon is visible, normal gravity under the trees. Headset Bats. Introduces Hover Hose.
8. **Lag Spike** (server room): platforms that "lag", freezing and then snapping along a path shown by a ghost outline, timed laser gates, conveyor belts. Everything must be readable and fair.
9. **Jackson Park** (night, based on the park in Windsor, Ontario): **the hard one.** Use `jackson_gate`, `lamp_post`, `park_bench`, wet paths with reflections, autumn leaves, and a sunken garden with a fountain. Optional CCTV-style corner frame in the intro shot only. Opening scene: shades drag Youssef through the gate while he yells for help. The first Golden Hose is right there, with Rooch explaining it. The level is then built around **chaining Golden Hoses**: dense crowds of shades that can't be cleared normally, with the next hose always reachable about 1 to 2 s before the current one runs out if you keep moving. Safe pockets under lit lamps let you regroup, and each hose respawns if you miss a chain. Shades avoid lamp light, crawlers leap, brutes can only be beaten while golden. It ends with a last stand at the gate: survive a wave with refilling hoses, free Youssef, and play a short reunion. Two checkpoints, one of them right before the last stand.
10. **Headset HQ** (villain's lair): a short gauntlet reusing ideas from earlier levels, a checkpoint, then the final boss.

**Final boss, Dark Lord Zein, 3 phases, 3 hits each, checkpoint between phases:**
- Phase 1: throws controllers and handfuls of cash, then charges. He gets stuck when he hits a wall. Stomp him.
- Phase 2: shouts into his mic, sending `mic_wave` shockwaves along the floor. Slams create falling debris. Violet drops her iced capp on his headset from the cage, which stuns him.
- Phase 3: "rage quit". Arena platforms lag, attacks chain together, Youssef charges in and lands a punch to open him up (`attack` animation), and Rooch drops a Golden Hose. The last hit unplugs his headset, and he sits down and sulks: "it was lag."
- Every attack has at least 0.5 s of warning by pose *and* sound. Beatable with stomps alone.

Then Violet's cage opens, reunion scene, and credits showing the whole cast dancing with the `cheer` animation, including the enemies. Finish on the line "$5 Club, 2026".

**Fairness rules for every level:** no blind jumps, no enemy placed where you land from a required jump, no off-screen shots. Required gaps are at most 4 tiles and required steps up at most 3 tiles with normal gravity. The difficulty curve should be gentle through level 5, medium through 8, hard in 9, and tough but fair in 10. A normal player should usually reach level 6 or later on an early run.

## 8. Controls and menus

Defaults (every action has two slots):

- Move: Arrow keys / A, D
- Jump: Space / W or Up
- Run: Shift. Also an "always run" toggle
- Attack: J / X
- Swap hose: K / C
- Down (pipes, drop through platforms): Down / S
- Pause: Esc / P

**Pause works at any moment, including boss fights and cutscenes, and has the full Settings menu, the same one as the title screen.** In Settings:

- Remap any action, both slots: press a key to bind, warn about conflicts and offer to swap, Esc cancels, reset to defaults. Changes apply right away. Pause and menu navigation can never become unreachable.
- Separate volume for master, music, effects, and voice line
- Screen shake (off / low / full), reduced flashing, fullscreen, show timer, always run
- **Assist options**, no shame and no penalty: infinite lives, extra hearts, slower game speed (70 to 100%), infinite jumps. All off by default

Menus work by keyboard, mouse, and gamepad. Support standard gamepads during play. Prevent the browser from scrolling on game keys.

## 9. Quality of life

- Autosave the current run in localStorage at every checkpoint and level, so closing the tab isn't a loss. Running out of lives deletes it. Wrapped in try/catch so it still runs if storage is blocked.
- World map with level select, showing iced capps found and best time. During a run you can only move forward or replay cleared levels, and replays don't give extra lives. After beating the game, unlock Practice Mode to play any level
- Skippable cutscenes and fast text
- Auto-pause when the tab loses focus
- Under 1 s from losing a life to playing again
- Speedrun timer with best times and a translucent ghost of your best run
- "Copy results" on the level clear screen: puts a short text summary on the clipboard to paste into Discord
- Unlock after beating the game: play as Violet. Unlock for all 30 iced capps across all runs: a permanent Golden Hose toggle and a secret thank-you screen
- **Christmas card opening**, every launch, skippable after 1 s: a pixel-art card with the cast lined up and falling snow, as in the mockup. Text, exactly: `For the $5 Club, thanks for the year of laughs and for helping me use all my tokens`. Then the title screen, also with snow

## 10. Build order

Commit to git after each step, so there is always a working version:

1. Asset loader, renderer, input with remapping, player movement, one test room
2. Enemies, hoses, blocks, checkpoints, goal, HUD, audio
3. Menus, settings, saves, map
4. Levels 1 to 5 with Julian
5. Levels 6 to 10 with Adam, the Jackson Park chain, and Dark Lord Zein
6. Intro, ending, credits, unlocks, music polish
7. Verification below, then the final build

If you have to cut something, cut the ghost, then unlocks. Never cut a level, a boss, the card, the internet joke, remapping, or verification.

## 11. Verify before you say you're done

Actually run the game. Don't assume it works.

- Unit tests for collision, jump height and distance, remapping conflicts, save and load, lives and the full reset, and voice-line priority
- A level checker, run in `npm test`, that uses the real physics numbers to confirm that in every level the goal, checkpoints, and all iced capps can be reached using only the power-ups that level provides. For Jackson Park, confirm that the timing of every hose in the chain works at normal run speed. Also check for enemies inside walls and unsupported spawns
- Browser tests with Playwright: load the game, start each of the 10 levels, play with scripted input, reach each boss through a debug jump, beat each boss, and see the ending. Fail on any console error
- Lose all 5 lives in a test: confirm the black screen, the exact text, and that the next run starts at level 1 with 5 lives while settings survive
- Take a screenshot of the card, title, map, settings, every level at 3 points, and every boss. **Look at them.** Fix overlapping text, floating characters (feet must touch the ground, use `feetY`), blurry pixels, and unreadable areas. Compare against `reference/scene-mockups.png`
- Rebind jump from the pause menu in the middle of a level and confirm it works immediately and after a reload
- Open `release/FlushHour.html` from `file://` and confirm that art and sound load

Put debug tools (level jump, god mode, hitbox view) behind `?debug=1`.

When finished, tell me: how to run it, where the file to send to friends is, what you tested, anything that doesn't fully work, and any choices you made for me. Write a short README with the same information.
