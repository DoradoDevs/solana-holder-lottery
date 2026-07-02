'use client';

import { useEffect, useState, useRef } from 'react';
import { formatTime } from '@lotto/shared';
import { wsClient } from '@/lib/websocket';

interface TimerProps {
  initialTime: number;
}

export default function Timer({ initialTime }: TimerProps) {
  const [timeRemaining, setTimeRemaining] = useState(initialTime);
  const lastServerTime = useRef<{ time: number; receivedAt: number } | null>(null);

  useEffect(() => {
    // Subscribe to WebSocket time updates (authoritative source)
    const unsubscribe = wsClient.subscribe('TIME_UPDATE', (event) => {
      const serverTime = event.secondsRemaining as number;
      lastServerTime.current = { time: serverTime, receivedAt: Date.now() };
      setTimeRemaining(serverTime);
    });

    wsClient.connect();

    // Local countdown as backup when WebSocket is delayed
    // Only counts down if we haven't received a server update recently
    const interval = setInterval(() => {
      const now = Date.now();
      const lastUpdate = lastServerTime.current;

      // If we received a server update within the last 1.5 seconds, skip local tick
      // This prevents the timer from jumping back when delayed WS messages arrive
      if (lastUpdate && now - lastUpdate.receivedAt < 1500) {
        return;
      }

      setTimeRemaining((prev) => Math.max(0, prev - 1));
    }, 1000);

    return () => {
      unsubscribe();
      clearInterval(interval);
    };
  }, []);

  const isCritical = timeRemaining <= 30;
  const isUrgent = timeRemaining <= 60;

  const getTimerClass = () => {
    if (isCritical) return 'text-red-500 timer-critical';
    if (isUrgent) return 'text-lotto-secondary timer-urgent';
    return 'text-lotto-primary timer-normal';
  };

  return (
    <div className="relative" role="timer" aria-live="polite" aria-atomic="true">
      <p className="text-xs md:text-sm uppercase tracking-widest text-gray-500 mb-2 md:mb-4">
        Next Draw In
      </p>

      <div
        className={`text-5xl sm:text-6xl md:text-8xl lg:text-9xl font-bold font-mono timer-display ${getTimerClass()}`}
        aria-label={`${Math.floor(timeRemaining / 60)} minutes and ${timeRemaining % 60} seconds remaining`}
      >
        {formatTime(timeRemaining)}
      </div>

      {isCritical && (
        <div
          className="mt-3 md:mt-4 inline-flex items-center gap-2 px-3 md:px-4 py-1.5 md:py-2 rounded-full bg-red-500/10 border border-red-500/30"
          role="alert"
          aria-live="assertive"
        >
          <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" aria-hidden="true" />
          <span className="text-red-400 text-xs md:text-sm font-medium uppercase tracking-wider">
            Drawing Soon!
          </span>
        </div>
      )}

      {!isCritical && isUrgent && (
        <div
          className="mt-3 md:mt-4 inline-flex items-center gap-2 px-3 md:px-4 py-1.5 md:py-2 rounded-full bg-orange-500/10 border border-orange-500/30"
          role="status"
          aria-live="polite"
        >
          <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse" aria-hidden="true" />
          <span className="text-orange-400 text-xs md:text-sm font-medium uppercase tracking-wider">
            Get Your Tickets!
          </span>
        </div>
      )}
    </div>
  );
}
