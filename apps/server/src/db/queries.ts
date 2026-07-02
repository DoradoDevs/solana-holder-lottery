import prisma from './prisma';
import type { WinnerInfo, BuyInfo } from '@lotto/shared';

/**
 * Create a new round in the database
 */
export async function createRound(roundNumber: number, startsAt: Date, endsAt: Date, jackpot: number) {
  return prisma.round.create({
    data: {
      roundNumber,
      startedAt: startsAt,
      endsAt,
      jackpotAmount: jackpot,
      status: 'active',
    },
  });
}

/**
 * Get the current active round
 */
export async function getActiveRound() {
  return prisma.round.findFirst({
    where: { status: 'active' },
    orderBy: { roundNumber: 'desc' },
  });
}

/**
 * Get round by number
 */
export async function getRoundByNumber(roundNumber: number) {
  return prisma.round.findUnique({
    where: { roundNumber },
  });
}

/**
 * Get the last completed round number
 */
export async function getLastRoundNumber(): Promise<number> {
  const lastRound = await prisma.round.findFirst({
    orderBy: { roundNumber: 'desc' },
  });
  return lastRound?.roundNumber ?? 0;
}

/**
 * Save a buy to the database
 */
export async function saveBuy(
  roundId: string,
  wallet: string,
  solAmount: number,
  tokensReceived: number,
  txSignature: string,
  walletTickets: number
) {
  return prisma.buy.create({
    data: {
      roundId,
      wallet,
      solAmount,
      tokensReceived,
      txSignature,
      timestamp: new Date(),
      walletTickets,
    },
  });
}

/**
 * Update round stats (tickets and holders)
 */
export async function updateRoundStats(roundNumber: number, totalTickets: number, totalHolders: number) {
  return prisma.round.update({
    where: { roundNumber },
    data: {
      totalTickets,
      totalHolders,
    },
  });
}

/**
 * Complete a round with winner info
 */
export async function completeRound(
  roundNumber: number,
  winnerWallet: string | null,
  winnerTickets: number | null,
  jackpotAmount: number,
  totalTickets: number,
  totalHolders: number,
  payoutTx: string | null
) {
  return prisma.round.update({
    where: { roundNumber },
    data: {
      status: 'completed',
      endedAt: new Date(),
      winnerWallet,
      winnerTickets,
      jackpotAmount,
      totalTickets,
      totalHolders,
      payoutTx,
    },
  });
}

/**
 * Save winner record
 */
export async function saveWinner(
  roundNumber: number,
  wallet: string,
  amount: number,
  tickets: number,
  totalTickets: number,
  txSignature: string
) {
  return prisma.winner.create({
    data: {
      roundNumber,
      wallet,
      amount,
      tickets,
      totalTickets,
      txSignature,
      timestamp: new Date(),
    },
  });
}

/**
 * Update winner with social post IDs
 */
export async function updateWinnerSocial(
  roundNumber: number,
  tweetId?: string,
  tgMessageId?: string
) {
  return prisma.winner.updateMany({
    where: { roundNumber },
    data: {
      ...(tweetId && { tweetId }),
      ...(tgMessageId && { tgMessageId }),
    },
  });
}

/**
 * Get recent winners
 */
export async function getRecentWinners(limit: number = 10): Promise<WinnerInfo[]> {
  const winners = await prisma.winner.findMany({
    orderBy: { timestamp: 'desc' },
    take: limit,
  });

  return winners.map((w) => ({
    id: w.id,
    roundNumber: w.roundNumber,
    wallet: w.wallet,
    amount: w.amount,
    tickets: w.tickets,
    txSignature: w.txSignature,
    timestamp: w.timestamp,
  }));
}

/**
 * Get recent buys across all rounds
 */
export async function getRecentBuys(limit: number = 20): Promise<BuyInfo[]> {
  const buys = await prisma.buy.findMany({
    orderBy: { timestamp: 'desc' },
    take: limit,
  });

  return buys.map((b) => ({
    id: b.id,
    wallet: b.wallet,
    solAmount: b.solAmount,
    tokensReceived: b.tokensReceived,
    tickets: b.walletTickets,
    timestamp: b.timestamp,
  }));
}

/**
 * Add fee to accumulator
 */
export async function addFeeAccumulator(roundId: string, amount: number, txSignature: string) {
  return prisma.feeAccumulator.create({
    data: {
      roundId,
      amount,
      txSignature,
      timestamp: new Date(),
    },
  });
}

/**
 * Update round jackpot
 */
export async function updateRoundJackpot(roundNumber: number, jackpot: number) {
  return prisma.round.update({
    where: { roundNumber },
    data: { jackpotAmount: jackpot },
  });
}
