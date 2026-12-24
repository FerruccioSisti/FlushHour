# Expansion: 5 new levels and a new final boss story

The base game from `PROMPT.md` is already built. **Add to it. Don't restart, rewrite, or redesign what works.** Run the existing tests first, commit the current state, then work in small commits so a stable version always exists. All rules in `PROMPT.md` still apply: supplied sprites only, everything pixel art, fairness rules, remappable controls, voice line rules, one-file release build.

New art is in `expansion/sprites/` with its own `sprites.json` (same format as the first one, plus 6 new themes). Look at `expansion/reference/expansion-cast.png` and `expansion-scenes.png` before coding.

## 0. Fix first

Julian's last name is spelled **Macioce**. The first prompt and its mockups had it wrong as "Macocie". Correct it everywhere: `story.ts`, boss bar, dialogue, credits, tests, README. His full name in the game is `Julian "Larper" Macioce`.

## 1. New order: 15 levels

Refer to levels by id in the code, not by number, so nothing breaks when they move. Update the map, saves, tests, and any text with a level number.

1 Leg Day, 2 Splash Zone, 3 Sock Hop, 4 Porcelain Depths, 5 Stretch Goals, **6 Night Shift**, 7 Catdog Park, **8 Fender Bender**, **9 Lunch Rush**, 10 Howling Woods, **11 Main Event**, 12 Lag Spike, 13 Jackson Park, **14 The Group Chat**, **15 Zein Tower** (replaces Headset HQ)

- The Golden Hose is still introduced in Jackson Park. Before that, no Golden Hoses.
- The full reset after losing all lives stays. Because the game is longer now, give one guaranteed $5 bill (extra life) at the start of levels 6 and 11, once per run.
- If someone has a run in progress from the old version, keep them in the same level by id.

## 2. Marko's line

In Stretch Goals, before the tougher Marko fight, stop both characters, face them toward each other, and show Marko's speech bubble: `Does your mom know?` Hold about 1.5 s, give Hammoudi a silent "..." bubble, then start the fight. Skippable, and shortened on retries.

## 3. New characters

**Eric** (`eric`, boss of Fender Bender). He had a tiny fender bender and acts like it was the worst crash in history: wheelchair, neck brace, every limb in a cast. The joke is how dramatic he is, never the injury itself or using a wheelchair.
- `charge`: rolls at you with his leg cast out like a battering ram. Hitting a wall spins him around, dizzy, which is when you stomp him
- `throw`: throws `crutch` like a boomerang. It comes back, so jump twice
- `kick`: pops a wheelie and slams down, sending a short shockwave
- Shouts lines such as "WORST CRASH IN HISTORY", "I saw the light!", "Call my lawyer!"
- 4 hits. When beaten, the casts burst off, and `eric_fine` stands there perfectly healthy with one small bandage on his forehead. He looks at himself, says "Oh. I'm good.", and walks away

**Arsh** (`arsh`, boss of Main Event). The world champ, in a sharp suit and title belt. He isn't angry, he just really wants to wrestle. Confident, respectful, funny. His turban always stays on, is never hit, knocked, or joked about, and there are no jokes about religion or ethnicity.
- Rides in on the `motorcycle`, revs it, steps into the ring, points: "One match. You and me."
- `grapple`: slow walk with arms out, a clear 0.6 s wind-up, then a grab. If caught, a simple struggle meter appears: tap jump to break free. Success throws him into the ropes and stuns him. Failing costs one heart and tosses you across the ring. Add an assist option to hold instead of tap
- Rope run: bounces off the ropes and charges. Jump over him, or use the ropes yourself for a higher jump
- `elbow_drop`: leaps, with a shadow marking where he'll land. If he misses, he's stunned
- 4 hits, or fewer if you break grapples. A bell and a referee-style 1-2-3 count finish it. He shakes your hand, says "Good match.", and you get a Chrome Hose

