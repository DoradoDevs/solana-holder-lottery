// Game State Types
export interface GameState {
  roundNumber: number;
  startedAt: Date;
  endsAt: Date;
  jackpot: number;
  status: GameStatus;
  totalTickets: number;
  totalHolders: number;
}

export type GameStatus = 'active' | 'completing' | 'payout' | 'drawing';

// Holder/Ticket Types
export interface TokenHolder {
  wallet: string;
  balance: number; // Token balance (in UI units, not raw)
  tickets: number; // Number of lottery tickets (floor of millions held)
}

// Buy Types (still track buys for the animation)
export interface IncomingBuy {
  wallet: string;
  amount: number; // SOL spent
  tokensReceived: number; // Tokens received
  txSignature: string;
  timestamp: Date;
}

// Event Types
export type EventType =
  | 'ROUND_START'
  | 'NEW_BUY'
  | 'COUNTDOWN'
  | 'DRAWING'
  | 'WINNER'
  | 'NO_WINNER'
  | 'TICKETS_UPDATE'
  | 'TIME_UPDATE'; // Added: broadcast every second with current state

export interface GameEvent {
  type: EventType;
  timestamp: Date;
  [key: string]: unknown;
}

export interface RoundStartEvent extends GameEvent {
  type: 'ROUND_START';
  roundNumber: number;
  jackpot: number;
  totalTickets: number;
  totalHolders: number;
}

export interface NewBuyEvent extends GameEvent {
  type: 'NEW_BUY';
  wallet: string;
  solAmount: number;
  tokensReceived: number;
  newTickets: number; // Tickets this wallet now has
  totalTickets: number; // Total tickets in the lottery
}

export interface TicketsUpdateEvent extends GameEvent {
  type: 'TICKETS_UPDATE';
  totalTickets: number;
  totalHolders: number;
  recentHolders: TokenHolder[]; // Last few holders for animation
}

export interface CountdownEvent extends GameEvent {
  type: 'COUNTDOWN';
  seconds: number;
  jackpot: number;
  totalTickets: number;
}

export interface DrawingEvent extends GameEvent {
  type: 'DRAWING';
  jackpot: number;
  totalTickets: number;
  totalHolders: number;
}

export interface WinnerEvent extends GameEvent {
  type: 'WINNER';
  wallet: string;
  amount: number;
  tickets: number; // Winner's ticket count
  totalTickets: number;
  roundNumber: number;
  txSignature: string;
}

export interface NoWinnerEvent extends GameEvent {
  type: 'NO_WINNER';
  jackpot: number;
  roundNumber: number;
}

export interface TimeUpdateEvent extends GameEvent {
  type: 'TIME_UPDATE';
  roundNumber: number;
  secondsRemaining: number;
  jackpot: number;
  totalTickets: number;
  totalHolders: number;
}

// WebSocket Message Types
export interface WSMessage {
  channel: string;
  event: GameEvent;
}

// API Response Types
export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
}

export interface GameStateResponse {
  roundNumber: number;
  timeRemaining: number;
  jackpot: number;
  totalTickets: number;
  totalHolders: number;
  status: GameStatus;
}

export interface WinnerInfo {
  id: string;
  roundNumber: number;
  wallet: string;
  amount: number;
  tickets: number;
  txSignature: string;
  timestamp: Date;
}

export interface BuyInfo {
  id: string;
  wallet: string;
  solAmount: number;
  tokensReceived: number;
  tickets: number;
  timestamp: Date;
}
