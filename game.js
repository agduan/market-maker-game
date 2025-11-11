// Game State Management
let playerId = null;
let playerName = null;
let gameId = 'default-game'; // Single game instance
let gameRef = null;
let playersRef = null;
let roundRef = null;
let playerNameCache = {}; // Cache for player names

// Question generator pool
const questionPool = [
    "What will the restaurant bill be for 4 people at a mid-range restaurant?",
    "How many total humans have ever existed?",
    "What was the UK GDP in 1900 (in USD)?",
    "How many McDonald's restaurants are there worldwide?",
    "What is the average house price in San Francisco (in USD)?",
    "How many Wikipedia articles are there in English?",
    "What is the population of Tokyo?",
    "How many iPhones were sold in 2023?",
    "What is the GDP of France (in USD)?",
    "How many Starbucks locations are there worldwide?"
];

// Initialize game
function init() {
    gameRef = database.ref(`games/${gameId}`);
    playersRef = gameRef.child('players');
    roundRef = gameRef.child('currentRound');

    // Set up event listeners
    setupEventListeners();
    
    // Listen to game state changes
    gameRef.on('value', handleGameStateChange);
    
    // Listen to question changes
    gameRef.child('question').on('value', (snapshot) => {
        const question = snapshot.val();
        if (question) {
            document.getElementById('question-input').value = question;
            document.getElementById('current-question-display').textContent = question;
        }
    });
    
    // Listen to player list changes
    playersRef.on('value', (snapshot) => {
        const players = snapshot.val() || {};
        // Update name cache
        Object.keys(players).forEach(id => {
            if (players[id].name) {
                playerNameCache[id] = players[id].name;
            }
        });
        updateLeaderboard(snapshot);
    });
}

// Set up UI event listeners
function setupEventListeners() {
    // Lobby
    document.getElementById('join-btn').addEventListener('click', joinGame);
    document.getElementById('player-name-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') joinGame();
    });
    document.getElementById('question-input').addEventListener('blur', () => {
        setQuestion();
    });
    document.getElementById('question-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') setQuestion();
    });
    document.getElementById('generate-question-btn').addEventListener('click', generateQuestion);
    document.getElementById('start-game-btn').addEventListener('click', startGame);
    
    // Range narrowing
    document.getElementById('offer-range-btn').addEventListener('click', offerRange);
    document.getElementById('pass-btn').addEventListener('click', passTurn);
    document.getElementById('range-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') offerRange();
    });
    
    // Market making
    document.getElementById('bid-input').addEventListener('input', updateSpreadDisplay);
    document.getElementById('ask-input').addEventListener('input', updateSpreadDisplay);
    document.getElementById('set-spread-btn').addEventListener('click', setSpread);
    
    // Betting
    document.getElementById('bet-over-btn').addEventListener('click', () => placeBet('over'));
    document.getElementById('bet-under-btn').addEventListener('click', () => placeBet('under'));
    
    // Resolution
    document.getElementById('submit-answer-btn').addEventListener('click', submitAnswer);
    document.getElementById('answer-input').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') submitAnswer();
    });
    document.getElementById('play-again-btn').addEventListener('click', playAgain);
}

// Join game
function joinGame() {
    const nameInput = document.getElementById('player-name-input');
    const name = nameInput.value.trim();
    
    if (!name) {
        alert('Please enter your name');
        return;
    }
    
    playerName = name;
    playerId = generatePlayerId();
    
    // Add player to database
    playersRef.child(playerId).set({
        name: playerName,
        totalPnL: 0,
        connected: true
    });
    
    // Set up disconnect handler
    playersRef.child(playerId).onDisconnect().update({ connected: false });
    
    // Show lobby content
    document.getElementById('lobby-content').classList.remove('hidden');
    nameInput.disabled = true;
    document.getElementById('join-btn').disabled = true;
}

// Generate random player ID
function generatePlayerId() {
    return 'player_' + Math.random().toString(36).substr(2, 9);
}

// Generate random question
function generateQuestion() {
    const randomQuestion = questionPool[Math.floor(Math.random() * questionPool.length)];
    document.getElementById('question-input').value = randomQuestion;
    setQuestion(randomQuestion);
}

