import type { GameState, GameStatus, TokenHolder } from '@lotto/shared';
import { ROUND_DURATION_MS } from '@lotto/shared';

// In-memory state (backed by DB)
let state: GameState | null = null;

// Cache of token holders (refreshed periodically)
let holdersCache: TokenHolder[] = [];
let lastHoldersUpdate = 0;

/**
 * Initialize a new round
 */
export function initializeRound(roundNumber: number, seedJackpot: number): GameState {
  const now = new Date();
  state = {
    roundNumber,
    startedAt: now,
    endsAt: new Date(now.getTime() + ROUND_DURATION_MS),
    jackpot: seedJackpot,
    status: 'active',
    totalTickets: 0,
    totalHolders: 0,
  };
  return state;
}

/**
 * Get current game state
 */
export function getState(): GameState {
  if (!state) {
    throw new Error('Game state not initialized');
  }
  return state;
}

/**
 * Check if game state is initialized
 */
export function isInitialized(): boolean {
  return state !== null;
}

/**
 * Get seconds remaining in current round
 */
export function getSecondsRemaining(): number {
  if (!state) return 0;
  return Math.max(0, Math.floor((state.endsAt.getTime() - Date.now()) / 1000));
}

/**
 * Update ticket/holder counts
 */
export function updateTicketCounts(totalTickets: number, totalHolders: number): void {
  if (!state) return;
  state.totalTickets = totalTickets;
  state.totalHolders = totalHolders;
}

/**
 * Set jackpot to a specific value
 */
export function setJackpot(amount: number): void {
  if (!state) return;
  state.jackpot = amount;
}

/**
 * Add to jackpot
 */
export function addToJackpot(amount: number): void {
  if (!state) return;
  state.jackpot += amount;
}

/**
 * Update game status
 */
export function setStatus(status: GameStatus): void {
  if (!state) return;
  state.status = status;
}

/**
 * Get current jackpot
 */
export function getJackpot(): number {
  return state?.jackpot ?? 0;
}

/**
 * Get cached holders
 */
export function getHoldersCache(): TokenHolder[] {
  return holdersCache;
}

/**
 * Update holders cache
 */
export function setHoldersCache(holders: TokenHolder[]): void {
  holdersCache = holders;
  lastHoldersUpdate = Date.now();

  // Update state with totals
  if (state) {
    state.totalHolders = holders.length;
    state.totalTickets = holders.reduce((sum, h) => sum + h.tickets, 0);
  }
}

/**
 * Get last holders update timestamp
 */
export function getLastHoldersUpdate(): number {
  return lastHoldersUpdate;
}

/**
 * Reset state (for testing)
 */
export function resetState(): void {
  state = null;
  holdersCache = [];
  lastHoldersUpdate = 0;
}
