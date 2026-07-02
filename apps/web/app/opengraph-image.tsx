import { ImageResponse } from 'next/og';

export const runtime = 'edge';

export const alt = 'LOTTO - Lottery Coin on Solana';
export const size = {
  width: 1200,
  height: 630,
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
        <div style={{ fontSize: 80, marginBottom: 20 }}>🎰</div>
        <div
          style={{
            fontSize: 120,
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
            fontSize: 48,
            color: '#FFFFFF',
            marginBottom: 40,
          }}
        >
          Lottery Coin on Solana
        </div>
        <div
          style={{
            display: 'flex',
            gap: 40,
            alignItems: 'center',
          }}
        >
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '20px 40px',
              background: 'rgba(255,255,255,0.1)',
              borderRadius: 16,
            }}
          >
            <span style={{ fontSize: 24, color: '#888' }}>Every</span>
            <span style={{ fontSize: 48, color: '#00FF88', fontWeight: 700 }}>10 min</span>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '20px 40px',
              background: 'rgba(255,255,255,0.1)',
              borderRadius: 16,
            }}
          >
            <span style={{ fontSize: 24, color: '#888' }}>1M tokens</span>
            <span style={{ fontSize: 48, color: '#FF6B35', fontWeight: 700 }}>= 1 Ticket</span>
          </div>
          <div
            style={{
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              padding: '20px 40px',
              background: 'rgba(255,255,255,0.1)',
              borderRadius: 16,
            }}
          >
            <span style={{ fontSize: 24, color: '#888' }}>Win</span>
            <span style={{ fontSize: 48, color: '#FFFFFF', fontWeight: 700 }}>~90%</span>
          </div>
        </div>
      </div>
    ),
    {
      ...size,
    }
  );
}
