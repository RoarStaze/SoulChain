# SOULCHAIN — Chronicles of the Hollow

A top-down dark-fantasy action roguelite in which the enemies who kill you inherit your affinities and captured relics. Return to the Hollow to hunt them.

## Play on Windows

Requires a desktop browser with JavaScript enabled. No npm install or external assets.

```powershell
git clone https://github.com/RoarStaze/SoulChain.git "$HOME\Desktop\SoulChain"
cd "$HOME\Desktop\SoulChain"
Start-Process .\index.html
```

For subsequent updates:

```powershell
cd "$HOME\Desktop\SoulChain"
git pull --ff-only origin main
Start-Process .\index.html
```

For a consistent local browser origin and save storage, optionally serve it using Python:

```powershell
py -3 -m http.server 8765 --bind 127.0.0.1
```

Open http://127.0.0.1:8765/ in the browser. Keep using the same browser and origin to retain your save. Local file URL storage behavior varies by browser. No account or cloud sync.

## Controls

| Control | Action |
| --- | --- |
| WASD / arrows | Move |
| Mouse / left button | Aim / attack |
| Q | Soul burst |
| Space | Dash |
| 1 / 2 or fusion buttons | Choose secondary affinity after seven kills |
| E | Descend through the unlocked soul gate |
| R | Extract through the unlocked soul gate |

## The loop

Choose Ember, Tempest or Glacier. Clear the chamber, collect relics, and decide whether to descend or extract. After seven kills, combine two affinities into Plasma Cascade, Thermal Rupture or Frozen Singularity. At eighteen kills, gain another combat upgrade. Banked relics buy up to five permanent vitality upgrades at the sanctuary.

Death transfers carried relics and selected affinities to the responsible foe, which reappears in future expeditions. Repeated deaths to the same foe increase its rank and combat strength. Killing a nemesis releases its captured relics as loot. Collect and extract to bank them.

## Verification

Run the dependency-free regression suite with Node.js 20 or newer:

```powershell
node tests/smoke.mjs
```

The suite covers save data, evolution, revenge, extraction, vitality, fusion rules and simulated gameplay. It uses a simulated DOM and canvas; it is not graphical browser QA.

## Scope and roadmap

Prototype 0.2 is a local single-player vertical slice with original code-drawn pixel-style artwork, randomized arena layouts, basic enemies, an upgrade economy and persistent nemesis state. It does not yet provide networked multiplayer, cloud saves, equipment inventories, custom art packs, a player marketplace, guild territories or shared world bosses.

Next milestones:
1. Expand interconnected dungeon layouts, enemy AI, combat and loot/equipment systems; playtest difficulty and visual feedback.
2. Build an authoritative multiplayer simulation, authenticated profiles, durable world storage and transactional loot recovery.
3. Add shared boss genealogy, cooperative encounters, guilds and a player economy with anti-abuse controls.

The game is designed for engaging gameplay and player agency, not forced login streaks or monetized gambling.
