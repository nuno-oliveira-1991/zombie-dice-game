# Zombie Dice in 3D

An unofficial browser version of the push-your-luck dice game **Zombie Dice**™, with 3D dice, for 1 to 5 players sharing one device.

![Three dice rolled in a walled pit on a street at night, below the bucket and the areas for brains and shots](docs/screenshot.jpg)

Play it at [zombie-dice.netlify.app](https://zombie-dice.netlify.app/).

## Disclaimer

**This game is not mine, and I hold no rights to it.** This is a fan project made for educational purposes only, to practise web development. It is not for profit.

[**Zombie Dice**](https://www.sjgames.com/dice/zombiedice/) is a trademark of [Steve Jackson Games](https://www.sjgames.com/), and its rules and art are copyrighted by Steve Jackson Games. All rights are reserved by Steve Jackson Games. This project is not official, and Steve Jackson Games has not approved or endorsed it.

If you represent Steve Jackson Games and want this project changed or taken down, please open an issue.

## Credits

The original game, published by Steve Jackson Games in 2010:

- Game design: Steve Jackson
- Illustration: Alex Fernandez
- Development: Philip Reed, Randy Scheunemann and Will Schoonover

If you enjoy this version, [buy the real dice](https://www.sjgames.com/dice/zombiedice/).

## How to play

You are a zombie, and every die is a victim. The bucket holds 13 dice:

| Dice | Brains | Footprints | Shots |
| --- | --- | --- | --- |
| 6 green | 3 | 2 | 1 |
| 4 yellow | 2 | 2 | 2 |
| 3 red | 1 | 2 | 3 |

1. Draw three dice without choosing, and roll them.
2. Brains and shots are set aside. Footprints stay in your hand.
3. End your turn to bank your brains, or go on: footprints are rolled again, with new dice to make three.
4. The third shot ends your turn, and its brains are lost.
5. When a player banks 13 or more brains, the round is played to its end. The most brains win, and tied leaders play extra rounds.

Every roll starts with a shake: drag the dice around with the mouse or a finger, or hold the SHAKE button (or Space or Enter while it has the focus). Let go whenever you want: the longer you shake, the fuller the meter and the harder the throw, while a bare shake only drops the dice. In your hand the dice are held in a transparent ball, where they already knock into each other. Then they fly, collide and bounce off the walls of the pit with simulated physics, and the side that lands on top is the result. How fast, where and in which direction you throw decides what happens, but every die also gets a random turn as it leaves your hand, so the odds of each face stay the same.

If you play alone, the computer is your opponent. It weighs the brains it can win against the risk of a third shot, and it takes more risks when it is behind in the final round.

The rules follow the [official rulebook](https://www.sjgames.com/dice/zombiedice/img/ZDRules_English.pdf) and [FAQ](https://sjgames.com/dice/zombiedice/faq.html). The computer opponent is an addition of this version.

## Development

Built with TypeScript, React, Three.js, React Three Fiber, cannon-es and Vite. It needs Node.js 22.18 or later.

```sh
npm install
npm run dev
```

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the development server |
| `npm test` | Tests the game rules, the computer player and the dice physics |
| `npm run lint` | Checks the code style |
| `npm run typecheck` | Checks the types |
| `npm run build` | Checks the types and builds the site into `dist` |
| `npm run preview` | Serves the built site |

The game rules are pure functions in [src/game/rules.ts](src/game/rules.ts), separate from the interface in [src/components](src/components) and the 3D scene in [src/scene](src/scene). The physics are in [src/scene/table.ts](src/scene/table.ts).

Browsers without WebGL show flat dice with plain random results.
