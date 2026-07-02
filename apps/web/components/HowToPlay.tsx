export default function HowToPlay() {
  return (
    <section className="game-card p-4 md:p-8">
      <div className="text-center mb-6 md:mb-10">
        <h2 className="text-xl md:text-2xl font-bold text-white mb-2">How to Play</h2>
        <p className="text-sm md:text-base text-gray-500">Simple lottery, big rewards</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8">
        <div className="text-center">
          <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-lotto-primary/10 border border-lotto-primary/30 flex items-center justify-center mx-auto mb-3 md:mb-4">
            <span className="text-lotto-primary font-bold text-sm md:text-base">1</span>
          </div>
          <h3 className="font-bold text-white mb-2 text-sm md:text-base">Buy $LOTTO</h3>
          <p className="text-xs md:text-sm text-gray-500">
            Buy $LOTTO tokens on PumpFun. Every 1 million tokens gives you 1 lottery ticket.
          </p>
        </div>

        <div className="text-center">
          <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-lotto-primary/10 border border-lotto-primary/30 flex items-center justify-center mx-auto mb-3 md:mb-4">
            <span className="text-lotto-primary font-bold text-sm md:text-base">2</span>
          </div>
          <h3 className="font-bold text-white mb-2 text-sm md:text-base">Hold to Earn Tickets</h3>
          <p className="text-xs md:text-sm text-gray-500">
            More tokens = more tickets. 10M tokens = 10 tickets. 50M tokens = 50 tickets. Simple math!
          </p>
        </div>

        <div className="text-center">
          <div className="w-10 h-10 md:w-12 md:h-12 rounded-full bg-lotto-primary/10 border border-lotto-primary/30 flex items-center justify-center mx-auto mb-3 md:mb-4">
            <span className="text-lotto-primary font-bold text-sm md:text-base">3</span>
          </div>
          <h3 className="font-bold text-white mb-2 text-sm md:text-base">Win the Jackpot</h3>
          <p className="text-xs md:text-sm text-gray-500">
            Every 10 minutes, one ticket is randomly drawn. If it&apos;s yours, you win the pot!
          </p>
        </div>
      </div>

      <div className="mt-6 md:mt-8 p-3 md:p-4 rounded-lg bg-lotto-gold/10 border border-lotto-gold/30 text-center">
        <p className="text-xs md:text-sm text-lotto-gold">
          <span className="font-bold">Pro Tip:</span> The pot fills with creator fees from all $LOTTO trades. More trading = bigger jackpots!
        </p>
      </div>
    </section>
  );
}
