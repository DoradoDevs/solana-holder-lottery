'use client';

import Link from 'next/link';
import { truncateWallet, timeAgo, getSolscanTxUrl, getSolscanWalletUrl, formatNumber, type WinnerInfo } from '@lotto/shared';

interface RecentWinnersProps {
  winners: WinnerInfo[];
}

export default function RecentWinners({ winners }: RecentWinnersProps) {
  return (
    <div className="game-card p-4 md:p-6">
      <div className="flex items-center justify-between mb-3 md:mb-4">
        <h3 className="text-xs md:text-sm uppercase tracking-widest text-gray-500">
          Recent Winners
        </h3>
        <span className="text-xl md:text-2xl" role="img" aria-label="Trophy">🏆</span>
      </div>

      <div className="space-y-2 md:space-y-3">
        {winners.length === 0 ? (
          <div className="text-center py-6 md:py-8">
            <p className="text-gray-600 text-sm md:text-base">No winners yet...</p>
            <p className="text-xs md:text-sm text-gray-700 mt-1">Buy $LOTTO to get tickets!</p>
          </div>
        ) : (
          winners.slice(0, 5).map((winner, index) => (
            <div
              key={winner.id}
              className={`p-2 md:p-3 rounded-lg transition-all ${
                index === 0
                  ? 'bg-lotto-primary/10 border border-lotto-primary/30 shine-effect'
                  : 'bg-white/5 hover:bg-white/10'
              }`}
            >
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-gray-500 text-xs">Round #{winner.roundNumber}</span>
                  {index === 0 && <span className="text-sm" role="img" aria-label="Celebration">🎉</span>}
                </div>
                <span className="text-[10px] md:text-xs text-gray-600">
                  {timeAgo(new Date(winner.timestamp))}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <a
                  href={getSolscanWalletUrl(winner.wallet)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-mono text-white text-xs md:text-sm hover:text-lotto-primary transition-colors"
                >
                  {truncateWallet(winner.wallet)}
                </a>
                <span className="font-bold text-lotto-primary text-sm md:text-base">
                  +{winner.amount.toFixed(2)} SOL
                </span>
              </div>

              <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/10">
                <span className="text-[10px] md:text-xs text-gray-500">
                  Won with {formatNumber(winner.tickets)} tickets
                </span>
                <a
                  href={getSolscanTxUrl(winner.txSignature)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 px-2 py-1 rounded bg-lotto-primary/20 hover:bg-lotto-primary/30 transition-colors text-[10px] md:text-xs text-lotto-primary"
                >
                  <span>View TX</span>
                  <svg className="w-3 h-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                </a>
              </div>
            </div>
          ))
        )}
      </div>

      {winners.length > 0 && (
        <Link
          href="/winners"
          className="flex items-center justify-center gap-2 mt-3 md:mt-4 py-2 md:py-3 rounded-lg bg-white/5 hover:bg-white/10 transition-colors text-xs md:text-sm text-gray-400 hover:text-white"
        >
          <span>View all winners</span>
          <svg className="w-3.5 h-3.5 md:w-4 md:h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
          </svg>
        </Link>
      )}
    </div>
  );
}
