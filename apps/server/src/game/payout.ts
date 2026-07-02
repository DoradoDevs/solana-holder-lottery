import {
  Connection,
  Keypair,
  LAMPORTS_PER_SOL,
  PublicKey,
  SystemProgram,
  Transaction,
  VersionedTransaction,
  sendAndConfirmTransaction,
} from '@solana/web3.js';
import bs58 from 'bs58';
import { WINNER_PERCENTAGE, TEAM_PERCENTAGE } from '@lotto/shared';
import { saveWinner } from '../db/queries';

// Solana connection - use Helius RPC for better reliability
const connection = new Connection(
  process.env.SOLANA_RPC_URL || 'https://api.mainnet-beta.solana.com',
  'confirmed'
);

// Fee wallet keypair for sending payouts
let feeWalletKeypair: Keypair | null = null;
let treasuryWallet: PublicKey | null = null;

/**
 * Initialize the payout wallets from environment
 */
export function initPayoutWallet(): void {
  // Initialize fee wallet (the one that receives creator fees / pot)
  const privateKey = process.env.FEE_WALLET_PRIVATE_KEY;
  if (!privateKey) {
    console.warn('FEE_WALLET_PRIVATE_KEY not set - payouts will be disabled');
    return;
  }

  try {
    const secretKey = bs58.decode(privateKey);
    feeWalletKeypair = Keypair.fromSecretKey(secretKey);
    console.log(`Fee wallet initialized: ${feeWalletKeypair.publicKey.toBase58()}`);
  } catch (error) {
    console.error('Failed to initialize fee wallet:', error);
    return;
  }

  // Initialize treasury wallet (receives 10% of each jackpot)
  const treasuryAddress = process.env.TREASURY_WALLET;
  if (!treasuryAddress) {
    console.warn('TREASURY_WALLET not set - team fees will stay in fee wallet');
  } else {
    try {
      treasuryWallet = new PublicKey(treasuryAddress);
      console.log(`Treasury wallet set: ${treasuryAddress}`);
    } catch (error) {
      console.error('Invalid TREASURY_WALLET address:', error);
    }
  }
}

// Minimum balance to keep in fee wallet for rent-exemption + future tx fees
const MIN_RENT_BALANCE_LAMPORTS = 1_000_000; // 0.001 SOL

/**
 * Process winner payout for lottery
 * 89.5% to winner, 10% to treasury
 * Returns the payout transaction signature
 */
