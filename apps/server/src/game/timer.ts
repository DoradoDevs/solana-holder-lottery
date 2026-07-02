import {
  getState,
  getSecondsRemaining,
  initializeRound,
  setStatus,
  isInitialized,
  setJackpot,
  getHoldersCache,
} from './state';
import { emit } from '../announce/events';
import { fetchAllHolders, selectRandomWinner } from './holders';
import { processWinnerPayout, getFeeWalletBalance, claimCreatorFees } from './payout';
import {
  createRound,
  completeRound,
  getLastRoundNumber,
  updateRoundJackpot,
  updateRoundStats,
} from '../db/queries';
import {
  ANNOUNCEMENT_TIMES,
  ROUND_DELAY_MS,
  ROUND_DURATION_MS,
  WINNER_PERCENTAGE,
} from '@lotto/shared';

let timerInterval: NodeJS.Timeout | null = null;
let announcedTimes = new Set<number>();
let lastHoldersRefresh = 0;
let lastFeeClaim = Date.now();

// Prevent concurrent tick execution and multiple round endings
let isTickRunning = false;
let isRoundEnding = false;

// Refresh holders every 30 seconds
const HOLDERS_REFRESH_INTERVAL = 30000;

/**
 * Start the game timer
 */
export function startTimer(): void {
  if (timerInterval) {
    console.warn('Timer already running');
    return;
  }

  timerInterval = setInterval(() => tick(), 1000);
  console.log('Lotto timer started');
}

/**
 * Stop the game timer
 */
export function stopTimer(): void {
  if (timerInterval) {
    clearInterval(timerInterval);
    timerInterval = null;
    console.log('Lotto timer stopped');
  }
}

/**
 * Timer tick - runs every second
 * Uses lock to prevent concurrent execution
 */
async function tick(): Promise<void> {
  // Prevent concurrent tick execution
  if (isTickRunning) return;
  isTickRunning = true;

  try {
    await executeTick();
  } finally {
    isTickRunning = false;
  }
}

async function executeTick(): Promise<void> {
  if (!isInitialized()) return;

  const state = getState();
  if (state.status !== 'active') return;

  const secondsRemaining = getSecondsRemaining();
  const now = Date.now();

  // Refresh holders periodically
  if (now - lastHoldersRefresh >= HOLDERS_REFRESH_INTERVAL) {
    lastHoldersRefresh = now;
    await refreshHolders();
  }

  // Check for countdown announcements
  if (ANNOUNCEMENT_TIMES.includes(secondsRemaining) && !announcedTimes.has(secondsRemaining)) {
    announcedTimes.add(secondsRemaining);

    if (secondsRemaining <= 10) {
      emit('COUNTDOWN', {
        seconds: secondsRemaining,
        jackpot: state.jackpot,
        totalTickets: state.totalTickets,
      });
    }
  }

  // Broadcast time update every second
  emit('TIME_UPDATE', {
    roundNumber: state.roundNumber,
    secondsRemaining,
    jackpot: state.jackpot,
    totalTickets: state.totalTickets,
    totalHolders: state.totalHolders,
  });

  // Auto-claim creator fees (every 30 seconds)
  if (now - lastFeeClaim >= 30000) {
    lastFeeClaim = now;
    await claimAndUpdateJackpot();
  }

  // Round ended - time to draw!
  if (secondsRemaining <= 0 && !isRoundEnding) {
    await endRound();
  }
}

/**
 * Refresh token holders and update state
 */
async function refreshHolders(): Promise<void> {
  try {
    const holders = await fetchAllHolders();
    const state = getState();

    // Emit update to clients
    emit('TICKETS_UPDATE', {
      totalTickets: state.totalTickets,
      totalHolders: state.totalHolders,
      recentHolders: holders.slice(0, 10), // Top 10 for display
    });

    // Update DB
    await updateRoundStats(state.roundNumber, state.totalTickets, state.totalHolders);
  } catch (error) {
    console.error('Error refreshing holders:', error);
  }
}

/**
 * Claim accumulated creator fees and update jackpot
 */
async function claimAndUpdateJackpot(): Promise<void> {
  try {
    await claimCreatorFees();

    const newBalance = await getFeeWalletBalance();
    const state = getState();
    const oldJackpot = state.jackpot;

    if (Math.abs(newBalance - oldJackpot) > 0.0001) {
      setJackpot(newBalance);
      await updateRoundJackpot(state.roundNumber, newBalance);
      console.log(`Jackpot updated: ${oldJackpot.toFixed(4)} → ${newBalance.toFixed(4)} SOL`);
    }
  } catch (error) {
    console.error('Error claiming fees/updating jackpot:', error);
  }
}

/**
 * End the current round and draw a winner
 * Uses lock to prevent multiple concurrent endings
 */
