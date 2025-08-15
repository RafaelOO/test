import React, { useState, useEffect } from 'react';
import { WalletProvider } from '../../services/auth.service';
import './WalletLoginButtons.css';

interface WalletLoginButtonsProps {
  onSuccess: (provider: WalletProvider) => void;
  disabled?: boolean;
  className?: string;
}

export const WalletLoginButtons: React.FC<WalletLoginButtonsProps> = ({
  onSuccess,
  disabled = false,
  className = ''
}) => {
  const [availableWallets, setAvailableWallets] = useState<WalletProvider[]>([]);
  const [connecting, setConnecting] = useState<string | null>(null);

  useEffect(() => {
    // Check which wallets are installed
    const checkWalletAvailability = () => {
      const wallets: WalletProvider[] = [];

      // Check for Xverse
      if (typeof window !== 'undefined' && (window as any).XverseProviders?.BitcoinProvider) {
        wallets.push({
          name: 'xverse',
          isInstalled: true,
          connect: async () => {
            const provider = (window as any).XverseProviders.BitcoinProvider;
            const addresses = await provider.request('getAddresses');
            return addresses.addresses[0].address;
          }
        });
      }

      // Check for Leather (formerly Hiro)
      if (typeof window !== 'undefined' && (window as any).LeatherProvider) {
        wallets.push({
          name: 'leather',
          isInstalled: true,
          connect: async () => {
            const provider = (window as any).LeatherProvider;
            const addresses = await provider.request('getAddresses');
            return addresses.addresses[0].address;
          }
        });
      }

      // Check for UniSat
      if (typeof window !== 'undefined' && (window as any).unisat) {
        wallets.push({
          name: 'unisat',
          isInstalled: true,
          connect: async () => {
            const provider = (window as any).unisat;
            const accounts = await provider.requestAccounts();
            return accounts[0];
          }
        });
      }

      // Add uninstalled wallets for user awareness
      const installedNames = wallets.map(w => w.name);
      const allWallets = ['xverse', 'leather', 'unisat'] as const;
      
      allWallets.forEach(name => {
        if (!installedNames.includes(name)) {
          wallets.push({
            name,
            isInstalled: false,
            connect: async () => {
              throw new Error(`${name} wallet is not installed`);
            }
          });
        }
      });

      setAvailableWallets(wallets);
    };

    checkWalletAvailability();
  }, []);

  const handleWalletConnect = async (wallet: WalletProvider) => {
    if (disabled || connecting) return;

    if (!wallet.isInstalled) {
      // Redirect to wallet installation page
      const installUrls = {
        xverse: 'https://www.xverse.app/',
        leather: 'https://leather.io/',
        unisat: 'https://unisat.io/'
      };
      
      window.open(installUrls[wallet.name], '_blank');
      return;
    }

    try {
      setConnecting(wallet.name);
      await onSuccess(wallet);
    } catch (error) {
      console.error(`Failed to connect ${wallet.name}:`, error);
      // Error handling is done by parent component
    } finally {
      setConnecting(null);
    }
  };

  const getWalletIcon = (walletName: string) => {
    const icons = {
      xverse: (
        <svg className="wallet-button__icon" viewBox="0 0 32 32">
          <circle cx="16" cy="16" r="16" fill="#EE6C3C"/>
          <path d="M16 8L24 16L16 24L8 16L16 8Z" fill="white"/>
        </svg>
      ),
      leather: (
        <svg className="wallet-button__icon" viewBox="0 0 32 32">
          <rect width="32" height="32" rx="8" fill="#5546FF"/>
          <path d="M8 12L16 8L24 12V20L16 24L8 20V12Z" fill="white"/>
        </svg>
      ),
      unisat: (
        <svg className="wallet-button__icon" viewBox="0 0 32 32">
          <circle cx="16" cy="16" r="16" fill="#FF6B00"/>
          <path d="M12 10H20V14H12V10ZM10 16H22V20H10V16Z" fill="white"/>
        </svg>
      )
    };

    return icons[walletName as keyof typeof icons] || (
      <div className="wallet-button__icon wallet-button__icon--placeholder">
        {walletName.charAt(0).toUpperCase()}
      </div>
    );
  };

  const getWalletDisplayName = (walletName: string) => {
    const names = {
      xverse: 'Xverse',
      leather: 'Leather',
      unisat: 'UniSat'
    };
    
    return names[walletName as keyof typeof names] || walletName;
  };

  if (availableWallets.length === 0) {
    return null;
  }

  return (
    <div className={`wallet-login-buttons ${className}`}>
      <div className="wallet-login-buttons__divider">
        <span>or connect wallet</span>
      </div>
      <div className="wallet-login-buttons__container">
        {availableWallets.map((wallet) => (
          <button
            key={wallet.name}
            type="button"
            className={`wallet-button ${
              wallet.isInstalled ? 'wallet-button--installed' : 'wallet-button--not-installed'
            }`}
            onClick={() => handleWalletConnect(wallet)}
            disabled={disabled || connecting === wallet.name}
            aria-label={
              wallet.isInstalled 
                ? `Connect ${getWalletDisplayName(wallet.name)} wallet`
                : `Install ${getWalletDisplayName(wallet.name)} wallet`
            }
          >
            {getWalletIcon(wallet.name)}
            <span className="wallet-button__name">
              {getWalletDisplayName(wallet.name)}
            </span>
            {!wallet.isInstalled && (
              <span className="wallet-button__status">Install</span>
            )}
            {connecting === wallet.name && (
              <span className="wallet-button__status">Connecting...</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
};

export default WalletLoginButtons;