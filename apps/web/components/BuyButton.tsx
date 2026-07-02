'use client';

// PumpFun URL for $LOTTO token - update this with actual contract address
const PUMPFUN_URL = process.env.NEXT_PUBLIC_PUMPFUN_URL || 'https://pump.fun';

export default function BuyButton() {
  return (
    <div className="gradient-border p-4 md:p-6 flex flex-col justify-center">
      <div className="text-center">
        <p className="text-xs md:text-sm uppercase tracking-widest text-gray-500 mb-2">
          Get Your Tickets
        </p>

        <div className="mb-4 md:mb-6">
          <p className="text-2xl md:text-3xl font-bold text-white mb-2">
            Buy $LOTTO
          </p>
          <p className="text-sm text-gray-400">
            1 Million tokens = 1 ticket
          </p>
        </div>

        <a
          href={PUMPFUN_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary block w-full text-center text-base md:text-lg"
        >
          Buy on PumpFun
        </a>

        <p className="text-xs text-gray-600 mt-3 md:mt-4">
          The more tokens you hold, the better your odds of winning!
        </p>
      </div>
    </div>
  );
}