async function endRound(): Promise<void> {
  // Prevent multiple endRound calls for same round
  if (isRoundEnding) {
    console.warn('Round ending already in progress - skipping');
    return;
  }
  isRoundEnding = true;

  const state = getState();
  setStatus('drawing');

  console.log(`Round ${state.roundNumber} ending - Drawing winner...`);

  // Emit drawing event
  emit('DRAWING', {
    jackpot: state.jackpot,
    totalTickets: state.totalTickets,
    totalHolders: state.totalHolders,
  });

  // Final refresh of holders before drawing
  const holders = await fetchAllHolders();
  const totalTickets = holders.reduce((sum, h) => sum + h.tickets, 0);

  if (holders.length > 0 && totalTickets > 0) {
    // Select random winner
    const winner = selectRandomWinner(holders);

    if (winner) {
      const winnerAmount = state.jackpot * WINNER_PERCENTAGE;

      console.log(`Winner: ${winner.wallet} with ${winner.tickets}/${totalTickets} tickets - ${winnerAmount.toFixed(4)} SOL`);

      // Process payout
      setStatus('payout');
      const payoutTx = await processWinnerPayout(
        winner.wallet,
        state.jackpot,
        state.roundNumber,
        winner.tickets,
        totalTickets
      );

      // Update round in DB
      await completeRound(
        state.roundNumber,
        winner.wallet,
        winner.tickets,
        state.jackpot,
        totalTickets,
        holders.length,
        payoutTx
      );

      // Emit winner event
      emit('WINNER', {
        wallet: winner.wallet,
        amount: winnerAmount,
        tickets: winner.tickets,
        totalTickets,
        roundNumber: state.roundNumber,
        txSignature: payoutTx || 'pending',
      });
    } else {
      await handleNoWinner(state, totalTickets, holders.length);
    }
  } else {
    await handleNoWinner(state, 0, 0);
  }

  // Schedule new round
  console.log(`Next round starting in ${ROUND_DELAY_MS / 1000} seconds...`);

  setTimeout(async () => {
    try {
      await startNewRound();
    } finally {
      // Reset lock after new round starts
      isRoundEnding = false;
    }
  }, ROUND_DELAY_MS);
}

/**
 * Handle case when there's no winner
 */
async function handleNoWinner(state: any, totalTickets: number, totalHolders: number): Promise<void> {
  console.log(`No eligible holders in round ${state.roundNumber} - jackpot rolls over`);

  await completeRound(
    state.roundNumber,
    null,
    null,
    state.jackpot,
    totalTickets,
    totalHolders,
    null
  );

  emit('NO_WINNER', {
    jackpot: state.jackpot,
    roundNumber: state.roundNumber,
  });
}

/**
 * Start a new round
 */
export async function startNewRound(): Promise<void> {
  const lastRoundNumber = await getLastRoundNumber();
  const newRoundNumber = lastRoundNumber + 1;

  // Get current fee wallet balance as jackpot
  const jackpot = await getFeeWalletBalance();

  const now = new Date();
  const endsAt = new Date(now.getTime() + ROUND_DURATION_MS);

  // Create round in DB
  await createRound(newRoundNumber, now, endsAt, jackpot);

  // Initialize in-memory state
  initializeRound(newRoundNumber, jackpot);

  // Clear announced times and reset timers
  announcedTimes.clear();
  lastHoldersRefresh = 0;
  lastFeeClaim = Date.now();

  // Fetch initial holders
  await fetchAllHolders();

  const state = getState();

  console.log(`Round ${newRoundNumber} started - Jackpot: ${jackpot.toFixed(4)} SOL - ${state.totalTickets} tickets from ${state.totalHolders} holders`);

  // Emit round start event
  emit('ROUND_START', {
    roundNumber: newRoundNumber,
    jackpot,
    totalTickets: state.totalTickets,
    totalHolders: state.totalHolders,
  });
}

/**
 * Initialize the game (called on server start)
 */
export async function initializeGame(): Promise<void> {
  console.log('Initializing Lotto game...');

  // Check for existing active round
  const { getActiveRound } = await import('../db/queries.js');
  const activeRound = await getActiveRound();

  if (activeRound) {
    const now = new Date();
    const endsAt = new Date(activeRound.endsAt);

    if (endsAt > now) {
      // Round still active - resume it
      console.log(`Resuming round ${activeRound.roundNumber}`);

      initializeRound(activeRound.roundNumber, activeRound.jackpotAmount);

      // Fetch current holders
      await fetchAllHolders();
    } else {
      // Round expired while server was down
      console.log(`Round ${activeRound.roundNumber} expired - starting new round`);
      await startNewRound();
    }
  } else {
    // No active round - start fresh
    await startNewRound();
  }

  // Start timer
  startTimer();
}
