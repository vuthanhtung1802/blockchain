import React from 'react';
import { PlusCircle, ScrollText } from 'lucide-react';
import { ProposalData, ProposalStatus, DAOConfig } from '../types';

interface HeroStatsProps {
  proposals: ProposalData[];
  daoConfig: DAOConfig | null;
  onOpenCreate: () => void;
  onShowLedger: () => void;
}

export const HeroStats: React.FC<HeroStatsProps> = ({
  proposals,
  daoConfig,
  onOpenCreate,
  onShowLedger,
}) => {
  const totalEvents = proposals.length;
  const activeVoting = proposals.filter((p) => p.status === ProposalStatus.Voting).length;
  const activeFunding = proposals.filter((p) => p.status === ProposalStatus.Fundraising).length;
  const completedEvents = proposals.filter((p) => p.status === ProposalStatus.Completed).length;

  const totalEthRaised = proposals.reduce((acc, p) => {
    return acc + parseFloat(p.raisedFormatted || '0');
  }, 0);

  const quorumPct = daoConfig?.quorumNumerator ?? 10;
  const tranche1Pct = daoConfig?.firstTranchePercentage ?? 70;

  return (
    <section id="top" className="bg-surface border-b border-border">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          {/* Left Editorial Column */}
          <div className="lg:col-span-7 space-y-4">
            <h1 className="text-2xl sm:text-4xl font-extrabold text-ink tracking-tight leading-[1.18]">
              Điều phối và giám sát ngân sách sự kiện cộng đồng
            </h1>
            <p className="text-sm sm:text-base text-ink-muted max-w-[62ch] leading-relaxed">
              Thành viên sử dụng token EVT để biểu quyết từng đề xuất. Ngân sách tài trợ được giữ trong hợp đồng ký quỹ và giải ngân theo tiến độ: {tranche1Pct}% khi bắt đầu tổ chức, {100 - tranche1Pct}% còn lại sau khi báo cáo nghiệm thu được thông qua.
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onOpenCreate}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-cobalt-700 hover:bg-cobalt-800 text-white font-semibold text-sm shadow-sm transition"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Đề xuất sự kiện mới</span>
              </button>
              <button
                type="button"
                onClick={onShowLedger}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-surface border border-borderStrong hover:border-ink text-ink font-medium text-sm transition"
              >
                <ScrollText className="w-4 h-4 text-ink-muted" />
                <span>Xem sổ cái giao dịch</span>
              </button>
            </div>
          </div>

          {/* Right Architectural Ledger Summary Table */}
          <div className="lg:col-span-5">
            <div className="border border-border rounded-xl bg-canvas/70 overflow-hidden">
              <div className="px-4 py-2.5 border-b border-border bg-subtle/60 flex items-center justify-between">
                <span className="text-xs font-semibold text-ink">Tổng quan kho bạc DAO</span>
                <span className="text-[11px] font-mono text-ink-muted">
                  Quorum {quorumPct}% EVT
                </span>
              </div>
              <div className="grid grid-cols-2 divide-x divide-y divide-border">
                <div className="p-4 bg-surface">
                  <span className="text-xs text-ink-soft block">Tổng sự kiện</span>
                  <span className="mt-1 block text-2xl font-bold font-mono text-ink tabular-nums">
                    {totalEvents}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-escrow-700 font-medium">
                    {completedEvents} đã nghiệm thu
                  </span>
                </div>

                <div className="p-4 bg-surface">
                  <span className="text-xs text-ink-soft block">Đang biểu quyết</span>
                  <span className="mt-1 block text-2xl font-bold font-mono text-ochre-700 tabular-nums">
                    {activeVoting}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-ink-muted">
                    Theo snapshot EVT
                  </span>
                </div>

                <div className="p-4 bg-surface">
                  <span className="text-xs text-ink-soft block">Đang gây quỹ</span>
                  <span className="mt-1 block text-2xl font-bold font-mono text-cobalt-700 tabular-nums">
                    {activeFunding}
                  </span>
                  <span className="mt-0.5 block text-[11px] text-ink-muted">
                    Hoàn 100% nếu thiếu
                  </span>
                </div>

                <div className="p-4 bg-surface">
                  <span className="text-xs text-ink-soft block">Đã huy động</span>
                  <span className="mt-1 block text-2xl font-bold font-mono text-ink tabular-nums">
                    {totalEthRaised.toFixed(2)} <span className="text-sm font-medium text-ink-muted">ETH</span>
                  </span>
                  <span className="mt-0.5 block text-[11px] text-ink-muted">
                    Ký quỹ trong hợp đồng
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
