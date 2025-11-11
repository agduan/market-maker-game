# Market Making Game

An online multiplayer market making game based on the game described in [this article](https://xquant.substack.com/p/an-introduction-to-the-market-making).

## Setup Instructions

### 1. Firebase Setup

1. Go to [Firebase Console](https://console.firebase.google.com/)
2. Click "Add project" or select an existing project
3. Choose the free "Spark" plan
4. Go to "Build" > "Realtime Database" in the left sidebar
5. Click "Create Database"
6. Select your region (choose closest to you)
7. Choose "Start in test mode" (we'll set up security rules next)
8. Click "Enable"
9. Go to "Realtime Database" > "Rules" tab and set up security rules (see [SECURITY.md](SECURITY.md) for details)
10. Go to Project Settings (gear icon) > General tab
11. Scroll down to "Your apps" section
12. Click the web icon (</>) to add a web app
13. Register your app (you can name it "Market Maker Game")
14. Copy the `firebaseConfig` object from the Firebase console
15. Open `firebase-config.js` and replace the placeholder values with your actual Firebase config

### 2. GitHub Pages Setup

1. Push this repository to GitHub
2. Go to your repository settings
3. Navigate to "Pages" section
4. Select your main branch as the source
5. Your game will be available at `https://[your-username].github.io/[repo-name]/`

## How to Play

1. Open the game URL (or `index.html` locally)
2. Enter your name and click "Join Game"
3. Set a question (or use "Generate Question" for suggestions)
4. Click "Start Game" when ready
5. Players take turns offering narrower ranges or passing
6. The player with the narrowest range becomes the Market Maker
7. Market Maker sets their bid-ask spread
8. Other players bet "OVER" or "UNDER" the spread
9. Enter the actual answer to resolve the round
10. View results and play again!

## Game Rules

- Players compete to offer the narrowest range width
- The narrowest bidder becomes the Market Maker
- Market Maker sets bid (low) and ask (high) prices
- Other players bet whether the answer will be OVER the ask or UNDER the bid
- PnL is calculated:
  - **Over bettors**: Answer - Ask Price
  - **Under bettors**: Bid Price - Answer
  - **Market Maker**: Opposite of all other players' combined PnL

## Features

- Real-time multiplayer synchronization via Firebase
- Live PnL leaderboard
- Question generator with interesting estimation questions
- Clean, intuitive UI with color-coded PnL
- Responsive design (works on mobile and desktop)

## Notes

- All players share the same game instance (no rooms)
- The Firebase free tier is sufficient for casual use
- For production use with many concurrent users, consider upgrading to Firebase Blaze plan

