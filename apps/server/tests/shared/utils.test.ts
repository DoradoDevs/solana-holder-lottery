import { describe, it, expect } from 'vitest';
import {
  truncateWallet,
  formatTime,
  formatDuration,
  formatSOL,
  formatNumber,
  calculateTickets,
} from '@lotto/shared';

describe('shared utils', () => {
  describe('truncateWallet', () => {
    it('truncates a wallet address', () => {
      const wallet = 'ABC123DEF456GHI789JKL012MNO345PQR678STU901';
      expect(truncateWallet(wallet)).toBe('ABC1...U901');
    });

    it('returns Unknown for empty string', () => {
      expect(truncateWallet('')).toBe('Unknown');
    });

    it('handles short wallets', () => {
      expect(truncateWallet('ABC')).toBe('ABC...ABC');
    });
  });

  describe('formatTime', () => {
    it('formats seconds as MM:SS', () => {
      expect(formatTime(600)).toBe('10:00');
      expect(formatTime(300)).toBe('5:00');
      expect(formatTime(65)).toBe('1:05');
      expect(formatTime(9)).toBe('0:09');
      expect(formatTime(0)).toBe('0:00');
    });
  });

  describe('formatDuration', () => {
    it('formats short durations as seconds', () => {
      expect(formatDuration(30)).toBe('30s');
      expect(formatDuration(59)).toBe('59s');
    });

    it('formats medium durations as minutes', () => {
      expect(formatDuration(60)).toBe('1m 0s');
      expect(formatDuration(125)).toBe('2m 5s');
    });

    it('formats long durations as hours', () => {
      expect(formatDuration(3600)).toBe('1h 0m');
      expect(formatDuration(3725)).toBe('1h 2m');
    });
  });

  describe('formatSOL', () => {
    it('formats SOL with default decimals', () => {
      expect(formatSOL(1.234567)).toBe('1.23');
    });

    it('formats SOL with custom decimals', () => {
      expect(formatSOL(1.234567, 4)).toBe('1.2346');
    });
  });

  describe('formatNumber', () => {
    it('formats numbers with commas', () => {
      expect(formatNumber(1000)).toBe('1,000');
      expect(formatNumber(1234567)).toBe('1,234,567');
    });
  });

  describe('calculateTickets', () => {
    it('calculates tickets from token balance', () => {
      expect(calculateTickets(1000000)).toBe(1);
      expect(calculateTickets(10000000)).toBe(10);
      expect(calculateTickets(54600000)).toBe(54);
    });

    it('returns 0 for balances under 1M', () => {
      expect(calculateTickets(999999)).toBe(0);
      expect(calculateTickets(0)).toBe(0);
    });
  });
});
