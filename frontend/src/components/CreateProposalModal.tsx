import React, { useState, useEffect } from 'react';
import { X, PlusCircle, AlertCircle, Calendar, MapPin, DollarSign, Clock, Tag } from 'lucide-react';
import { ProposalMetadata } from '../types';

interface CreateProposalModalProps {
  isOpen: boolean;
  onClose: () => void;
  onCreate: (
    title: string,
    metadata: ProposalMetadata,
    goalEth: string,
    fundingDays: number
  ) => Promise<void>;
  txPending: boolean;
  evtBalance: string;
  minProposerTokens?: string;
  onOpenJoin: () => void;
}

const CATEGORIES = ['Workshop', 'Hackathon', 'Cộng đồng', 'Giải đấu', 'Hội thảo'];

export const CreateProposalModal: React.FC<CreateProposalModalProps> = ({
  isOpen,
  onClose,
  onCreate,
  txPending,
  evtBalance,
  minProposerTokens = '100',
  onOpenJoin,
}) => {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [location, setLocation] = useState('');
  const [date, setDate] = useState('');
  const [category, setCategory] = useState('Workshop');
  const [goalEth, setGoalEth] = useState('1.0');
  const [fundingDays, setFundingDays] = useState('7');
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

  if (!isOpen) return null;

  const currentEvt = parseFloat(evtBalance || '0');
  const minRequiredEvt = parseFloat(minProposerTokens || '100');
  const hasMinTokens = currentEvt >= minRequiredEvt;

  const resetForm = () => {
    setTitle('');
    setDescription('');
    setLocation('');
    setDate('');
    setCategory('Workshop');
    setGoalEth('1.0');
    setFundingDays('7');
    setLocalError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    if (!hasMinTokens) {
      setLocalError(`Bạn cần sở hữu tối thiểu ${minRequiredEvt} EVT trước khi gửi đề xuất.`);
      return;
    }
    if (!title.trim()) {
      setLocalError('Vui lòng nhập tiêu đề sự kiện.');
      return;
    }
    if (!description.trim()) {
      setLocalError('Vui lòng nhập mô tả chi tiết sự kiện.');
      return;
    }
    const goalNum = parseFloat(goalEth);
    if (!Number.isFinite(goalNum) || goalNum <= 0) {
      setLocalError('Mục tiêu ngân sách phải lớn hơn 0 ETH.');
      return;
    }
    const daysNum = parseInt(fundingDays, 10);
    if (!Number.isFinite(daysNum) || daysNum < 1 || daysNum > 60) {
      setLocalError('Thời hạn gây quỹ cần nằm trong khoảng 1 đến 60 ngày.');
      return;
    }

    try {
      await onCreate(
        title.trim(),
        {
          description: description.trim(),
          location: location.trim(),
          date,
          category,
        },
        goalEth,
        daysNum
      );
      resetForm();
      onClose();
    } catch (err: any) {
      setLocalError(err.message || 'Không thể tạo đề xuất mới.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-proposal-title"
      onClick={() => !txPending && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-surface border border-border rounded-xl max-w-lg w-full p-6 shadow-xl relative max-h-[90vh] overflow-y-auto"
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

        <div className="flex items-center gap-3 mb-5">
          <div className="w-10 h-10 rounded-lg bg-cobalt-50 border border-cobalt-600/20 flex items-center justify-center text-cobalt-700">
            <PlusCircle className="w-5 h-5" />
          </div>
          <div>
            <h2 id="create-proposal-title" className="text-lg font-bold text-ink">
              Tạo đề xuất sự kiện mới
            </h2>
            <p className="text-xs text-ink-soft">
              Cộng đồng sẽ biểu quyết trước khi mở cổng gây quỹ
            </p>
          </div>
        </div>

        {!hasMinTokens && (
          <div className="mb-4 bg-ochre-50 border border-ochre-600/30 rounded-lg p-3.5 flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-ochre-700 shrink-0 mt-0.5" />
            <div className="text-xs text-ink-muted">
              <p className="font-semibold text-ochre-700 mb-1">
                Cần tối thiểu {minRequiredEvt} EVT (ví hiện có: {currentEvt.toFixed(0)} EVT)
              </p>
              <p className="mb-2">
                Quy chế yêu cầu người đề xuất nắm giữ tối thiểu {minRequiredEvt} EVT để hạn chế spam.
              </p>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenJoin();
                }}
                className="text-cobalt-700 hover:underline font-semibold"
              >
                Mở trang nhận token EVT
              </button>
            </div>
          </div>
        )}

        {localError && (
          <div className="mb-4 p-3 rounded-lg bg-crimson-50 border border-crimson-600/30 text-xs text-crimson-700 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{localError}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="proposalTitle" className="block text-xs font-semibold text-ink mb-1.5">
              Tiêu đề sự kiện *
            </label>
            <input
              id="proposalTitle"
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ví dụ: Hội thảo Solidity cho sinh viên năm 3"
              className="w-full bg-canvas border border-border rounded-lg px-3.5 py-2 text-sm text-ink placeholder-ink-soft focus:outline-none focus:border-cobalt-700 transition"
            />
          </div>

          <div>
            <label htmlFor="proposalDesc" className="block text-xs font-semibold text-ink mb-1.5">
              Mô tả chi tiết và dự toán ngân sách *
            </label>
            <textarea
              id="proposalDesc"
              rows={3}
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Mục tiêu sự kiện, đối tượng tham gia, phân bổ chi phí dự kiến..."
              className="w-full bg-canvas border border-border rounded-lg px-3.5 py-2 text-sm text-ink placeholder-ink-soft focus:outline-none focus:border-cobalt-700 transition"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="proposalCategory" className="flex items-center gap-1 text-xs font-semibold text-ink mb-1.5">
                <Tag className="w-3.5 h-3.5 text-ink-soft" />
                <span>Danh mục</span>
              </label>
              <select
                id="proposalCategory"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full bg-canvas border border-border rounded-lg px-3 py-2 text-sm text-ink focus:outline-none focus:border-cobalt-700 transition"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="proposalLocation" className="flex items-center gap-1 text-xs font-semibold text-ink mb-1.5">
                <MapPin className="w-3.5 h-3.5 text-ink-soft" />
                <span>Địa điểm</span>
              </label>
              <input
                id="proposalLocation"
                type="text"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="Hội trường A"
                className="w-full bg-canvas border border-border rounded-lg px-3 py-2 text-sm text-ink placeholder-ink-soft focus:outline-none focus:border-cobalt-700 transition"
              />
            </div>

            <div>
              <label htmlFor="proposalDate" className="flex items-center gap-1 text-xs font-semibold text-ink mb-1.5">
                <Calendar className="w-3.5 h-3.5 text-ink-soft" />
                <span>Ngày tổ chức</span>
              </label>
              <input
                id="proposalDate"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full bg-canvas border border-border rounded-lg px-3 py-2 text-sm text-ink focus:outline-none focus:border-cobalt-700 transition"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="proposalGoal" className="flex items-center gap-1 text-xs font-semibold text-ink mb-1.5">
                <DollarSign className="w-3.5 h-3.5 text-ink-soft" />
                <span>Mục tiêu ngân sách (ETH) *</span>
              </label>
              <input
                id="proposalGoal"
                type="number"
                step="any"
                min="0.001"
                required
                value={goalEth}
                onChange={(e) => setGoalEth(e.target.value)}
                className="w-full bg-canvas border border-border rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-cobalt-700 transition"
              />
            </div>

            <div>
              <label htmlFor="proposalDays" className="flex items-center gap-1 text-xs font-semibold text-ink mb-1.5">
                <Clock className="w-3.5 h-3.5 text-ink-soft" />
                <span>Thời hạn gây quỹ (ngày) *</span>
              </label>
              <input
                id="proposalDays"
                type="number"
                min="1"
                max="60"
                required
                value={fundingDays}
                onChange={(e) => setFundingDays(e.target.value)}
                className="w-full bg-canvas border border-border rounded-lg px-3 py-2 text-sm font-mono tabular-nums text-ink focus:outline-none focus:border-cobalt-700 transition"
              />
            </div>
          </div>

          <div className="bg-canvas border border-border rounded-lg p-3 text-xs text-ink-muted space-y-1">
            <div className="text-ink font-semibold">Cơ chế giải ngân ký quỹ</div>
            <div>• Đợt 1 (70%): Rút sau khi gây quỹ đạt mục tiêu để triển khai sự kiện.</div>
            <div>• Đợt 2 (30%): Giải ngân khi báo cáo nghiệm thu được cộng đồng duyệt.</div>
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
              disabled={txPending || !hasMinTokens}
              className="flex-1 py-2.5 rounded-lg bg-cobalt-700 hover:bg-cobalt-800 disabled:opacity-50 text-white font-semibold text-xs sm:text-sm transition"
            >
              {txPending ? 'Đang gửi lên chuỗi...' : 'Gửi đề xuất lên chuỗi'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