**Small enemies:** `cloud_goblin` (floating vapor, splits into two small ones when stomped, water clears it instantly), `shoplifter` (runs away with a box, stomp to get it back, drops rolls), `raccoon` (fast, low, steals up to 5 rolls and returns them when stomped), `flying_pickle` (flies in a wave), `meatball` (rolls, bounces off walls, grows heavier downhill).

## 4. New levels

6. **Night Shift** (theme `vape`): Hammoudi's first job, working nights at a vape shop in downtown Windsor. Starts behind the counter, then spills into alleys and rooftops with the river and a skyline behind. **Signature idea: vapor.** Puffs from vents become platforms for about 2 s and then fade, some lift you up, and thick fog hides parts of the path until a water blast clears it. Midway, catch 3 shoplifters before they reach the exit for an extra life (optional). Closing-time finale: hold the shop for 40 s against goblins and raccoons, then flip the sign to CLOSED. No real brands or product names on shelves.
8. **Fender Bender** (theme `crash`): parking lot, then street, then hospital. Starts with `scratched_car` and its one tiny scratch, treated like a disaster scene with cones and tape. **Signature idea: traffic.** Ride on moving car roofs, use bouncy airbags as trampolines, time traffic lights that stop and start the cars, and push rolling hospital beds as platforms. **Boss: Eric.**
9. **Lunch Rush** (theme `firehouse`): Hammoudi's second job, at a sub shop with a fire station look. **Signature idea: build the order.** A ticket shows ingredients (`sub_bottom`, `sub_meat`, `sub_cheese`, `sub_lettuce`, `sub_top`). Collect them in order while crossing a giant kitchen with conveyor belts, slicers with clear timing, steam vents, and toasters that launch you. A wrong ingredient only drops the last one. Three orders open the three doors. The Blaster Hose works as a fire hose here: put out `fire` to open paths, and refilling hoses sit next to every fire you must pass. Ends with a fire pole slide and a dinner-rush chase. Use a generic shop name, no real restaurant logo.
11. **Main Event** (theme `arena`): backstage hallways, the entrance ramp with fireworks, then the ring. **Signature idea: ropes and crowd.** Bounce between `ring_rope` sections, swing on lighting rigs, and fill a crowd meter by stomping without touching the ground. A full meter drops a power-up. **Boss: Arsh.**
14. **The Group Chat** (theme `chat`): the whole crew's chat server, bought by Zein, who now charges for every message. **Signature idea: messages.** Message bubbles pop up as platforms, "is typing..." dots show where the next one will appear, deleted messages vanish after a warning, and pings launch you upward. It's a boss gauntlet: quick 2-hit rematches with Julian, Marko, Adam, Eric, and Arsh, with a checkpoint and a heart after each. Each one snaps out of it when beaten and joins your side. They then cheer from the background in the final fight. Generic chat look, no real app logo.

## 5. New story and final level

**This replaces the villain story, the Headset HQ level, and the final boss section in `PROMPT.md`.** Zein's theme is no longer lag. He is absurdly rich and wants to own everything.

**Story:** Dark Lord Zein is buying every bidet in the world. Violet isn't impressed by his money, so he locks her in his tower to keep her to himself, along with the bidets. Hammoudi sets out to get both back. Update the intro to show this: bidets vanishing from homes with a `sold_sign` left behind, then Zein taking Violet. Remove every line where Zein talks about lag, including "it was lag." He keeps his headset and uses it to yell orders at his buyers ("Buy it!", "Buy that too!").

- Tease him between levels: billboards, SOLD signs in backgrounds, and short radio lines about what he just bought
- Violet is never interested in him and never for sale. She heckles him from the cage: "You bought HOW many bidets?", "Money can't buy a personality."
- The **Lag Spike** level stays as a normal level about bad internet. The "Sorry my internet cut out" screen stays exactly as it is

