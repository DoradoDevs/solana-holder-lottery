// Game Duration
export const ROUND_DURATION_SECONDS = 600; // 10 minutes
export const ROUND_DURATION_MS = ROUND_DURATION_SECONDS * 1000;

// Payout Split (must sum to 1.0)
// 89.5% + 10% + 0.5% = 100%
export const WINNER_PERCENTAGE = 0.895; // 89.5% to winner
export const TEAM_PERCENTAGE = 0.1; // 10% to team
export const TX_FEE_RESERVE = 0.005; // 0.5% remains in fee wallet for future tx fees

// Lottery Settings
export const MIN_TOKENS_FOR_TICKET = 1_000_000; // 1 million tokens = 1 ticket
export const TOKEN_DECIMALS = 6; // Standard SPL token decimals

// Announcement Times (seconds remaining)
export const ANNOUNCEMENT_TIMES = [300, 120, 60, 30, 15, 10, 5, 4, 3, 2, 1];

// Delay between rounds
export const ROUND_DELAY_MS = 10000; // 10 seconds

// WebSocket
export const WS_CHANNEL = 'lotto';

// Solana
export const LAMPORTS_PER_SOL = 1_000_000_000;
