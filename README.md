[![turkey run game](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/zebhyrus/turkey-run-game-entry/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/zebhyrus/turkey-run-game-entry/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

# TURKEY RUN

Thanksgiving is coming and you are the main course. Run 1500 meters from the Farmyard through the Barn to the Forest Edge while the farmer chases you from behind. Dodge hot ovens, hanging carving knives and fences. Outrun the guard dog and the rolling oven. Grab corn, feathers and pie shields on the way. Escape and dinner is cancelled. Get caught and you are dinner.

3 ZONES · 3 POWER UPS · 2 ENDINGS

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. No build step and no network. Every sprite is drawn by the game itself and every sound effect is synthesized with WebAudio.

## Music and credits

The music loop is "Nano Hoedown" by Kevin MacLeod, licensed CC BY 3.0, found through [Openverse](https://api.openverse.org/v1/audio/?q=hoedown) and vendored as `game/assets/music.mp3` (4,919,151 bytes, 153.65 seconds, MP3 44.1 kHz stereo) so the game plays it with no network request. Source: https://commons.wikimedia.org/w/index.php?curid=64734277 — License: https://creativecommons.org/licenses/by/3.0/

## How to play

1. A and D switch lanes. W jumps. S slides under the carving knife. SPACE sprints while stamina lasts. Click jumps too. ENTER starts and restarts. P pauses. M mutes.
2. You have 3 feathers. Every hit costs one feather and pulls the farmer closer. A pie shield takes one hit for you. A feather refills sprint stamina. Corn adds score.
3. Escape goals: reach 500 meters, dodge 10 knives, collect 8 corn. Watch the combo climb when you dodge and collect without taking a hit.
4. Zones get faster: Farmyard, then Barn with the guard dog, then Forest Edge with the rolling oven. Reach 1500 meters to escape. Lose all feathers or let the farmer catch you and the run ends.

## Screenshots

1. Title screen with the counts for the whole game.
2. A run in the Farmyard with the farmer close behind, an oven and a carving knife ahead, and GOBBLE DASH on screen.
3. A run in the Barn with the guard dog loose and the rolling oven coming.
4. The ESCAPED end screen with the final score and the RESTART button.

## Files

1. game/index.html opens the game.
2. game/src/config.js holds tuning, zones and goals.
3. game/src/random.js holds the seeded random used for staging.
4. game/src/input.js holds keyboard and mouse input.
5. game/src/audio.js holds synthesized WebAudio sound effects and the vendored music loop (see Music and credits above).
6. game/src/world.js holds spawning, the farmer, the dog and pickups.
7. game/src/render.js holds the hand drawn farm world and characters.
8. game/src/hud.js holds the HUD, title screen and end screen.
9. game/src/shots.js holds the staged scenes for screenshots.
10. game/src/main.js holds the game loop, collisions, scoring and endings.

---

<sub>Entered on [make.fun](https://make.fun/?ref=9srzvfjv&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
