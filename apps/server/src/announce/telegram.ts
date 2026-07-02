import { Telegraf } from 'telegraf';
import { truncateWallet, formatTime, formatNumber, type GameEvent } from '@lotto/shared';
import { getState, getSecondsRemaining } from '../game/state';
import { getRecentWinners } from '../db/queries';

// Public URL of your frontend, shown in announcement messages.
// Configure via FRONTEND_URL; defaults to localhost for local development.
const SITE_URL = process.env.FRONTEND_URL || 'http://localhost:3000';

let bot: Telegraf | null = null;
let chatId: string | null = null;

/**
 * Initialize Telegram bot
 */
export function initTelegram(): void {
  const token = process.env.TG_BOT_TOKEN;
  chatId = process.env.TG_CHAT_ID || null;

  if (!token) {
    console.warn('TG_BOT_TOKEN not set - Telegram notifications disabled');
    return;
  }

  bot = new Telegraf(token);

  // Bot commands
  bot.command('lotto', async (ctx) => {
    try {
      const state = getState();
      const secondsRemaining = getSecondsRemaining();

      ctx.reply(
        `🎰 LOTTO Round #${state.roundNumber}\n\n` +
          `⏱ Time: ${formatTime(secondsRemaining)}\n` +
          `💰 Jackpot: ${state.jackpot.toFixed(2)} SOL\n` +
          `🎫 Total Tickets: ${formatNumber(state.totalTickets)}\n` +
          `👥 Holders: ${formatNumber(state.totalHolders)}\n\n` +
          `🔗 ${SITE_URL}`
      );
    } catch (error) {
      ctx.reply('Game not active');
    }
  });

  bot.command('winners', async (ctx) => {
    const winners = await getRecentWinners(10);
    const list = winners
      .map((w, i) => `${i + 1}. ${truncateWallet(w.wallet)} - ${w.amount.toFixed(2)} SOL (${formatNumber(w.tickets)} tickets)`)
      .join('\n');

    ctx.reply(`🏆 Recent Winners:\n\n${list || 'No winners yet!'}`);
  });

  bot.command('help', (ctx) => {
    ctx.reply(
      `🎰 LOTTO Commands\n\n` +
        `/lotto - Current game status\n` +
        `/winners - Recent winners\n` +
        `/help - Show this message\n\n` +
        `🔗 Play at ${SITE_URL}`
    );
  });

  // Start bot with error handling
  bot.launch().then(() => {
    console.log('Telegram bot started');
  }).catch((error) => {
    // Handle 409 conflict error (another bot instance running)
    if (error?.response?.error_code === 409) {
      console.warn('Telegram bot conflict detected - another instance may be running. Disabling polling.');
      // Don't crash - just disable bot polling
    } else {
      console.error('Telegram bot launch error:', error);
    }
  });

  // Graceful shutdown
  process.once('SIGINT', () => bot?.stop('SIGINT'));
  process.once('SIGTERM', () => bot?.stop('SIGTERM'));
}

// Message templates for lottery events
const MESSAGES: Record<string, (e: GameEvent) => string | null> = {
  ROUND_START: (e) =>
    `🎰 ROUND #${e.roundNumber} STARTED\n\n` +
    `⏱ 10:00 on the clock\n` +
    `💰 Jackpot: ${(e.jackpot as number).toFixed(4)} SOL\n` +
    `🎫 Every 1M $LOTTO = 1 ticket\n\n` +
    `🔗 ${SITE_URL}`,

  DRAWING: (e) =>
    `🎲 DRAWING NOW...\n\n` +
    `Round #${e.roundNumber}\n` +
    `🎫 Total Tickets: ${formatNumber(e.totalTickets as number)}\n` +
    `👥 Holders: ${formatNumber(e.totalHolders as number)}\n` +
    `💰 Jackpot: ${(e.jackpot as number).toFixed(4)} SOL`,

  WINNER: (e) =>
    `🏆 ROUND #${e.roundNumber} WINNER 🏆\n\n` +
    `🎫 Wallet: ${e.wallet as string}\n` +
    `💰 Won: ${(e.amount as number).toFixed(4)} SOL\n` +
    `🎟 Tickets: ${formatNumber(e.tickets as number)}/${formatNumber(e.totalTickets as number)}\n\n` +
    `TX: https://solscan.io/tx/${e.txSignature}\n\n` +
    `Next round in 10 seconds...`,

  NO_WINNER: (e) =>
    `Round #${e.roundNumber} ended - no eligible holders\n` +
    `${(e.jackpot as number).toFixed(4)} SOL rolls over`,

  COUNTDOWN: (e) => {
    const seconds = e.seconds as number;
    if (seconds === 10) return `⏰ 10 seconds until drawing...`;
    if (seconds <= 5) return ['5️⃣', '4️⃣', '3️⃣', '2️⃣', '1️⃣'][5 - seconds];
    return null;
  },
};

/**
 * Send message to Telegram
 */
export async function sendTelegram(event: GameEvent): Promise<void> {
  if (!bot || !chatId) return;

  const getMessage = MESSAGES[event.type];
  if (!getMessage) return;

  const message = getMessage(event);
  if (!message) return;

  try {
    await bot.telegram.sendMessage(chatId, message);
  } catch (error) {
    console.error('Telegram send error:', error);
  }
}
