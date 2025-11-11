# Market Making Game

A simple online multiplayer market making game, similar to the game described in [this article](https://xquant.substack.com/p/an-introduction-to-the-market-making).
## Technical Details

Built with vanilla HTML, CSS, and JavaScript. Uses Firebase Realtime Database for real-time multiplayer synchronization. All players share the same game instance (so no rooms). The game runs entirely client-side with Firebase handling state synchronization.

## How to Play

Start by joining the room and writing or generating a question. Players take turns narrowing the range or passing. Whoever offers the narrowest range becomes the market maker and sets their bid-ask spread. Everyone else bets over or under. At the end, enter the real answer to determine a winner.

## Game Rules

Narrowest range wins the market maker role. Market maker sets bid and ask prices. Others bet over or under. PnL: over bettors get (answer - ask), under bettors get (bid - answer), market maker gets the opposite of everyone else combined.

## Features

Real-time multiplayer, live PnL tracking, question generator, works on mobile and desktop.