export async function processWinnerPayout(
  winnerWallet: string,
  jackpotAmount: number,
  roundNumber: number,
  winnerTickets: number,
  totalTickets: number
): Promise<string | null> {
  const winnerAmount = jackpotAmount * WINNER_PERCENTAGE;
  const teamAmount = jackpotAmount * TEAM_PERCENTAGE;

  console.log(`Processing lottery payout for Round #${roundNumber}:`);
  console.log(`  Winner: ${winnerWallet} (${winnerTickets}/${totalTickets} tickets)`);
  console.log(`  Prize (89.5%): ${winnerAmount.toFixed(4)} SOL`);
  console.log(`  Team (10%): ${teamAmount.toFixed(4)} SOL`);

  if (!feeWalletKeypair) {
    console.warn('Payout wallet not initialized - skipping payout');
    await saveWinner(roundNumber, winnerWallet, winnerAmount, winnerTickets, totalTickets, 'PAYOUT_DISABLED');
    return null;
  }

  try {
    // Get actual balance and calculate what we can send
    const actualBalance = await connection.getBalance(feeWalletKeypair.publicKey);
    const availableLamports = actualBalance - MIN_RENT_BALANCE_LAMPORTS;

    if (availableLamports <= 0) {
      console.error(`Insufficient balance for payout. Balance: ${actualBalance} lamports`);
      await saveWinner(roundNumber, winnerWallet, winnerAmount, winnerTickets, totalTickets, 'INSUFFICIENT_BALANCE');
      return null;
    }

    const winnerPubkey = new PublicKey(winnerWallet);

    // Calculate lamports, cap to available balance
    let winnerLamports = Math.floor(winnerAmount * LAMPORTS_PER_SOL);
    let teamLamports = Math.floor(teamAmount * LAMPORTS_PER_SOL);
    const totalNeeded = winnerLamports + teamLamports;

    if (totalNeeded > availableLamports) {
      const scale = availableLamports / totalNeeded;
      winnerLamports = Math.floor(winnerLamports * scale);
      teamLamports = Math.floor(teamLamports * scale);
      console.log(`  Scaled payout to available balance: ${(availableLamports / LAMPORTS_PER_SOL).toFixed(4)} SOL`);
    }

    console.log(`  Actual payout: ${(winnerLamports / LAMPORTS_PER_SOL).toFixed(4)} SOL to winner`);

    // Create transaction with transfers
    const transaction = new Transaction();

    // 1. Send to winner
    transaction.add(
      SystemProgram.transfer({
        fromPubkey: feeWalletKeypair.publicKey,
        toPubkey: winnerPubkey,
        lamports: winnerLamports,
      })
    );

    // 2. Send to treasury (if configured and different from fee wallet)
    if (treasuryWallet && !treasuryWallet.equals(feeWalletKeypair.publicKey)) {
      transaction.add(
        SystemProgram.transfer({
          fromPubkey: feeWalletKeypair.publicKey,
          toPubkey: treasuryWallet,
          lamports: teamLamports,
        })
      );
      console.log(`  Treasury transfer added: ${teamAmount.toFixed(4)} SOL`);
    }

    // Get recent blockhash
    const { blockhash } = await connection.getLatestBlockhash();
    transaction.recentBlockhash = blockhash;
    transaction.feePayer = feeWalletKeypair.publicKey;

    // Send and confirm transaction
    const signature = await sendAndConfirmTransaction(
      connection,
      transaction,
      [feeWalletKeypair],
      {
        commitment: 'confirmed',
        maxRetries: 3,
      }
    );

    console.log(`Payout successful: ${signature}`);
    console.log(`  View: https://solscan.io/tx/${signature}`);

    // Save winner record
    await saveWinner(roundNumber, winnerWallet, winnerAmount, winnerTickets, totalTickets, signature);

    return signature;
  } catch (error) {
    console.error('Payout failed:', error);

    await saveWinner(
      roundNumber,
      winnerWallet,
      winnerAmount,
      winnerTickets,
      totalTickets,
      `PAYOUT_FAILED: ${(error as Error).message}`
    );

    return null;
  }
}

/**
 * Get current balance of fee wallet (the pot)
 */
export async function getFeeWalletBalance(): Promise<number> {
  if (!feeWalletKeypair) return 0;

  try {
    const balance = await connection.getBalance(feeWalletKeypair.publicKey);
    return balance / LAMPORTS_PER_SOL;
  } catch (error) {
    console.error('Failed to get fee wallet balance:', error);
    return 0;
  }
}

/**
 * Claim accumulated PumpFun/PumpSwap creator fees
 */
export async function claimCreatorFees(): Promise<string | null> {
  if (!feeWalletKeypair) {
    console.warn('Fee wallet not initialized - cannot claim creator fees');
    return null;
  }

  const publicKey = feeWalletKeypair.publicKey.toBase58();

  try {
    const response = await fetch('https://pumpportal.fun/api/trade-local', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        publicKey,
        action: 'collectCreatorFee',
        priorityFee: 0.00001,
      }),
    });

    if (response.status !== 200) {
      const errorText = await response.text();
      if (errorText.includes('no fees') || errorText.includes('No fees')) {
        console.log('No creator fees available to claim');
        return null;
      }
      console.error('PumpPortal API error:', response.status, errorText);
      return null;
    }

    const data = await response.arrayBuffer();
    const tx = VersionedTransaction.deserialize(new Uint8Array(data));
    tx.sign([feeWalletKeypair]);

    const signature = await connection.sendTransaction(tx, { maxRetries: 3 });
    await connection.confirmTransaction(signature, 'confirmed');

    console.log(`Creator fees claimed: ${signature}`);
    return signature;
  } catch (error) {
    const errorMsg = (error as Error).message || '';
    if (errorMsg.includes('no fees') || errorMsg.includes('No fees') || errorMsg.includes('insufficient')) {
      console.log('No creator fees available to claim');
      return null;
    }
    console.error('Failed to claim creator fees:', error);
    return null;
  }
}