// Set question
function setQuestion(question) {
    if (!question) {
        question = document.getElementById('question-input').value.trim();
    }
    
    if (!question) {
        alert('Please enter a question');
        return;
    }
    
    gameRef.update({ question: question });
    document.getElementById('current-question-display').textContent = question;
}

// Start game
function startGame() {
    const question = document.getElementById('question-input').value.trim();
    
    if (!question) {
        alert('Please set a question first');
        return;
    }
    
    // Get all connected players
    playersRef.once('value', (snapshot) => {
        const players = snapshot.val() || {};
        const connectedPlayers = Object.keys(players).filter(id => players[id].connected);
        
        if (connectedPlayers.length < 2) {
            alert('Need at least 2 players to start');
            return;
        }
        
        // Set question and initialize round
        const firstPlayer = connectedPlayers[0];
        const initialRange = 1000; // Default starting range
        
        gameRef.update({
            question: question,
            state: 'narrowing',
            currentRound: {
                narrowestRange: initialRange,
                narrowestPlayer: firstPlayer,
                turnIndex: 0,
                passedPlayers: [],
                playerOrder: connectedPlayers
            }
        });
    });
}

// Handle game state changes
function handleGameStateChange(snapshot) {
    const game = snapshot.val();
    if (!game) return;
    
    const state = game.state || 'lobby';
    const question = game.question || '';
    
    // Hide all states
    document.querySelectorAll('.game-state').forEach(el => {
        el.classList.remove('active');
        el.classList.add('hidden');
    });
    
    // Show appropriate state
    switch(state) {
        case 'lobby':
            showLobbyState(question);
            break;
        case 'narrowing':
            showNarrowingState(game);
            break;
        case 'making':
            showMakingState(game);
            break;
        case 'betting':
            showBettingState(game);
            break;
        case 'resolution':
            showResolutionState(game);
            break;
    }
}

// Show lobby state
function showLobbyState(question) {
    document.getElementById('lobby-state').classList.add('active');
    document.getElementById('lobby-state').classList.remove('hidden');
    
    if (question) {
        document.getElementById('question-input').value = question;
        document.getElementById('current-question-display').textContent = question;
    }
    
    // Update player list
    playersRef.once('value', (snapshot) => {
        const players = snapshot.val() || {};
        const playerList = document.getElementById('players-list');
        playerList.innerHTML = '';
        
        Object.values(players).forEach(player => {
            if (player.connected) {
                const li = document.createElement('li');
                li.textContent = player.name;
                playerList.appendChild(li);
            }
        });
    });
}

// Show narrowing state
function showNarrowingState(game) {
    document.getElementById('narrowing-state').classList.add('active');
    document.getElementById('narrowing-state').classList.remove('hidden');
    
    const round = game.currentRound || {};
    const question = game.question || '';
    
    document.getElementById('narrowing-question').textContent = question;
    document.getElementById('current-range-value').textContent = round.narrowestRange || '-';
    document.getElementById('range-player-name').textContent = getPlayerName(round.narrowestPlayer) || '-';
    
    // Update turn indicator
    const playerOrder = round.playerOrder || [];
    const turnIndex = round.turnIndex || 0;
    const passedPlayers = round.passedPlayers || [];
    
    if (passedPlayers.length >= playerOrder.length) {
        // All passed, move to market making
        gameRef.update({
            state: 'making',
            'currentRound/marketMaker': round.narrowestPlayer,
            'currentRound/narrowestRange': round.narrowestRange
        });
        return;
    }
    
    const currentPlayerId = playerOrder[turnIndex];
    const isMyTurn = currentPlayerId === playerId;
    const haveIPassed = passedPlayers.includes(playerId);
    
    if (isMyTurn && !haveIPassed) {
        document.getElementById('current-turn').textContent = `Your turn! Offer a narrower range or pass.`;
        document.getElementById('narrowing-controls').style.display = 'block';
    } else if (haveIPassed) {
        document.getElementById('current-turn').textContent = `You passed. Waiting for others...`;
        document.getElementById('narrowing-controls').style.display = 'none';
    } else {
        document.getElementById('current-turn').textContent = `${getPlayerName(currentPlayerId)}'s turn`;
        document.getElementById('narrowing-controls').style.display = 'none';
    }
}

