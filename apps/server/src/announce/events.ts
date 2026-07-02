import { EventEmitter } from 'events';
import { sendTelegram } from './telegram';
import { sendTweet } from './twitter';
import { broadcast } from '../websocket';
import { WS_CHANNEL, type EventType, type GameEvent } from '@lotto/shared';

export const gameEvents = new EventEmitter();

// Extended event types (includes internal events not sent to social)
type InternalEventType = EventType | 'TIME_UPDATE' | 'TICKETS_UPDATE';

/**
 * Emit a game event
 * - Broadcasts to WebSocket clients
 * - Sends to Telegram (for certain events)
 * - Posts to Twitter (for winners only)
 */
export function emit(type: InternalEventType, data: Record<string, unknown>): void {
  const event: GameEvent = {
    type: type as EventType,
    timestamp: new Date(),
    ...data,
  };

  // Always broadcast to WebSocket clients
  broadcast(WS_CHANNEL, event);

  // Send to Telegram (skip frequent internal events)
  if (type !== 'TIME_UPDATE' && type !== 'TICKETS_UPDATE' && type !== 'NEW_BUY') {
    sendTelegram(event).catch((err) => {
      console.error('Failed to send Telegram message:', err);
    });
  }

  // Send to Twitter (only winners)
  if (type === 'WINNER') {
    sendTweet(event).catch((err) => {
      console.error('Failed to send tweet:', err);
    });
  }

  // Emit on internal event emitter
  gameEvents.emit(type, event);
}

/**
 * Subscribe to game events
 */
export function on(type: InternalEventType, handler: (event: GameEvent) => void): void {
  gameEvents.on(type, handler);
}

/**
 * Unsubscribe from game events
 */
export function off(type: InternalEventType, handler: (event: GameEvent) => void): void {
  gameEvents.off(type, handler);
}
