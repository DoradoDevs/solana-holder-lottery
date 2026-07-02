import { getState, updateTicketCounts } from './state';
import { emit } from '../announce/events';
import { saveBuy, getRoundByNumber } from '../db/queries';
import { getHolderTickets, fetchAllHolders } from './holders';
import { calculateTickets } from '@lotto/shared';
import type { IncomingBuy } from '@lotto/shared';

// Debounce full holder refresh to avoid hammering the API
let lastFullRefresh = 0;
const FULL_REFRESH_DEBOUNCE = 10000; // 10 seconds debounce for full refresh

/**
 * Trigger a debounced FULL holder refresh (for sells and periodic sync)
 */
function triggerFullHolderRefresh(): void {
  const now = Date.now();
  if (now - lastFullRefresh >= FULL_REFRESH_DEBOUNCE) {
    lastFullRefresh = now;
    fetchAllHolders().then(() => {
      const updatedState = getState();
      emit('TICKETS_UPDATE', {
        totalTickets: updatedState.totalTickets,
        totalHolders: updatedState.totalHolders,
        recentHolders: [],
      });
    }).catch(err => console.error('Background holder refresh failed:', err));
  }
}

/**
 * Process an incoming buy from the blockchain
 * In Lotto, buys are tracked for the animation but don't affect winner selection
 * Winner is selected randomly from all holders at round end
 */
export async function processBuy(buy: IncomingBuy): Promise<void> {
  const state = getState();

  // Ignore buys if round is not active
  if (state.status !== 'active') {
    console.log(`Buy ignored: Round not active (status: ${state.status})`);
    return;
  }

  // Get round from DB for the roundId
  const round = await getRoundByNumber(state.roundNumber);
  if (!round) {
    console.error(`Round ${state.roundNumber} not found in database`);
    return;
  }

  // Get the wallet's current ticket count from blockchain (after this buy)
  const walletTickets = await getHolderTickets(buy.wallet);

  // Calculate how many NEW tickets this buy adds
  // tokensReceived is the new tokens, calculate tickets from that
  const newTicketsFromBuy = calculateTickets(buy.tokensReceived);

  // IMMEDIATELY update the state totals so this buyer is in the pot right now
  const currentState = getState();
  const newTotalTickets = currentState.totalTickets + newTicketsFromBuy;
  const newTotalHolders = currentState.totalHolders + (walletTickets === newTicketsFromBuy ? 1 : 0); // New holder if they had 0 before
  updateTicketCounts(newTotalTickets, newTotalHolders);

  // Save buy to DB
  try {
    await saveBuy(
      round.id,
      buy.wallet,
      buy.amount,
      buy.tokensReceived,
      buy.txSignature,
      walletTickets
    );
  } catch (error) {
    // Handle duplicate transaction
    if ((error as any)?.code === 'P2002') {
      console.log(`Duplicate buy ignored: ${buy.txSignature}`);
      return;
    }
    throw error;
  }

  console.log(
    `Buy recorded: ${buy.wallet.slice(0, 8)}... spent ${buy.amount.toFixed(4)} SOL for ${buy.tokensReceived.toFixed(0)} tokens (${walletTickets} tickets) - INSTANTLY added to pot`
  );

  // Emit buy event for animation with UPDATED totals
  emit('NEW_BUY', {
    wallet: buy.wallet,
    solAmount: buy.amount,
    tokensReceived: buy.tokensReceived,
    newTickets: walletTickets,
    totalTickets: newTotalTickets,
  });

  // Also emit tickets update so UI refreshes immediately
  emit('TICKETS_UPDATE', {
    totalTickets: newTotalTickets,
    totalHolders: newTotalHolders,
    recentHolders: [],
  });
}

/**
 * Process a sell - someone sold their tokens
 * Immediately reduces ticket count, then triggers full refresh for accuracy
 */
export async function processSell(wallet: string, tokensSold: number): Promise<void> {
  const state = getState();

  // Ignore sells if round is not active
  if (state.status !== 'active') {
    return;
  }

  // Calculate tickets being removed
  const ticketsLost = calculateTickets(tokensSold);

  // IMMEDIATELY reduce ticket count
  if (ticketsLost > 0) {
    const currentState = getState();
    const newTotalTickets = Math.max(0, currentState.totalTickets - ticketsLost);
    updateTicketCounts(newTotalTickets, currentState.totalHolders); // Holder count updated on full refresh

    console.log(
      `Sell detected: ${wallet.slice(0, 8)}... sold ${tokensSold.toFixed(0)} tokens (-${ticketsLost} tickets) - INSTANTLY removed from pot`
    );

    // Emit update so UI refreshes immediately
    emit('TICKETS_UPDATE', {
      totalTickets: newTotalTickets,
      totalHolders: currentState.totalHolders,
      recentHolders: [],
    });
  }

  // Trigger full refresh for accurate count (debounced)
  triggerFullHolderRefresh();
}