// Show making state
function showMakingState(game) {
    document.getElementById('making-state').classList.add('active');
    document.getElementById('making-state').classList.remove('hidden');
    
    const round = game.currentRound || {};
    const question = game.question || '';
    const marketMaker = round.marketMaker;
    
    document.getElementById('making-question').textContent = question;
    document.getElementById('market-maker-name-display').textContent = 
        marketMaker === playerId ? 'You are the Market Maker!' : `${getPlayerName(marketMaker)} is setting the spread...`;
    
    const rangeWidth = round.narrowestRange || 0;
    document.getElementById('constraint-range').textContent = rangeWidth;
    
    if (marketMaker === playerId) {
        document.getElementById('bid-ask-inputs').style.display = 'flex';
        document.getElementById('set-spread-btn').style.display = 'block';
        document.getElementById('range-constraint').style.display = 'block';
    } else {
        document.getElementById('bid-ask-inputs').style.display = 'none';
        document.getElementById('set-spread-btn').style.display = 'none';
        document.getElementById('range-constraint').style.display = 'none';
    }
    
    // Update spread display if already set
    if (round.bid && round.ask) {
        document.getElementById('bid-input').value = round.bid;
        document.getElementById('ask-input').value = round.ask;
        updateSpreadDisplay();
    }
}

// Show betting state
function showBettingState(game) {
    document.getElementById('betting-state').classList.add('active');
    document.getElementById('betting-state').classList.remove('hidden');
    
    const round = game.currentRound || {};
    const question = game.question || '';
    const marketMaker = round.marketMaker;
    
    document.getElementById('betting-question').textContent = question;
    document.getElementById('display-bid').textContent = round.bid || '-';
    document.getElementById('display-ask').textContent = round.ask || '-';
    document.getElementById('betting-market-maker-name').textContent = getPlayerName(marketMaker) || '-';
    
    // Check if I'm the market maker
    if (marketMaker === playerId) {
        document.getElementById('betting-controls').style.display = 'none';
    } else {
        document.getElementById('betting-controls').style.display = 'flex';
        
        // Check if I've already bet
        const bets = round.bets || {};
        if (bets[playerId]) {
            document.getElementById('bet-over-btn').disabled = true;
            document.getElementById('bet-under-btn').disabled = true;
        } else {
            document.getElementById('bet-over-btn').disabled = false;
            document.getElementById('bet-under-btn').disabled = false;
        }
    }
    
    // Update bets list
    updateBetsList(round.bets || {});
}

// Show resolution state
function showResolutionState(game) {
    document.getElementById('resolution-state').classList.add('active');
    document.getElementById('resolution-state').classList.remove('hidden');
    
    const round = game.currentRound || {};
    const question = game.question || '';
    
    document.getElementById('resolution-question').textContent = question;
    
    if (round.answer) {
        // Answer already submitted, show results
        showResults(game);
    } else {
        // Show answer input
        document.getElementById('answer-input-section').style.display = 'block';
        document.getElementById('results-section').classList.add('hidden');
    }
}

// Offer range
function offerRange() {
    const rangeInput = document.getElementById('range-input');
    const newRange = parseFloat(rangeInput.value);
    
    if (isNaN(newRange) || newRange <= 0) {
        alert('Please enter a valid positive number');
        return;
    }
    
    roundRef.once('value', (snapshot) => {
        const round = snapshot.val() || {};
        const currentNarrowest = round.narrowestRange || 1000;
        
        if (newRange >= currentNarrowest) {
            alert(`Range must be narrower than $${currentNarrowest}`);
            return;
        }
        
        // Update narrowest range and player
        roundRef.update({
            narrowestRange: newRange,
            narrowestPlayer: playerId,
            turnIndex: (round.turnIndex + 1) % (round.playerOrder?.length || 1)
        });
        
        rangeInput.value = '';
    });
}

