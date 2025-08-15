/**
 * USP Wallet Integration Example
 * Shows how the wallet layer integrates with the USP transaction builder
 */
import { WalletType } from './index';
/**
 * Complete USP minting flow with wallet integration
 */
export declare function mintUSPArtwork(artworkData: {
    title: string;
    artist: string;
    imageBuffer: Buffer;
    description: string;
}, preferredWallet?: WalletType): Promise<string>;
/**
 * Wallet authentication flow
 */
export declare function authenticateWithWallet(message?: string): Promise<{
    address: string;
    signature: string;
    timestamp: number;
}>;
/**
 * Check wallet readiness for USP operations
 */
export declare function checkWalletReadiness(): Promise<{
    hasWallet: boolean;
    connected: boolean;
    balance: number;
    network: string;
    capabilities: string[];
}>;
export { checkWalletReadiness as checkUSPWalletReadiness, authenticateWithWallet as authenticateUSPWallet, mintUSPArtwork as mintUSPArt };
//# sourceMappingURL=integration-example.d.ts.map