import { ImageResponse } from 'next/og';

export const runtime = 'edge';

export const alt = 'LOTTO - Lottery Coin on Solana';
export const size = {
  width: 1200,
  height: 600,
};
export const contentType = 'image/png';

export default async function Image() {
  return new ImageResponse(
    (
      <div
        style={{
          background: 'linear-gradient(135deg, #0A0A0A 0%, #1A1A1A 100%)',
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily: 'system-ui, sans-serif',
        }}
      >
        <div style={{ fontSize: 60, marginBottom: 20 }}>🎰</div>
        <div
          style={{
            fontSize: 100,
            fontWeight: 900,
            background: 'linear-gradient(90deg, #00FF88, #00CC6A)',
            backgroundClip: 'text',
            color: 'transparent',
            marginBottom: 20,
          }}
        >
          LOTTO
        </div>
        <div
          style={{
            fontSize: 40,
            color: '#FFFFFF',
            marginBottom: 30,
          }}
        >
          Lottery Coin on Solana
        </div>
        <div
          style={{
            fontSize: 28,
            color: '#888888',
          }}
        >
          Hold 1M+ tokens = lottery tickets • Every 10 min one holder wins ~90%
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