// Pass turn
function passTurn() {
    roundRef.once('value', (snapshot) => {
        const round = snapshot.val() || {};
        const passedPlayers = round.passedPlayers || [];
        
        if (!passedPlayers.includes(playerId)) {
            passedPlayers.push(playerId);
            const turnIndex = (round.turnIndex + 1) % (round.playerOrder?.length || 1);
            
            roundRef.update({
                passedPlayers: passedPlayers,
                turnIndex: turnIndex
            });
        }
    });
}

// Update spread display
function updateSpreadDisplay() {
    const bid = parseFloat(document.getElementById('bid-input').value) || 0;
    const ask = parseFloat(document.getElementById('ask-input').value) || 0;
    const spread = Math.abs(ask - bid);
    
    document.getElementById('spread-value').textContent = `Spread: $${spread.toFixed(2)}`;
}

// Set spread
function setSpread() {
    const bid = parseFloat(document.getElementById('bid-input').value);
    const ask = parseFloat(document.getElementById('ask-input').value);
    
    if (isNaN(bid) || isNaN(ask)) {
        alert('Please enter valid bid and ask prices');
        return;
    }
    
    if (ask <= bid) {
        alert('Ask price must be greater than bid price');
        return;
    }
    
    roundRef.once('value', (snapshot) => {
        const round = snapshot.val() || {};
        const rangeWidth = round.narrowestRange || 0;
        const spread = ask - bid;
        
        // Allow small tolerance for floating point
        if (Math.abs(spread - rangeWidth) > 0.01) {
            alert(`Spread ($${spread.toFixed(2)}) must match your range width ($${rangeWidth})`);
            return;
        }
        
        // Set spread and move to betting
        roundRef.update({
            bid: bid,
            ask: ask,
            bets: {}
        });
        
        gameRef.update({ state: 'betting' });
    });
}

// Place bet
function placeBet(position) {
    if (position !== 'over' && position !== 'under') return;
    
    roundRef.once('value', (snapshot) => {
        const round = snapshot.val() || {};
        const bets = round.bets || {};
        
        bets[playerId] = position;
        
        roundRef.update({ bets: bets });
        
        // Check if all non-market-maker players have bet
        playersRef.once('value', (playersSnapshot) => {
            const players = playersSnapshot.val() || {};
            const connectedPlayers = Object.keys(players).filter(id => players[id].connected);
            const marketMaker = round.marketMaker;
            const bettors = connectedPlayers.filter(id => id !== marketMaker);
            
            if (bettors.every(id => bets[id])) {
                // All have bet, move to resolution
                gameRef.update({ state: 'resolution' });
            }
        });
    });
}

// Update bets list
function updateBetsList(bets) {
    const betsList = document.getElementById('bets-list');
    betsList.innerHTML = '';
    
    Object.keys(bets).forEach(playerId => {
        const li = document.createElement('li');
        const name = getPlayerName(playerId);
        const position = bets[playerId];
        
        li.innerHTML = `
            <span>${name}</span>
            <span class="position ${position}">${position.toUpperCase()}</span>
        `;
        betsList.appendChild(li);
    });
}

// Submit answer
function submitAnswer() {
    const answerInput = document.getElementById('answer-input');
    const answer = parseFloat(answerInput.value);
    
    if (isNaN(answer)) {
        alert('Please enter a valid number');
        return;
    }
    
    roundRef.update({ answer: answer });
    gameRef.once('value', (snapshot) => {
        showResults(snapshot.val());
    });
}

