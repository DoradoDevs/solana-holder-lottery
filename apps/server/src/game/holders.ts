import { randomInt } from 'crypto';
import { Connection, PublicKey } from '@solana/web3.js';
import type { TokenHolder } from '@lotto/shared';
import { calculateTickets, TOKEN_DECIMALS } from '@lotto/shared';
import { setHoldersCache, getHoldersCache } from './state';

// Solana connection
const connection = new Connection(
  process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com',
  'confirmed'
);

const TOKEN_MINT = process.env.LOTTO_TOKEN_CA;

// Helius API for faster token holder queries
const HELIUS_API_KEY = process.env.HELIUS_API_KEY;
const HELIUS_RPC_URL = process.env.HELIUS_RPC_URL;

interface HeliusTokenAccount {
  address: string;
  owner: string;
  amount: number;
  decimals: number;
}

interface HeliusResponse {
  result?: {
    token_accounts?: HeliusTokenAccount[];
  };
}

/**
 * Fetch all token holders using Helius DAS API (much faster than standard RPC)
 * Falls back to standard RPC if Helius is not configured
 */
export async function fetchAllHolders(): Promise<TokenHolder[]> {
  if (!TOKEN_MINT) {
    console.warn('LOTTO_TOKEN_CA not configured');
    return [];
  }

  try {
    // Try Helius first (faster)
    if (HELIUS_API_KEY) {
      return await fetchHoldersViaHelius();
    }

    // Fallback to standard RPC
    return await fetchHoldersViaRPC();
  } catch (error) {
    console.error('Error fetching holders:', error);
    return getHoldersCache(); // Return cached data on error
  }
}

/**
 * Fetch holders using Helius getTokenAccounts API
 */
async function fetchHoldersViaHelius(): Promise<TokenHolder[]> {
  const url = HELIUS_RPC_URL || `https://mainnet.helius-rpc.com/?api-key=${HELIUS_API_KEY}`;

  let page = 1;
  const allAccounts: HeliusTokenAccount[] = [];

  // Paginate through all token accounts
  while (true) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 'lotto-holders',
        method: 'getTokenAccounts',
        params: {
          mint: TOKEN_MINT,
          page,
          limit: 1000,
        },
      }),
    });

    const data = (await response.json()) as HeliusResponse;

    if (!data.result?.token_accounts?.length) {
      break;
    }

    allAccounts.push(...data.result.token_accounts);
    page++;

    // Safety limit
    if (page > 100) {
      console.warn('Hit pagination limit while fetching holders');
      break;
    }
  }

  // Convert to TokenHolder format and aggregate by wallet
  const holderMap = new Map<string, number>();

  for (const account of allAccounts) {
    const balance = account.amount / Math.pow(10, account.decimals);
    const existing = holderMap.get(account.owner) || 0;
    holderMap.set(account.owner, existing + balance);
  }

  // Convert to array and calculate tickets
  const holders: TokenHolder[] = [];

  for (const [wallet, balance] of holderMap) {
    const tickets = calculateTickets(balance);
    if (tickets > 0) {
      holders.push({ wallet, balance, tickets });
    }
  }

  // Sort by tickets descending
  holders.sort((a, b) => b.tickets - a.tickets);

  // Update cache
  setHoldersCache(holders);

  console.log(`Fetched ${holders.length} holders with ${holders.reduce((s, h) => s + h.tickets, 0)} total tickets`);

  return holders;
}

/**
 * Fetch holders using standard Solana RPC (slower, but always available)
 */
async function fetchHoldersViaRPC(): Promise<TokenHolder[]> {
  const mintPubkey = new PublicKey(TOKEN_MINT!);

  // Get all token accounts for this mint
  const accounts = await connection.getProgramAccounts(
    new PublicKey('TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA'),
    {
      filters: [
        { dataSize: 165 }, // Token account size
        { memcmp: { offset: 0, bytes: mintPubkey.toBase58() } }, // Mint
      ],
    }
  );

  // Parse accounts and aggregate by owner
  const holderMap = new Map<string, number>();

  for (const { account } of accounts) {
    // Parse token account data
    // Layout: mint (32) + owner (32) + amount (8) + ...
    const owner = new PublicKey(account.data.slice(32, 64)).toBase58();
    const amount = account.data.readBigUInt64LE(64);
    const balance = Number(amount) / Math.pow(10, TOKEN_DECIMALS);

    const existing = holderMap.get(owner) || 0;
    holderMap.set(owner, existing + balance);
  }

  // Convert to array and calculate tickets
  const holders: TokenHolder[] = [];

  for (const [wallet, balance] of holderMap) {
    const tickets = calculateTickets(balance);
    if (tickets > 0) {
      holders.push({ wallet, balance, tickets });
    }
  }

  // Sort by tickets descending
  holders.sort((a, b) => b.tickets - a.tickets);

  // Update cache
  setHoldersCache(holders);

  console.log(`Fetched ${holders.length} holders with ${holders.reduce((s, h) => s + h.tickets, 0)} total tickets (via RPC)`);

  return holders;
}

/**
 * Get a specific holder's ticket count
 */
export async function getHolderTickets(wallet: string): Promise<number> {
  if (!TOKEN_MINT) return 0;

  try {
    const walletPubkey = new PublicKey(wallet);
    const mintPubkey = new PublicKey(TOKEN_MINT);

    // Get all token accounts for this wallet holding our token
    const tokenAccounts = await connection.getParsedTokenAccountsByOwner(walletPubkey, {
      mint: mintPubkey,
    });

    // Sum up balance across all accounts
    let totalBalance = 0;
    for (const { account } of tokenAccounts.value) {
      const parsedInfo = account.data.parsed?.info;
      if (parsedInfo?.tokenAmount?.uiAmount) {
        totalBalance += parsedInfo.tokenAmount.uiAmount;
      }
    }

    return calculateTickets(totalBalance);
  } catch (error) {
    console.error(`Error getting tickets for ${wallet}:`, error);
    return 0;
  }
}

/**
 * Select a random winner from current holders.
 * Each ticket is a separate entry, so more tickets = higher chance.
 *
 * Uses Node's crypto.randomInt (CSPRNG) rather than Math.random() so the draw
 * is cryptographically unbiased and not predictable/manipulable. Math.random()
 * is not suitable for selecting a winner of real funds.
 */
export function selectRandomWinner(holders: TokenHolder[]): TokenHolder | null {
  if (holders.length === 0) return null;

  const totalTickets = holders.reduce((sum, h) => sum + h.tickets, 0);
  if (totalTickets === 0) return null;

  // Cryptographically secure winning ticket number (1 to totalTickets).
  // randomInt(min, max) returns an unbiased integer in [min, max).
  const winningTicket = randomInt(1, totalTickets + 1);

  // Find which holder owns this ticket
  let ticketCount = 0;
  for (const holder of holders) {
    ticketCount += holder.tickets;
    if (ticketCount >= winningTicket) {
      return holder;
    }
  }

  // Shouldn't reach here, but return last holder as fallback
  return holders[holders.length - 1];
}
