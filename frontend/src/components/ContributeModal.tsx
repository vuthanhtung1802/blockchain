import React, { useState, useEffect } from 'react';
import { X, Heart, ShieldCheck, CheckCircle2, AlertCircle } from 'lucide-react';
import { ProposalData } from '../types';

interface ContributeModalProps {
  isOpen: boolean;
  onClose: () => void;
  proposal: ProposalData | null;
  onContribute: (id: number, ethAmount: string) => Promise<void>;
  txPending: boolean;
  ethBalance: string;
}

export const ContributeModal: React.FC<ContributeModalProps> = ({
  isOpen,
  onClose,
  proposal,
  onContribute,
  txPending,
  ethBalance,
}) => {
  const [amount, setAmount] = useState('0.1');
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setLocalError(null);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !txPending) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, txPending, onClose]);

  if (!isOpen || !proposal) return null;

  const ethNum = parseFloat(amount || '0');
  const maxEth = parseFloat(ethBalance || '0');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!Number.isFinite(ethNum) || ethNum <= 0) {
      setLocalError('Số tiền đóng góp phải lớn hơn 0 ETH.');
      return;
    }
    if (maxEth > 0 && ethNum > maxEth) {
      setLocalError(`Số dư ví hiện tại (${maxEth.toFixed(4)} ETH) không đủ để đóng góp.`);
      return;
    }

    try {
      await onContribute(proposal.id, amount);
      onClose();
    } catch (err: any) {
      setLocalError(err.message || 'Không thể thực hiện đóng góp.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="contribute-title"
      onClick={() => !txPending && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-surface border border-border rounded-xl max-w-md w-full p-6 shadow-xl relative"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={txPending}
          aria-label="Đóng cửa sổ"
          className="absolute top-4 right-4 text-ink-soft hover:text-ink p-1 rounded-lg hover:bg-subtle transition"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-escrow-50 border border-escrow-600/20 flex items-center justify-center text-escrow-700">
            <Heart className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 id="contribute-title" className="text-lg font-bold text-ink">
              Đóng góp cho sự kiện
            </h2>
            <p className="text-xs text-ink-soft truncate">{proposal.title}</p>
          </div>
        </div>

        {localError && (
          <div className="mb-4 p-3 rounded-lg bg-crimson-50 border border-crimson-600/30 text-xs text-crimson-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{localError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex justify-between items-center text-xs mb-1.5 text-ink-muted">
              <label htmlFor="contribAmount" className="font-medium">
                Số ETH đóng góp
              </label>
              <span className="font-mono tabular-nums">Số dư: {maxEth.toFixed(4)} ETH</span>
            </div>
            <div className="relative">
              <input
                id="contribAmount"
                type="number"
                step="any"
                min="0.001"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                required
                className="w-full bg-canvas border border-border rounded-lg px-3.5 py-2.5 pr-14 text-ink font-mono text-base tabular-nums focus:outline-none focus:border-escrow-700 transition"
              />
              <span className="absolute right-3.5 top-3 text-xs font-mono text-ink-soft font-semibold">
                ETH
              </span>
            </div>
          </div>

          <div className="flex gap-2">
            {['0.05', '0.1', '0.25', '0.5', '1.0'].map((preset) => (
              <button
                key={preset}
                type="button"
                onClick={() => setAmount(preset)}
                className={`flex-1 py-1.5 text-xs font-mono rounded-md border transition tabular-nums ${
                  amount === preset
                    ? 'bg-escrow-700 text-white border-escrow-700'
                    : 'bg-canvas border-border text-ink-muted hover:text-ink'
                }`}
              >
                {preset}
              </button>
            ))}
          </div>

          <div className="bg-canvas border border-border rounded-lg p-3.5 text-xs text-ink-muted space-y-1.5">
            <div className="flex items-center gap-1.5 text-escrow-800 font-semibold">
              <ShieldCheck className="w-4 h-4" />
              <span>Quyền lợi bảo vệ nhà tài trợ</span>
            </div>
            <p>• Nếu gây quỹ không đạt mục tiêu khi hết hạn: rút lại 100% số ETH đã góp.</p>
            <p>• Nếu báo cáo sau sự kiện bị cộng đồng bác bỏ: hoàn lại 30% quỹ còn lại.</p>
          </div>

          <div className="pt-2 flex gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={txPending}
              className="flex-1 py-2.5 rounded-lg bg-surface border border-borderStrong hover:bg-subtle text-ink font-medium text-xs sm:text-sm transition"
            >
              Hủy
            </button>
            <button
              type="submit"
              disabled={txPending || ethNum <= 0}
              className="flex-1 py-2.5 rounded-lg bg-escrow-700 hover:bg-escrow-800 disabled:opacity-50 text-white font-semibold text-xs sm:text-sm transition flex items-center justify-center gap-1.5"
            >
              <CheckCircle2 className="w-4 h-4" />
              <span>{txPending ? 'Đang gửi giao dịch...' : 'Xác nhận đóng góp'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
