import Timer from '@/components/Timer';
import Jackpot from '@/components/Jackpot';
import LotteryAnimation from '@/components/LotteryAnimation';
import RecentWinners from '@/components/RecentWinners';
import BuyButton from '@/components/BuyButton';
import HowToPlay from '@/components/HowToPlay';
import RoundBadge from '@/components/RoundBadge';
import { fetchGameState, fetchWinners } from '@/lib/api';

export const dynamic = 'force-dynamic';
export const revalidate = 0;

export default async function HomePage() {
  const [stateRes, winnersRes] = await Promise.all([
    fetchGameState(),
    fetchWinners(),
  ]);

  const state = stateRes.success ? stateRes.data! : null;
  const winners = winnersRes.success ? winnersRes.data! : [];

  const timeRemaining = state?.timeRemaining ?? 600;
  const jackpot = state?.jackpot ?? 0;
  const totalTickets = state?.totalTickets ?? 0;
  const totalHolders = state?.totalHolders ?? 0;
  const roundNumber = state?.roundNumber ?? 0;

  return (
    <div className="container mx-auto px-4 py-4 md:py-8 max-w-7xl">
      {/* Hero Section - Timer & Jackpot */}
      <section className="text-center mb-8 md:mb-12">
        <div className="mb-4 md:mb-8">
          <RoundBadge initialRound={roundNumber} />
        </div>

        <Timer initialTime={timeRemaining} />

        <div className="mt-4 md:mt-8">
          <Jackpot initialAmount={jackpot} />
        </div>
      </section>

      {/* Main Content Grid */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 mb-8 md:mb-12">
        {/* Lottery Animation */}
        <LotteryAnimation
          initialTickets={totalTickets}
          initialHolders={totalHolders}
        />

        {/* Buy CTA */}
        <div className="space-y-4 md:space-y-6">
          <BuyButton />

          {/* Quick Stats */}
          <div className="game-card p-4 md:p-6">
            <h3 className="text-xs md:text-sm uppercase tracking-widest text-gray-500 mb-4">
              How It Works
            </h3>
            <div className="space-y-3 text-sm text-gray-300">
              <div className="flex items-start gap-3">
                <span className="text-lotto-primary font-bold">1.</span>
                <span>Buy $LOTTO tokens on PumpFun</span>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-lotto-primary font-bold">2.</span>
                <span>Every 1M tokens = 1 lottery ticket</span>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-lotto-primary font-bold">3.</span>
                <span>Every 10 minutes, one ticket wins the pot</span>
              </div>
              <div className="flex items-start gap-3">
                <span className="text-lotto-primary font-bold">4.</span>
                <span>More tokens = more tickets = better odds!</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Recent Winners */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-6 mb-8 md:mb-12">
        <RecentWinners winners={winners} />
        <HowToPlay />
      </section>
    </div>
  );
}