**15. Zein Tower** (theme `vault`, replaces the `lair` theme): a gold skyscraper. Climb from the lobby through a showroom of bought-up bidets to the vault on top. **Signature idea: everything is for sale.**
- Price tags on platforms count down, then a `sold_sign` drops and that platform is gone. Always at least 1 s of warning and another way forward
- `cash_platform` stacks shrink while you stand on them, `gold_bar` presses slam on a clear rhythm, conveyor belts carry money bags
- Freeing bidets along the way sprays you upward, and each one you free appears in the ending
- A checkpoint right before the fight. Keep the short callbacks to earlier levels

**Final boss, Dark Lord Zein, 3 phases, 3 hits each, checkpoint between phases:**
- **Phase 1, Big Spender:** throws fans of `flying_bill` with gaps to stand in, and tosses `money_bag` bombs. Then he charges, hits the vault wall, and drops his wallet. Stomp him while he picks it up
- **Phase 2, Hostile Takeover:** yells "SOLD!" into his headset, which buys part of the floor for a few seconds (flashing price tag first). `mic_wave` shockwaves roll along what's left, and gold bars fall where shadows show. Violet pours her iced capp on his suit from the cage. "MY SUIT!" stuns him
- **Phase 3, The Golden Throne:** he climbs into `golden_bidet`, a giant flying bidet. Draw the whole sprite, then Zein, then the bowl part again on top so he sits inside it, as in the mockup. It sweeps the arena with water jets, slams down, and rains cash. Rooch drops a Golden Hose, and Youssef charges in to knock the throne down where you can reach it. The last hit makes it overflow and soaks all his money
- Every attack has at least 0.5 s of warning by pose and sound. Beatable with stomps alone

**Ending:** Zein pulls out his `black_card` to buy his way out. A big red **CARD DECLINED** stamp. He checks his pockets and finds one single $5 bill (the `extra_life` sprite). Hammoudi looks at it: "That's enough to join." Zein hands it over and is officially in the $5 Club. The cage opens, Violet and Hammoudi reunite, and the bidets fly home all over the world. Then the credits as planned, with Zein dancing too.

## 6. Tie-ins

- Add the new characters to the Christmas card line-up and the dancing credits. Two rows if they don't fit
- **The $5 Club song.** `expansion/audio/` has two finished 8-bit versions of the group's own song. Use them as supplied. `music.json` has loop points in seconds: decode with Web Audio, set `loop = true`, and use `loopStart` and `loopEnd` so there is no gap
  - `club_theme.mp3`: title screen, Christmas card, The Group Chat, and the credits
  - `club_theme_boss.mp3`: a faster version for the final Dark Lord Zein fight in Zein Tower
  - They follow the music volume slider, duck under the voice line, and are inlined in the one-file build
- New chiptune loops for Night Shift, Lunch Rush, and Main Event
- 3 iced capps, 2 checkpoints, a hidden $5 bill, and a Rooch tip in each new level
- The full-collection unlock now needs all 45 iced capps

## 7. Verify

Repeat every check in section 11 of `PROMPT.md` for the new content, plus:
- All old tests still pass, and the 10 original levels still finish
- Each new boss can be beaten with stomps alone, and the grapple can be escaped at a relaxed tapping speed (about 4 taps per second) and with the hold option
- The ingredient order can't get stuck: every missing ingredient respawns
- Search all text and code for leftover Zein lag lines and the name Headset HQ
- Play the new intro, all 3 Zein phases, and the ending. SOLD platforms must never leave the player without a place to stand
- Screenshots of each new level at 3 points, each new boss, the updated card, and the credits. Look at them and fix problems
- Let both $5 Club tracks loop at least twice and confirm there is no gap or click in the audio data at the loop point
- Rebuild `release/FlushHour.html` and test it from `file://`

If time runs short, finish the new Zein story and Zein Tower first, then levels in this order: Fender Bender, Main Event, Night Shift, Lunch Rush, The Group Chat. Leave out an unfinished level completely instead of shipping it broken, and tell me which ones made it.
