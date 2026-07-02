import type { GameStateResponse, WinnerInfo, BuyInfo, ApiResponse } from '@lotto/shared';

// Set NEXT_PUBLIC_API_URL to your deployed game server URL in production.
// Falls back to the local dev server when unset.
const DEVELOPMENT_API_URL = 'http://localhost:3001';

const getApiUrl = () => {
  return process.env.NEXT_PUBLIC_API_URL || DEVELOPMENT_API_URL;
};

const API_URL = getApiUrl();

export async function fetchGameState(): Promise<ApiResponse<GameStateResponse>> {
  try {
    const response = await fetch(`${API_URL}/api/state`, {
      cache: 'no-store',
    });
    return response.json();
  } catch (error) {
    return {
      success: false,
      error: 'Failed to fetch game state',
    };
  }
}

export async function fetchWinners(): Promise<ApiResponse<WinnerInfo[]>> {
  try {
    const response = await fetch(`${API_URL}/api/winners`, {
      cache: 'no-store',
    });
    return response.json();
  } catch (error) {
    return {
      success: false,
      error: 'Failed to fetch winners',
    };
  }
}

export async function fetchBuys(): Promise<ApiResponse<BuyInfo[]>> {
  try {
    const response = await fetch(`${API_URL}/api/buys`, {
      cache: 'no-store',
    });
    return response.json();
  } catch (error) {
    return {
      success: false,
      error: 'Failed to fetch buys',
    };
  }
}
