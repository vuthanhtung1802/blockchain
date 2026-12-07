import React, { useState } from 'react';
import { DAOActivityEvent, ProposalData } from '../types';
import { shortenAddress } from '../utils/format';
import { ArrowUpRight, Filter } from 'lucide-react';

interface ActivityLedgerProps {
  activities: DAOActivityEvent[];
  proposals: ProposalData[];
  onSelectProposal: (proposal: ProposalData) => void;
}

const EVENT_LABELS: Record<DAOActivityEvent['eventName'], { label: string; style: string }> = {
  ProposalCreated: { label: 'Khởi tạo', style: 'bg-cobalt-50 text-cobalt-700 border-cobalt-600/30' },
  Voted: { label: 'Bỏ phiếu', style: 'bg-ochre-50 text-ochre-700 border-ochre-600/30' },
  VotingFinalized: { label: 'Chốt phiếu', style: 'bg-subtle text-ink border-borderStrong' },
  Contributed: { label: 'Đóng góp', style: 'bg-escrow-50 text-escrow-700 border-escrow-600/30' },
  FundingFinalized: { label: 'Chốt quỹ', style: 'bg-cobalt-50 text-cobalt-800 border-cobalt-700/30' },
  TrancheWithdrawn: { label: 'Giải ngân', style: 'bg-escrow-100 text-escrow-800 border-escrow-700/30' },
  ReportSubmitted: { label: 'Báo cáo', style: 'bg-cobalt-50 text-cobalt-700 border-cobalt-600/30' },
  ReportFinalized: { label: 'Nghiệm thu', style: 'bg-escrow-100 text-escrow-800 border-escrow-700/30' },
  Refunded: { label: 'Hoàn tiền', style: 'bg-crimson-50 text-crimson-700 border-crimson-600/30' },
};

export const ActivityLedger: React.FC<ActivityLedgerProps> = ({
  activities,
  proposals,
  onSelectProposal,
}) => {
  const [eventFilter, setEventFilter] = useState<string>('ALL');

  const visibleActivities =
    eventFilter === 'ALL'
      ? activities
      : activities.filter((a) => a.eventName === eventFilter);

  const findProposal = (id: number) => proposals.find((p) => p.id === id);

  return (
    <div className="bg-surface border border-border rounded-xl overflow-hidden">
      <div className="px-4 sm:px-5 py-3.5 border-b border-border flex flex-wrap items-center justify-between gap-3 bg-canvas/50">
        <div>
          <h2 className="text-sm font-bold text-ink">Sổ cái sự kiện on-chain</h2>
          <p className="text-xs text-ink-soft">
            Mọi thay đổi trạng thái, phiếu biểu quyết và luân chuyển ETH được ghi nhận trực tiếp từ EventDAO.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Filter className="w-3.5 h-3.5 text-ink-soft" />
          <select
            aria-label="Lọc loại sự kiện on-chain"
            value={eventFilter}
            onChange={(e) => setEventFilter(e.target.value)}
            className="bg-surface border border-border rounded-lg px-2.5 py-1.5 text-xs text-ink focus:outline-none focus:border-cobalt-700"
          >
            <option value="ALL">Tất cả sự kiện ({activities.length})</option>
            <option value="ProposalCreated">Đề xuất mới</option>
            <option value="Voted">Phiếu biểu quyết</option>
            <option value="Contributed">Đóng góp ETH</option>
            <option value="TrancheWithdrawn">Giải ngân</option>
            <option value="ReportSubmitted">Nộp báo cáo</option>
            <option value="ReportFinalized">Nghiệm thu</option>
            <option value="Refunded">Hoàn tiền</option>
          </select>
        </div>
      </div>

      {visibleActivities.length === 0 ? (
        <div className="p-10 text-center text-xs text-ink-soft">
          Chưa có nhật ký sự kiện nào khớp với bộ lọc hiện tại.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-border bg-subtle/40 text-[11px] font-semibold text-ink-muted">
                <th className="py-2.5 px-4">Block</th>
                <th className="py-2.5 px-4">Loại</th>
                <th className="py-2.5 px-4">Đề xuất</th>
                <th className="py-2.5 px-4">Nội dung</th>
                <th className="py-2.5 px-4">Tài khoản</th>
                <th className="py-2.5 px-4 text-right">Giao dịch</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border text-xs">
              {visibleActivities.map((item) => {
                const badge = EVENT_LABELS[item.eventName];
                const prop = findProposal(item.proposalId);
                return (
                  <tr key={item.id} className="hover:bg-canvas/60 transition">
                    <td className="py-3 px-4 font-mono text-ink-soft tabular-nums whitespace-nowrap">
                      #{item.blockNumber}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block text-[11px] font-medium px-2 py-0.5 rounded border ${badge.style}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      {prop ? (
                        <button
                          type="button"
                          onClick={() => onSelectProposal(prop)}
                          className="inline-flex items-center gap-1 font-medium text-cobalt-700 hover:underline"
                        >
                          <span className="font-mono">#{item.proposalId}</span>
                          <span className="max-w-[160px] truncate">{prop.title}</span>
                          <ArrowUpRight className="w-3 h-3" />
                        </button>
                      ) : (
                        <span className="font-mono text-ink-muted">#{item.proposalId}</span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-ink min-w-[240px]">{item.summary}</td>
                    <td className="py-3 px-4 font-mono text-ink-muted whitespace-nowrap">
                      {item.actor ? shortenAddress(item.actor) : 'Hệ thống'}
                    </td>
                    <td className="py-3 px-4 font-mono text-ink-soft text-right whitespace-nowrap">
                      {shortenAddress(item.txHash, 8, 6)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
