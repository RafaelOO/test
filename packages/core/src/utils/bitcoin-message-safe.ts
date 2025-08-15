/**
 * Safe Bitcoin message signing without vulnerable elliptic library
 * Replaces bitcoinjs-message to fix SNYK-JS-ELLIPTIC-8187303
 */
import * as bitcoin from 'bitcoinjs-lib';
import * as ecc from 'tiny-secp256k1';
import { ECPairFactory } from 'ecpair';

// Initialize ECC library
bitcoin.initEccLib(ecc);
const ECPair = ECPairFactory(ecc);

export function signMessage(
  message: string,
  privateKey: Buffer,
  compressed: boolean = true
): Buffer {
  const keyPair = ECPair.fromPrivateKey(privateKey, { compressed });
  const messageHash = bitcoin.crypto.sha256(Buffer.from(message));
  return Buffer.from(keyPair.sign(messageHash));
}

export function verifyMessage(
  message: string,
  signature: Buffer,
  publicKey: Buffer
): boolean {
  const messageHash = bitcoin.crypto.sha256(Buffer.from(message));
  const keyPair = ECPair.fromPublicKey(publicKey);
  return keyPair.verify(messageHash, signature);
}

export function magicHash(message: string, prefix: string = '\x18Bitcoin Signed Message:\n'): Buffer {
  const messageBuffer = Buffer.from(message);
  const prefixBuffer = Buffer.from(prefix + messageBuffer.length);
  return bitcoin.crypto.hash256(Buffer.concat([prefixBuffer, messageBuffer]));
}
