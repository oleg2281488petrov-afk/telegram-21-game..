const tg = window.Telegram.WebApp;
tg.ready(); tg.expand();

const dealerCardsContainer = document.getElementById('dealer-cards');
const playerCardsContainer = document.getElementById('player-cards');
const dealerScoreEl = document.getElementById('dealer-score');
const playerScoreEl = document.getElementById('player-score');
const statusText = document.getElementById('status-text');
const dealerEmotion = document.getElementById('dealer-emotion');
const mainDeck = document.getElementById('main-deck');

const btnHit = document.getElementById('btn-hit');
const btnStand = document.getElementById('btn-stand');
const btnStart = document.getElementById('btn-start');

let deck = [];
let playerHand = [];
let dealerHand = [];
let playerScore = 0;
let dealerScore = 0;
let gameInProgress = false;
let dealerHiddenCard = null;

const suits = [
    { name: 'hearts', symbol: '♥️', isRed: true },
    { name: 'diamonds', symbol: '♦️', isRed: true },
    { name: 'clubs', symbol: '♣️', isRed: false },
    { name: 'spades', symbol: '♠️', isRed: false }
];

const values = [
    { name: '2', weight: 2 }, { name: '3', weight: 3 }, { name: '4', weight: 4 },
    { name: '5', weight: 5 }, { name: '6', weight: 6 }, { name: '7', weight: 7 },
    { name: '8', weight: 8 }, { name: '9', weight: 9 }, { name: '10', weight: 10 },
    { name: 'J', weight: 2 }, { name: 'Q', weight: 3 }, { name: 'K', weight: 4 },
    { name: 'A', weight: 11 }
];

function createDeck() {
    let newDeck = [];
    for (let suit of suits) {
        for (let val of values) { newDeck.push({ ...val, suit: suit }); }
    }
    for (let i = newDeck.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [newDeck[i], newDeck[j]] = [newDeck[j], newDeck[i]];
    }
    return newDeck;
}

function calculateScore(hand) {
    let score = hand.reduce((sum, card) => sum + card.weight, 0);
    let aceCount = hand.filter(card => card.name === 'A').length;
    while (score > 21 && aceCount > 0) { score -= 10; aceCount--; }
    return score;
}

// ЭПИЧЕСКАЯ РАЗДАЧА ИЗ КОЛОДЫ
function dealCardToContainer(card, container, isHidden = false) {
    const wrapper = document.createElement('div');
    wrapper.className = 'card-wrapper';
    wrapper.innerHTML = `
        <div class="card-back"></div>
        <div class="card-front ${card.suit.isRed ? 'red' : ''}">
            <div class="card-corner"><span>${card.name}</span><span>${card.suit.symbol}</span></div>
            <div class="card-center-suit">${card.suit.symbol}</div>
            <div class="card-corner" style="transform: rotate(180deg);"><span>${card.name}</span><span>${card.suit.symbol}</span></div>
        </div>
    `;

    // Вычисляем траекторию полета из колоды в целевой контейнер
    const deckRect = mainDeck.getBoundingClientRect();
    container.appendChild(wrapper); // Добавляем в контейнер, чтобы узнать его будущие координаты
    const targetRect = wrapper.getBoundingClientRect();

    // Временно сдвигаем карту назад в колоду через CSS Translate
    const diffX = deckRect.left - targetRect.left;
    const diffY = deckRect.top - targetRect.top;
    
    wrapper.style.transform = `translate(${diffX}px, ${diffY}px) scale(0.9)`;
    
    // Запускаем полет
    requestAnimationFrame(() => {
        setTimeout(() => {
            wrapper.classList.add('animated');
            wrapper.style.transform = 'translate(0, 0) scale(1)';
            
            // Переворачиваем лицом вверх ТОЛЬКО после прилета (если она не скрытая)
            setTimeout(() => {
                if (!isHidden) {
                    wrapper.classList.add('flipped');
                }
            }, 300);
        }, 50);
    });

    return wrapper;
}

