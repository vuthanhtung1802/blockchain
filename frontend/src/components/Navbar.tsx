import React from 'react';
import { Coins, Wallet, Globe, ArrowRightLeft, LogOut, AlertTriangle } from 'lucide-react';
import { CONTRACT_CONFIG } from '../config';
import { shortenAddress, formatNumber } from '../utils/format';

interface NavbarProps {
  account: string | null;
  chainId: number | null;
  isWrongNetwork: boolean;
  evtBalance: string;
  votingPower: string;
  onConnect: () => void;
  onDisconnectView: () => void;
  onOpenJoin: () => void;
  onSwitchNetwork: (targetId: number) => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  account,
  chainId,
  isWrongNetwork,
  evtBalance,
  votingPower,
  onConnect,
  onDisconnectView,
  onOpenJoin,
  onSwitchNetwork,
}) => {
  const isSepolia = chainId === 11155111;
  const isLocalhost = chainId === 31337;

  const networkLabel = isSepolia
    ? 'Sepolia'
    : isLocalhost
    ? 'Localhost 31337'
    : chainId
    ? `Chain ${chainId}`
    : 'Chưa kết nối';

  return (
    <header className="border-b border-border bg-surface/95 backdrop-blur-md sticky top-0 z-30">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-16 py-2.5 flex items-center justify-between gap-3">
        {/* Brand */}
        <a href="#top" className="flex items-center gap-2.5 shrink-0 group">
          <div className="h-9 w-9 rounded-lg bg-cobalt-700 text-white flex items-center justify-center font-bold text-base tracking-tight shadow-sm group-hover:bg-cobalt-800 transition">
            E
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-base sm:text-lg text-ink tracking-tight whitespace-nowrap">
                EventDAO
              </span>
              <span className="hidden sm:inline-block text-[11px] font-mono px-1.5 py-0.5 rounded bg-subtle text-ink-muted border border-border whitespace-nowrap">
                Escrow 70/30
              </span>
            </div>
            <p className="text-xs text-ink-soft hidden lg:block">
              Quản trị và tài trợ sự kiện cộng đồng minh bạch
            </p>
          </div>
        </a>

        {/* Right Controls */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Network Pill */}
          <div
            className={`hidden md:flex items-center rounded-lg px-2.5 py-1.5 text-xs border whitespace-nowrap ${
              isWrongNetwork
                ? 'bg-ochre-100 border-ochre-600/40 text-ochre-700'
                : 'bg-canvas border-border text-ink-muted'
            }`}
          >
            {isWrongNetwork ? (
              <AlertTriangle className="w-3.5 h-3.5 mr-1.5 text-ochre-700" />
            ) : (
              <Globe className="w-3.5 h-3.5 mr-1.5 text-ink-soft" />
            )}
            <span className="font-medium mr-1.5">{networkLabel}</span>
            <button
              type="button"
              onClick={() => onSwitchNetwork(isLocalhost ? 11155111 : 31337)}
              title="Chuyển đổi mạng Localhost / Sepolia"
              aria-label="Chuyển đổi mạng Localhost hoặc Sepolia"
              className="p-0.5 hover:bg-subtle rounded text-ink-soft hover:text-ink transition"
            >
              <ArrowRightLeft className="w-3 h-3" />
            </button>
          </div>

          {/* Join DAO CTA */}
          <button
            type="button"
            onClick={() => {
              if (!account) onConnect();
              else onOpenJoin();
            }}
            className="flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg bg-surface border border-borderStrong hover:border-cobalt-700 hover:text-cobalt-700 text-ink font-medium text-xs sm:text-sm transition whitespace-nowrap"
          >
            <Coins className="w-4 h-4 text-cobalt-700" />
            <span>Nhận EVT</span>
          </button>

          {/* Wallet Status */}
          {account ? (
            <div className="flex items-center gap-2">
              <div className="hidden lg:flex flex-col text-right pr-1">
                <span className="text-xs font-mono font-semibold text-ink tabular-nums">
                  {formatNumber(evtBalance, 1)} EVT
                </span>
                <span className="text-[11px] text-ink-soft tabular-nums">
                  Quyền biểu quyết: {formatNumber(votingPower, 1)}
                </span>
              </div>
              <div className="flex items-center gap-1.5 bg-subtle border border-border rounded-lg pl-2.5 pr-1.5 py-1 whitespace-nowrap">
                <span className="w-2 h-2 rounded-full bg-escrow-600" aria-hidden="true" />
                <span className="font-mono text-xs font-medium text-ink">
                  {shortenAddress(account)}
                </span>
                <button
                  type="button"
                  onClick={onDisconnectView}
                  title="Thoát phiên hiển thị ví"
                  aria-label="Ngắt kết nối hiển thị ví"
                  className="p-1 rounded hover:bg-surface text-ink-soft hover:text-crimson-700 transition"
                >
                  <LogOut className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={onConnect}
              className="flex items-center gap-1.5 px-3 sm:px-3.5 py-1.5 rounded-lg bg-cobalt-700 hover:bg-cobalt-800 text-white text-xs sm:text-sm font-semibold transition shadow-sm whitespace-nowrap"
            >
              <Wallet className="w-4 h-4" />
              <span>Kết nối ví</span>
            </button>
          )}
        </div>
      </div>

      {/* Wrong Network Alert Bar */}
      {isWrongNetwork && (
        <div className="bg-ochre-100 border-t border-ochre-600/30 px-4 py-2 text-xs text-ochre-700">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-2">
            <span>
              Ví đang kết nối sai mạng (Chain {chainId}). Hợp đồng EventDAO hiện chạy trên mạng{' '}
              <strong className="font-mono">{CONTRACT_CONFIG.networkName} ({CONTRACT_CONFIG.chainId})</strong>.
            </span>
            <button
              type="button"
              onClick={() => onSwitchNetwork(CONTRACT_CONFIG.chainId)}
              className="px-2.5 py-1 rounded bg-ochre-700 text-white font-semibold hover:bg-ochre-600 transition"
            >
              Chuyển sang đúng mạng
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
