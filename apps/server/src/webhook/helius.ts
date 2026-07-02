import { Router, type Request, type Response } from 'express';
import crypto from 'crypto';
import { processBuy, processSell } from '../game/processor';
import { addToJackpot, getState, isInitialized } from '../game/state';
import { addFeeAccumulator, getRoundByNumber } from '../db/queries';
import { LAMPORTS_PER_SOL } from '@lotto/shared';

const router = Router();

const LOTTO_TOKEN_CA = process.env.LOTTO_TOKEN_CA;
const FEE_WALLET = process.env.FEE_WALLET;
const HELIUS_WEBHOOK_SECRET = process.env.HELIUS_WEBHOOK_SECRET;

// Simple rate limiting with cleanup
const RATE_LIMIT_WINDOW = 1000;
const RATE_LIMIT_MAX = 100;
const RATE_LIMIT_CLEANUP_INTERVAL = 60000; // Clean up expired entries every minute
const requestCounts = new Map<string, { count: number; resetAt: number }>();

// Periodically clean up expired rate limit entries to prevent memory leak
setInterval(() => {
  const now = Date.now();
  for (const [ip, record] of requestCounts.entries()) {
    if (now > record.resetAt) {
      requestCounts.delete(ip);
    }
  }
}, RATE_LIMIT_CLEANUP_INTERVAL);

function isRateLimited(ip: string): boolean {
  const now = Date.now();
  const record = requestCounts.get(ip);

  if (!record || now > record.resetAt) {
    requestCounts.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW });
    return false;
  }

  record.count++;
  return record.count > RATE_LIMIT_MAX;
}

interface HeliusEnhancedTransaction {
  signature: string;
  timestamp: number;
  type: string;
  source: string;
  fee: number;
  feePayer: string;
  slot: number;
  nativeTransfers?: Array<{
    fromUserAccount: string;
    toUserAccount: string;
    amount: number;
  }>;
  tokenTransfers?: Array<{
    fromUserAccount: string;
    toUserAccount: string;
    fromTokenAccount: string;
    toTokenAccount: string;
    tokenAmount: number;
    mint: string;
  }>;
  accountData?: Array<{
    account: string;
    nativeBalanceChange: number;
    tokenBalanceChanges: Array<{
      mint: string;
      rawTokenAmount: {
        tokenAmount: string;
        decimals: number;
      };
      userAccount: string;
    }>;
  }>;
  description?: string;
  events?: {
    swap?: {
      nativeInput?: { account: string; amount: string };
      nativeOutput?: { account: string; amount: string };
      tokenInputs?: Array<{ mint: string; tokenAmount: number; userAccount: string }>;
      tokenOutputs?: Array<{ mint: string; tokenAmount: number; userAccount: string }>;
    };
  };
}

type HeliusEvent = HeliusEnhancedTransaction;

const IS_PRODUCTION = process.env.NODE_ENV === 'production';

function verifySignature(payload: string, signature: string | undefined): boolean {
  // In production, require webhook secret for security
  if (IS_PRODUCTION && !HELIUS_WEBHOOK_SECRET) {
    console.error('SECURITY: HELIUS_WEBHOOK_SECRET not set in production - rejecting webhook');
    return false;
  }

  // In development, allow unsigned requests if secret not configured
  if (!HELIUS_WEBHOOK_SECRET) {
    console.warn('HELIUS_WEBHOOK_SECRET not set - accepting unsigned webhook (dev only)');
    return true;
  }

  // Require signature when secret is configured
  if (!signature) {
    console.warn('Webhook signature missing');
    return false;
  }

  const hmac = crypto.createHmac('sha256', HELIUS_WEBHOOK_SECRET);
  hmac.update(payload);
  const expectedSignature = hmac.digest('hex');

  try {
    return crypto.timingSafeEqual(
      Buffer.from(signature),
      Buffer.from(expectedSignature)
    );
  } catch {
    return false;
  }
}

router.post('/helius', async (req: Request, res: Response) => {
  try {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(ip)) {
      res.status(429).json({ error: 'Too many requests' });
      return;
    }

    const signature = req.headers['x-helius-signature'] as string | undefined;
    const payload = JSON.stringify(req.body);

    if (!verifySignature(payload, signature)) {
      console.warn('Invalid webhook signature');
      res.status(401).json({ error: 'Invalid signature' });
      return;
    }

    if (!isInitialized()) {
      console.warn('Game not initialized - ignoring webhook');
      res.status(200).json({ success: true, message: 'Game not initialized' });
      return;
    }

    const events: HeliusEvent[] = Array.isArray(req.body) ? req.body : [req.body];

    for (const event of events) {
      await processHeliusEvent(event);
    }

    res.status(200).json({ success: true });
  } catch (error) {
    console.error('Webhook error:', error);
    res.status(500).json({ error: 'Internal error' });
  }
});

async function processHeliusEvent(event: HeliusEvent): Promise<void> {
  console.log(`Received ${event.type} event: ${event.signature}`);

  if (event.type === 'SWAP') {
    await handleSwapEvent(event);
  }

  if (event.type === 'TRANSFER') {
    await handleTransferEvent(event);
  }
}