function startGame() {
    deck = createDeck(); playerHand = []; dealerHand = []; dealerHiddenCard = null;
    dealerCardsContainer.innerHTML = ''; playerCardsContainer.innerHTML = '';
    dealerScoreEl.innerText = '0'; playerScoreEl.innerText = '0';
    statusText.innerText = 'Удачи!'; dealerEmotion.innerText = '🧐';
    
    gameInProgress = true;
    btnStart.classList.add('hidden'); btnHit.classList.remove('hidden'); btnStand.classList.remove('hidden');

    // Поочередная красивая раздача
    setTimeout(() => {
        const card = deck.pop(); playerHand.push(card);
        dealCardToContainer(card, playerCardsContainer);
        playerScoreEl.innerText = calculateScore(playerHand);
    }, 100);

    setTimeout(() => {
        const card = deck.pop(); dealerHand.push(card);
        dealCardToContainer(card, dealerCardsContainer);
        dealerScoreEl.innerText = calculateScore(dealerHand);
    }, 400);

    setTimeout(() => {
        const card = deck.pop(); playerHand.push(card);
        dealCardToContainer(card, playerCardsContainer);
        playerScore = calculateScore(playerHand);
        playerScoreEl.innerText = playerScore;
        if (playerScore === 21) stand();
    }, 700);

    setTimeout(() => {
        dealerHiddenCard = deck.pop(); dealerHand.push(dealerHiddenCard);
        dealerHiddenCard.element = dealCardToContainer(dealerHiddenCard, dealerCardsContainer, true);
    }, 1000);
}

function hitPlayer() {
    if (!gameInProgress) return;
    if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');

    const card = deck.pop(); playerHand.push(card);
    dealCardToContainer(card, playerCardsContainer);
    
    playerScore = calculateScore(playerHand);
    playerScoreEl.innerText = playerScore;

    if (playerScore > 21) {
        revealDealerCard();
        endGame('Перебор! Вы проиграли. 😞', '😂');
    }
}

function revealDealerCard() {
    if (dealerHiddenCard && dealerHiddenCard.element) {
        dealerHiddenCard.element.classList.add('flipped');
    }
    dealerScore = calculateScore(dealerHand);
    dealerScoreEl.innerText = dealerScore;
}

function stand() {
    if (!gameInProgress) return;
    if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('medium');

    revealDealerCard();
    dealerEmotion.innerText = '😬';

    let dealerTurnInterval = setInterval(() => {
        if (dealerScore < 17) {
            const card = deck.pop(); dealerHand.push(card);
            dealCardToContainer(card, dealerCardsContainer);
            dealerScore = calculateScore(dealerHand);
            dealerScoreEl.innerText = dealerScore;
        } else {
            clearInterval(dealerTurnInterval);
            determineWinner();
        }
    }, 600);
}

function determineWinner() {
    if (dealerScore > 21) endGame('У дилера перебор! Вы победили! 🎉', '😭');
    else if (playerScore > dealerScore) endGame('Вы выиграли! 🎉', '😡');
    else if (playerScore < dealerScore) endGame('Дилер выиграл.', '😎');
    else endGame('Ничья!', '🤝');
}

function endGame(message, emotion) {
    gameInProgress = false;
    statusText.innerText = message;
    dealerEmotion.innerText = emotion;

    if (tg.HapticFeedback) tg.HapticFeedback.notificationOccurred(message.includes('выиграли') || message.includes('перебор') ? 'success' : 'error');

    btnStart.classList.remove('hidden'); btnHit.classList.add('hidden'); btnStand.classList.add('hidden');
}

// СИСТЕМА СМАЙЛИКОВ ДЛЯ ОБЩЕНИЯ
function sendEmoji(emoji) {
    if (tg.HapticFeedback) tg.HapticFeedback.impactOccurred('light');
    
    const el = document.createElement('div');
    el.className = 'floating-emoji';
    el.innerText = emoji;
    
    // Рандомное смещение влево-вправо, чтобы летели красиво
    el.style.left = Math.random() * 60 + 20 + '%';
    document.body.appendChild(el);
    
    // Бот реагирует на твой смайлик, если игра идет
    if (gameInProgress) {
        if (emoji === '😎') dealerEmotion.innerText = '😏';
        if (emoji === '😭') dealerEmotion.innerText = '😈';
        if (emoji === '🤑') dealerEmotion.innerText = '🤨';
    }

    setTimeout(() => el.remove(), 1500);
}