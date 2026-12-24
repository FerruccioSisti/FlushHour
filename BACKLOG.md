# Backlog

- [ ] **Group chat song as 8-bit background music**
  - **Ferruccio:** upload the group chat's custom song. Put the audio file (mp3, wav or m4a) in `assets/audio/custom/` and say which level or screen it should play on (title screen, a level, the credits...).
  - **Claude:** turn it into an 8-bit chiptune version. Work out the melody, bass and chords, write them as a new track in `src/engine/music.ts`, and assign it to the chosen level or screen.
  - Helpful to include: the part of the song that matters most (chorus, hook), and a MIDI file or the chords if anyone has them, since that makes the result closer to the original.
- [ ] **Marko quip at the start of his fight**
  - Marko says "does your mom know" to Hammoudi as the fight begins (the tougher Marko near the end of level 5).
  - Put the line in `src/config/story.ts` with the other dialogue, and show it as a speech bubble so it doesn't block movement.
- [ ] **New enemy character: Eric**
  - **Ferruccio:** design him with Claude Design after the first build is done. To match the other characters he needs a transparent PNG strip in `assets/sprites/` at 1x scale, facing right, with a `#17121f` outline, plus an entry in `sprites.json` (frame size, `feetY`, animation ranges, hitbox).
  - **Claude:** add his behavior in `src/game/ents.ts`, give him a symbol in the level maps, place him in levels, add him to the credits, then re-run the level checker.