async function handleSwapEvent(event: HeliusEnhancedTransaction): Promise<void> {
  // Method 1: Check events.swap for structured swap data
  if (event.events?.swap) {
    const swap = event.events.swap;

    // Check for BUY: SOL in, tokens out
    if (swap.nativeInput && swap.tokenOutputs?.length) {
      const tokenOutput = swap.tokenOutputs.find((t) => t.mint === LOTTO_TOKEN_CA);
      if (tokenOutput) {
        const solAmount = parseInt(swap.nativeInput.amount) / LAMPORTS_PER_SOL;
        const wallet = swap.nativeInput.account;
        const tokensReceived = tokenOutput.tokenAmount;

        console.log(`SWAP BUY detected: ${wallet.slice(0, 8)}... bought ${tokensReceived.toFixed(0)} tokens for ${solAmount.toFixed(4)} SOL`);

        await processBuy({
          wallet,
          amount: solAmount,
          tokensReceived,
          txSignature: event.signature,
          timestamp: new Date(event.timestamp * 1000),
        });
        return;
      }
    }

    // Check for SELL: tokens in, SOL out
    if (swap.nativeOutput && swap.tokenInputs?.length) {
      const tokenInput = swap.tokenInputs.find((t) => t.mint === LOTTO_TOKEN_CA);
      if (tokenInput) {
        const solReceived = parseInt(swap.nativeOutput.amount) / LAMPORTS_PER_SOL;
        const wallet = swap.nativeOutput.account;
        const tokensSold = tokenInput.tokenAmount;

        console.log(`SWAP SELL detected: ${wallet.slice(0, 8)}... sold ${tokensSold.toFixed(0)} tokens for ${solReceived.toFixed(4)} SOL`);

        await processSell(wallet, tokensSold);
        return;
      }
    }
  }

  // Method 2: Check tokenTransfers for our token
  if (event.tokenTransfers?.length) {
    const tokenTransfer = event.tokenTransfers.find((t) => t.mint === LOTTO_TOKEN_CA);
    if (tokenTransfer) {
      const buyer = tokenTransfer.toUserAccount;
      const tokensReceived = tokenTransfer.tokenAmount;

      const solTransfers = event.nativeTransfers?.filter(
        (t) => t.fromUserAccount === buyer && t.amount > 0
      ) || [];

      const solTransfer = solTransfers.reduce((max, t) =>
        t.amount > (max?.amount || 0) ? t : max,
        solTransfers[0]
      );

      if (solTransfer) {
        const solAmount = solTransfer.amount / LAMPORTS_PER_SOL;

        console.log(`TOKEN BUY detected: ${buyer.slice(0, 8)}... bought ${tokensReceived.toFixed(0)} tokens for ${solAmount.toFixed(4)} SOL`);

        await processBuy({
          wallet: buyer,
          amount: solAmount,
          tokensReceived,
          txSignature: event.signature,
          timestamp: new Date(event.timestamp * 1000),
        });
        return;
      }
    }
  }

  // Method 3: Check accountData for balance changes
  if (event.accountData?.length) {
    for (const account of event.accountData) {
      const tokenChange = account.tokenBalanceChanges?.find(
        (t) => t.mint === LOTTO_TOKEN_CA && parseFloat(t.rawTokenAmount.tokenAmount) > 0
      );

      if (tokenChange && account.nativeBalanceChange < 0) {
        const solAmount = Math.abs(account.nativeBalanceChange) / LAMPORTS_PER_SOL;
        const tokensReceived = parseFloat(tokenChange.rawTokenAmount.tokenAmount) / Math.pow(10, tokenChange.rawTokenAmount.decimals);

        console.log(`ACCOUNT BUY detected: ${account.account.slice(0, 8)}... bought ${tokensReceived.toFixed(0)} tokens for ${solAmount.toFixed(4)} SOL`);

        await processBuy({
          wallet: account.account,
          amount: solAmount,
          tokensReceived,
          txSignature: event.signature,
          timestamp: new Date(event.timestamp * 1000),
        });
        return;
      }
    }
  }
}

async function handleTransferEvent(event: HeliusEnhancedTransaction): Promise<void> {
  if (event.nativeTransfers?.length) {
    for (const transfer of event.nativeTransfers) {
      if (transfer.toUserAccount === FEE_WALLET && transfer.amount > 0) {
        const solAmount = transfer.amount / LAMPORTS_PER_SOL;

        console.log(`FEE DEPOSIT: ${solAmount.toFixed(4)} SOL to pot`);

        const state = getState();
        addToJackpot(solAmount);

        const round = await getRoundByNumber(state.roundNumber);
        if (round) {
          await addFeeAccumulator(round.id, solAmount, event.signature);
        }
        return;
      }
    }
  }
}

router.get('/helius/health', (_req: Request, res: Response) => {
  res.json({
    status: 'ok',
    tokenCA: LOTTO_TOKEN_CA ? 'configured' : 'not configured',
    feeWallet: FEE_WALLET ? 'configured' : 'not configured',
  });
});

export default router;
