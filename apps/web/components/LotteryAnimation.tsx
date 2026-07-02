'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { wsClient } from '@/lib/websocket';
import { truncateWallet, formatNumber } from '@lotto/shared';

interface Ticket {
  id: string;
  wallet: string;
  count: number;
  x: number;
  delay: number;
  color: string;
  createdAt: number; // Timestamp for cleanup
}

interface LotteryAnimationProps {
  initialTickets: number;
  initialHolders: number;
}

const TICKET_COLORS = [
  '#00FF88', // Green
  '#00CC6A',
  '#FFD700', // Gold
  '#FF6B35', // Orange
  '#FF4081', // Pink
  '#00BCD4', // Cyan
  '#9C27B0', // Purple
];

export default function LotteryAnimation({ initialTickets, initialHolders }: LotteryAnimationProps) {
  const [totalTickets, setTotalTickets] = useState(initialTickets);
  const [totalHolders, setTotalHolders] = useState(initialHolders);
  const [fallingTickets, setFallingTickets] = useState<Ticket[]>([]);
  const [isDrawing, setIsDrawing] = useState(false);
  const [winner, setWinner] = useState<{ wallet: string; tickets: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const ticketIdRef = useRef(0);

  // Add a new falling ticket animation
  const addFallingTicket = useCallback((wallet: string, count: number) => {
    const containerWidth = containerRef.current?.offsetWidth || 400;
    const newTicket: Ticket = {
      id: `ticket-${ticketIdRef.current++}`,
      wallet,
      count,
      x: Math.random() * (containerWidth - 60),
      delay: Math.random() * 0.3,
      color: TICKET_COLORS[Math.floor(Math.random() * TICKET_COLORS.length)],
      createdAt: Date.now(),
    };

    setFallingTickets(prev => [...prev.slice(-20), newTicket]); // Keep max 20 falling tickets
  }, []);

  // Clean up finished animations (animation duration is 2.5s, remove after 3s)
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setFallingTickets(prev => prev.filter(t => {
        const age = now - t.createdAt;
        return age < 3000; // Remove after 3 seconds
      }));
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const unsubTimeUpdate = wsClient.subscribe('TIME_UPDATE', (event) => {
      setTotalTickets(event.totalTickets as number);
      setTotalHolders(event.totalHolders as number);
    });

    const unsubNewBuy = wsClient.subscribe('NEW_BUY', (event) => {
      const tickets = event.newTickets as number;
      if (tickets > 0) {
        addFallingTicket(event.wallet as string, tickets);
      }
    });

    const unsubTicketsUpdate = wsClient.subscribe('TICKETS_UPDATE', (event) => {
      setTotalTickets(event.totalTickets as number);
      setTotalHolders(event.totalHolders as number);
    });

    const unsubDrawing = wsClient.subscribe('DRAWING', () => {
      setIsDrawing(true);
      setWinner(null);
    });

    const unsubWinner = wsClient.subscribe('WINNER', (event) => {
      setIsDrawing(false);
      setWinner({
        wallet: event.wallet as string,
        tickets: event.tickets as number,
      });

      // Clear winner after 5 seconds
      setTimeout(() => setWinner(null), 5000);
    });

    const unsubRoundStart = wsClient.subscribe('ROUND_START', (event) => {
      setIsDrawing(false);
      setWinner(null);
      setTotalTickets(event.totalTickets as number);
      setTotalHolders(event.totalHolders as number);
      setFallingTickets([]);
    });

    wsClient.connect();

    return () => {
      unsubTimeUpdate();
      unsubNewBuy();
      unsubTicketsUpdate();
      unsubDrawing();
      unsubWinner();
      unsubRoundStart();
    };
  }, [addFallingTicket]);

  return (
    <div className="game-card p-4 md:p-6 relative overflow-hidden" ref={containerRef}>
      {/* Header */}
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-xs md:text-sm uppercase tracking-widest text-gray-500">
          Lottery Pool
        </h3>
        <span className="text-xl md:text-2xl" role="img" aria-label="Slot machine">🎰</span>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 mb-6">
        <div className="text-center p-3 bg-lotto-primary/10 rounded-lg border border-lotto-primary/20">
          <p className="text-2xl md:text-3xl font-bold text-lotto-primary">
            {formatNumber(totalTickets)}
          </p>
          <p className="text-xs text-gray-400 uppercase tracking-wider">Tickets</p>
        </div>
        <div className="text-center p-3 bg-white/5 rounded-lg border border-white/10">
          <p className="text-2xl md:text-3xl font-bold text-white">
            {formatNumber(totalHolders)}
          </p>
          <p className="text-xs text-gray-400 uppercase tracking-wider">Holders</p>
        </div>
      </div>

      {/* Animation Container */}
      <div className="relative h-48 md:h-64 bg-gradient-to-b from-transparent via-lotto-primary/5 to-lotto-primary/10 rounded-lg overflow-hidden border border-lotto-primary/20">
        {/* Pot at bottom */}
        <div className="absolute bottom-0 left-0 right-0 h-16 bg-gradient-to-t from-lotto-primary/30 to-transparent flex items-end justify-center pb-2">
          <div className="w-24 h-12 md:w-32 md:h-16 relative">
            {/* Pot shape */}
            <div className="absolute inset-0 bg-gradient-to-b from-yellow-600 to-yellow-800 rounded-t-lg rounded-b-3xl shadow-lg shadow-yellow-500/30" />
            <div className="absolute inset-x-2 top-2 bottom-4 bg-gradient-to-b from-yellow-500/50 to-transparent rounded-t" />
            {/* Pot glow during drawing */}
            {isDrawing && (
              <div className="absolute inset-0 bg-lotto-primary/50 rounded-t-lg rounded-b-3xl animate-pulse" />
            )}
          </div>
        </div>

        {/* Falling Tickets */}
        {fallingTickets.map((ticket) => (
          <div
            key={ticket.id}
            className="absolute ticket-fall"
            style={{
              left: ticket.x,
              animationDelay: `${ticket.delay}s`,
            }}
          >
            <div
              className="px-2 py-1 rounded text-xs font-bold text-black whitespace-nowrap shadow-lg"
              style={{ backgroundColor: ticket.color }}
            >
              {truncateWallet(ticket.wallet)} ({ticket.count})
            </div>
          </div>
        ))}

        {/* Drawing Animation */}
        {isDrawing && (
          <div
            className="absolute inset-0 flex items-center justify-center bg-black/50 z-10"
            role="alert"
            aria-live="polite"
          >
            <div className="text-center">
              <div className="text-4xl mb-2 animate-bounce" role="img" aria-label="Dice rolling">🎲</div>
              <p className="text-lotto-primary font-bold text-lg animate-pulse">
                Drawing Winner...
              </p>
            </div>
          </div>
        )}

        {/* Winner Announcement */}
        {winner && (
          <div
            className="absolute inset-0 flex items-center justify-center bg-black/70 z-20"
            role="alert"
            aria-live="assertive"
          >
            <div className="text-center p-4 bg-gradient-to-br from-lotto-primary/20 to-yellow-500/20 rounded-xl border border-lotto-primary/50 winner-reveal">
              <div className="text-4xl mb-2" role="img" aria-label="Celebration">🎉</div>
              <p className="text-lotto-primary font-bold text-xl mb-1">WINNER!</p>
              <p className="text-white font-mono text-lg">{truncateWallet(winner.wallet)}</p>
              <p className="text-gray-400 text-sm">{winner.tickets} tickets</p>
            </div>
          </div>
        )}

        {/* Ticket info */}
        <div className="absolute top-2 left-2 right-2 text-center">
          <p className="text-xs text-gray-400">
            1M $LOTTO = 1 Ticket
          </p>
        </div>
      </div>

      {/* How it works */}
      <p className="text-xs text-gray-500 text-center mt-4">
        Every 10 minutes, one ticket is randomly drawn. More tokens = more tickets = better odds!
      </p>
    </div>
  );
}