// Show results
function showResults(game) {
    document.getElementById('answer-input-section').style.display = 'none';
    document.getElementById('results-section').classList.remove('hidden');
    
    const round = game.currentRound || {};
    const answer = round.answer;
    const bid = round.bid;
    const ask = round.ask;
    const bets = round.bets || {};
    const marketMaker = round.marketMaker;
    
    document.getElementById('result-bid').textContent = bid || '-';
    document.getElementById('result-ask').textContent = ask || '-';
    document.getElementById('actual-answer-display').textContent = answer || '-';
    
    // Calculate PnL for each player
    const results = [];
    let marketMakerPnL = 0;
    
    // Calculate bettor PnLs
    Object.keys(bets).forEach(playerId => {
        const position = bets[playerId];
        let pnl = 0;
        let price = 0;
        
        if (position === 'over') {
            price = ask;
            pnl = answer - ask; // Bought at ask, value is answer
        } else if (position === 'under') {
            price = bid;
            pnl = bid - answer; // Sold at bid, value is answer
        }
        
        results.push({
            playerId: playerId,
            position: position,
            price: price,
            roundPnL: pnl
        });
        
        marketMakerPnL -= pnl; // Market maker is opposite
    });
    
    // Add market maker
    results.push({
        playerId: marketMaker,
        position: 'market-maker',
        price: `${bid} - ${ask}`,
        roundPnL: marketMakerPnL
    });
    
    // Update total PnL in database and display
    const resultsTbody = document.getElementById('results-tbody');
    resultsTbody.innerHTML = '';
    
    results.forEach(result => {
        playersRef.child(result.playerId).once('value', (snapshot) => {
            const player = snapshot.val() || {};
            const oldTotalPnL = player.totalPnL || 0;
            const newTotalPnL = oldTotalPnL + result.roundPnL;
            
            // Update database
            playersRef.child(result.playerId).update({ totalPnL: newTotalPnL });
            
            // Display result
            const tr = document.createElement('tr');
            const name = getPlayerName(result.playerId);
            const positionClass = result.position === 'market-maker' ? 'market-maker' : result.position;
            const positionText = result.position === 'market-maker' ? 'Market Maker' : result.position.toUpperCase();
            
            tr.innerHTML = `
                <td>${name}</td>
                <td><span class="position ${positionClass}">${positionText}</span></td>
                <td>$${result.price}</td>
                <td><span class="pnl ${result.roundPnL >= 0 ? 'positive' : 'negative'}">${result.roundPnL >= 0 ? '+' : ''}$${result.roundPnL.toFixed(2)}</span></td>
                <td><span class="pnl ${newTotalPnL >= 0 ? 'positive' : 'negative'}">${newTotalPnL >= 0 ? '+' : ''}$${newTotalPnL.toFixed(2)}</span></td>
            `;
            resultsTbody.appendChild(tr);
        });
    });
}

// Play again
function playAgain() {
    gameRef.update({
        state: 'lobby',
        question: '',
        currentRound: {}
    });
}

// Update leaderboard
function updateLeaderboard(snapshot) {
    const players = snapshot.val() || {};
    const leaderboardList = document.getElementById('leaderboard-list');
    leaderboardList.innerHTML = '';
    
    // Get current round to highlight market maker
    roundRef.once('value', (roundSnapshot) => {
        const round = roundSnapshot.val() || {};
        const marketMaker = round.marketMaker;
        
        // Convert to array and sort by PnL
        const playerArray = Object.keys(players)
            .filter(id => players[id].connected)
            .map(id => ({
                id: id,
                name: players[id].name,
                totalPnL: players[id].totalPnL || 0
            }))
            .sort((a, b) => b.totalPnL - a.totalPnL);
        
        playerArray.forEach(player => {
            const div = document.createElement('div');
            div.className = 'leaderboard-item';
            if (player.id === marketMaker) {
                div.classList.add('market-maker');
            }
            
            div.innerHTML = `
                <span class="name">${player.name}</span>
                <span class="pnl ${player.totalPnL >= 0 ? 'positive' : 'negative'}">
                    ${player.totalPnL >= 0 ? '+' : ''}$${player.totalPnL.toFixed(2)}
                </span>
            `;
            leaderboardList.appendChild(div);
        });
    });
}

// Get player name by ID
function getPlayerName(id) {
    if (!id) return '-';
    
    // Check cache first
    if (playerNameCache[id]) {
        return playerNameCache[id];
    }
    
    // Check if it's current player
    if (id === playerId && playerName) {
        return playerName;
    }
    
    // Try to get from Firebase synchronously (fallback)
    return '-';
}

// Initialize when page loads
document.addEventListener('DOMContentLoaded', init);

