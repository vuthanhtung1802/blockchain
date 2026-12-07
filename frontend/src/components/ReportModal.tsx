import React, { useState, useEffect } from 'react';
import { X, FileText, AlertCircle } from 'lucide-react';
import { ProposalData } from '../types';

interface ReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  proposal: ProposalData | null;
  onSubmitReport: (
    id: number,
    reportCID: string,
    spentEth: string,
    notes: string,
    attendees?: string
  ) => Promise<void>;
  txPending: boolean;
}

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  proposal,
  onSubmitReport,
  txPending,
}) => {
  const [reportCID, setReportCID] = useState('');
  const [spentEth, setSpentEth] = useState('');
  const [attendees, setAttendees] = useState('');
  const [notes, setNotes] = useState('');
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

  const resetForm = () => {
    setReportCID('');
    setSpentEth('');
    setAttendees('');
    setNotes('');
    setLocalError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLocalError(null);

    const spentNum = parseFloat(spentEth || '0');
    if (!Number.isFinite(spentNum) || spentNum <= 0) {
      setLocalError('Số tiền thực chi phải lớn hơn 0 ETH.');
      return;
    }
    if (!reportCID.trim() && !notes.trim()) {
      setLocalError('Vui lòng nhập mã IPFS (CID) hoặc tóm tắt kết quả thực tế.');
      return;
    }

    try {
      await onSubmitReport(proposal.id, reportCID, spentEth, notes, attendees);
      resetForm();
      onClose();
    } catch (err: any) {
      setLocalError(err.message || 'Không thể nộp báo cáo.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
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

        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-lg bg-cobalt-50 border border-cobalt-600/20 flex items-center justify-center text-cobalt-700">
            <FileText className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h2 id="report-modal-title" className="text-lg font-bold text-ink">
              Nộp báo cáo nghiệm thu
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
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="spentEth" className="block text-xs font-semibold text-ink mb-1.5">
                Số tiền thực chi (ETH) *
              </label>
              <input
                id="spentEth"
                type="number"
                step="any"
                min="0.001"
                required
                value={spentEth}
                onChange={(e) => setSpentEth(e.target.value)}
                placeholder="0.95"
                className="w-full bg-canvas border border-border rounded-lg px-3.5 py-2 text-sm font-mono tabular-nums text-ink placeholder-ink-soft focus:outline-none focus:border-cobalt-700 transition"
              />
            </div>

            <div>
              <label htmlFor="attendees" className="block text-xs font-semibold text-ink mb-1.5">
                Số người tham dự
              </label>
              <input
                id="attendees"
                type="number"
                min="1"
                value={attendees}
                onChange={(e) => setAttendees(e.target.value)}
                placeholder="120"
                className="w-full bg-canvas border border-border rounded-lg px-3.5 py-2 text-sm font-mono tabular-nums text-ink placeholder-ink-soft focus:outline-none focus:border-cobalt-700 transition"
              />
            </div>
          </div>

          <p className="text-[11px] text-ink-soft font-mono tabular-nums">
            Tổng quỹ đã huy động: {proposal.raisedFormatted} ETH · Đã giải ngân đợt 1:{' '}
            {(parseFloat(proposal.raisedFormatted) * 0.7).toFixed(3)} ETH
          </p>

          <div>
            <label htmlFor="reportCID" className="block text-xs font-semibold text-ink mb-1.5">
              Mã CID IPFS tài liệu (tùy chọn)
            </label>
            <input
              id="reportCID"
              type="text"
              value={reportCID}
              onChange={(e) => setReportCID(e.target.value)}
              placeholder="ipfs://Qm... (hoặc để trống để đóng gói phần tóm tắt bên dưới)"
              className="w-full bg-canvas border border-border rounded-lg px-3.5 py-2 text-sm font-mono text-ink placeholder-ink-soft focus:outline-none focus:border-cobalt-700 transition"
            />
          </div>

          <div>
            <label htmlFor="reportNotes" className="block text-xs font-semibold text-ink mb-1.5">
              Tóm tắt kết quả và minh chứng *
            </label>
            <textarea
              id="reportNotes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Kết quả tổ chức thực tế, liên kết hình ảnh, hóa đơn đối soát..."
              className="w-full bg-canvas border border-border rounded-lg px-3.5 py-2 text-sm text-ink placeholder-ink-soft focus:outline-none focus:border-cobalt-700 transition"
            />
          </div>

          <div className="bg-canvas border border-border rounded-lg p-3 text-xs text-ink-muted leading-relaxed">
            Sau khi nộp báo cáo, cộng đồng DAO sẽ biểu quyết duyệt. Nếu thông qua, 30% ngân sách còn lại sẽ tự động chuyển về ví người tổ chức.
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
              disabled={txPending || !spentEth}
              className="flex-1 py-2.5 rounded-lg bg-cobalt-700 hover:bg-cobalt-800 disabled:opacity-50 text-white font-semibold text-xs sm:text-sm transition"
            >
              {txPending ? 'Đang ghi nhận...' : 'Nộp báo cáo nghiệm thu'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
