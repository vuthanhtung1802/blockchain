import React, { useEffect } from 'react';
import { formatEther } from 'ethers';
import {
  X,
  Calendar,
  MapPin,
  User,
  ExternalLink,
  Check,
  Clock,
  FileText,
  History,
} from 'lucide-react';
import { ProposalData, ProposalStatus, DAOActivityEvent } from '../types';
import {
  STATUS_DISPLAY,
  shortenAddress,
  formatRemainingTime,
  formatTimestampVi,
  formatNumber,
} from '../utils/format';
import { isIpfsUri, toIpfsGatewayUrl } from '../utils/ipfs';
import { LifecycleStepper } from './LifecycleStepper';

interface ProposalDetailModalProps {
  isOpen: boolean;
  onClose: () => void;
  proposal: ProposalData | null;
  activities: DAOActivityEvent[];
  account: string | null;
  blockTimestamp: number;
  onVote: (id: number, support: boolean) => void;
  onFinalizeVoting: (id: number) => void;
  onOpenContribute: (proposal: ProposalData) => void;
  onFinalizeFunding: (id: number) => void;
  onWithdrawFirstTranche: (id: number) => void;
  onOpenReport: (proposal: ProposalData) => void;
  onVoteReport: (id: number, approve: boolean) => void;
  onFinalizeReport: (id: number) => void;
  onClaimRefund: (id: number) => void;
  txPending: boolean;
}

export const ProposalDetailModal: React.FC<ProposalDetailModalProps> = ({
  isOpen,
  onClose,
  proposal,
  activities,
  account,
  blockTimestamp,
  onVote,
  onFinalizeVoting,
  onOpenContribute,
  onFinalizeFunding,
  onWithdrawFirstTranche,
  onOpenReport,
  onVoteReport,
  onFinalizeReport,
  onClaimRefund,
  txPending,
}) => {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !txPending) onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, txPending, onClose]);

  if (!isOpen || !proposal) return null;

  const isOrganizer =
    Boolean(account) && proposal.organizer.toLowerCase() === account!.toLowerCase();
  const statusMeta = STATUS_DISPLAY[proposal.status];

  const goalNum = parseFloat(proposal.goalFormatted || '0');
  const raisedNum = parseFloat(proposal.raisedFormatted || '0');
  const progressPct = goalNum > 0 ? Math.min(100, Math.round((raisedNum / goalNum) * 100)) : 0;

  const votesFor = parseFloat(proposal.votesForFormatted || '0');
  const votesAgainst = parseFloat(proposal.votesAgainstFormatted || '0');
  const totalVotes = votesFor + votesAgainst;
  const votesForPct = totalVotes > 0 ? Math.round((votesFor / totalVotes) * 100) : 0;

  const reportFor = parseFloat(proposal.reportForFormatted || '0');
  const reportAgainst = parseFloat(proposal.reportAgainstFormatted || '0');
  const totalReportVotes = reportFor + reportAgainst;
  const reportForPct = totalReportVotes > 0 ? Math.round((reportFor / totalReportVotes) * 100) : 0;

  const proposalActivities = activities.filter((a) => a.proposalId === proposal.id);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
      onClick={() => !txPending && onClose()}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-ink/50 backdrop-blur-xs"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-surface border border-border rounded-xl max-w-2xl w-full p-5 sm:p-6 shadow-xl relative max-h-[90vh] overflow-y-auto"
      >
        <button
          type="button"
          onClick={onClose}
          disabled={txPending}
          aria-label="Đóng chi tiết đề xuất"
          className="absolute top-4 right-4 text-ink-soft hover:text-ink p-1 rounded-lg hover:bg-subtle transition"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Top Header */}
        <div className="flex flex-wrap items-center gap-2 mb-3 pr-8">
          <span className="font-mono text-xs font-semibold px-2.5 py-0.5 rounded bg-subtle text-ink-muted border border-border tabular-nums">
            Đề xuất #{proposal.id < 10 ? `0${proposal.id}` : proposal.id}
          </span>
          {proposal.metadata?.category && (
            <span className="text-xs px-2.5 py-0.5 rounded bg-canvas text-ink-muted border border-border">
              {proposal.metadata.category}
            </span>
          )}
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-0.5 rounded-full border ${statusMeta.badgeClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
            {statusMeta.label}
          </span>
        </div>

        <h2 id="detail-modal-title" className="text-xl sm:text-2xl font-bold text-ink mb-3 leading-snug">
          {proposal.title}
        </h2>

        {/* Metadata */}
        <div className="flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink-muted mb-5 pb-4 border-b border-border">
          <div className="flex items-center gap-1.5">
            <User className="w-4 h-4 text-ink-soft" />
            <span>Người tổ chức:</span>
            <span className="font-mono text-ink font-medium">{shortenAddress(proposal.organizer, 8, 6)}</span>
            {isOrganizer && (
              <span className="bg-cobalt-50 text-cobalt-700 border border-cobalt-600/20 px-1.5 py-0.5 rounded text-[10px] font-semibold">
                Bạn
              </span>
            )}
          </div>
          {proposal.metadata?.organizerName && (
            <span className="text-ink-soft">({proposal.metadata.organizerName})</span>
          )}
          {proposal.metadata?.location && (
            <div className="flex items-center gap-1.5">
              <MapPin className="w-4 h-4 text-ink-soft" />
              <span>{proposal.metadata.location}</span>
            </div>
          )}
          {proposal.metadata?.date && (
            <div className="flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-ink-soft" />
              <span>{proposal.metadata.date}</span>
            </div>
          )}
        </div>

        {/* Full 6-Step Lifecycle Stepper */}
        <div className="mb-6">
          <h3 className="text-xs font-semibold text-ink-muted mb-2">Vòng đời sự kiện</h3>
          <LifecycleStepper status={proposal.status} />
        </div>

        {/* Description */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-xs font-semibold text-ink-muted">Mục tiêu và kế hoạch</h3>
            {isIpfsUri(proposal.metadataCID) && (
              <a
                href={toIpfsGatewayUrl(proposal.metadataCID)}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-cobalt-700 hover:underline font-mono"
              >
                <span>Xem trên IPFS</span>
                <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
          <div className="bg-canvas border border-border rounded-lg p-4 text-sm text-ink leading-relaxed whitespace-pre-line">
            {proposal.metadata?.description || 'Không có mô tả chi tiết.'}
          </div>
        </div>

        {/* Escrow & Financial Breakdown */}
        <div className="mb-6">
          <h3 className="text-xs font-semibold text-ink-muted mb-2">
            Ngân sách và ký quỹ giải ngân (70/30)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-3">
            <div className="bg-canvas border border-border rounded-lg p-3">
              <span className="text-[11px] text-ink-soft block mb-0.5">Mục tiêu</span>
              <span className="font-mono text-sm font-bold text-ink tabular-nums">
                {proposal.goalFormatted} ETH
              </span>
            </div>
            <div className="bg-canvas border border-border rounded-lg p-3">
              <span className="text-[11px] text-ink-soft block mb-0.5">Đã huy động ({progressPct}%)</span>
              <span className="font-mono text-sm font-bold text-escrow-700 tabular-nums">
                {proposal.raisedFormatted} ETH
              </span>
            </div>
            <div className="bg-canvas border border-border rounded-lg p-3">
              <span className="text-[11px] text-ink-soft block mb-0.5">Đợt 1 (70%)</span>
              <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                {(raisedNum * 0.7).toFixed(3)} ETH
              </span>
              <span className="text-[10px] block mt-0.5 text-ink-soft">
                {proposal.firstTrancheWithdrawn ? 'Đã giải ngân' : 'Chưa rút'}
              </span>
            </div>
            <div className="bg-canvas border border-border rounded-lg p-3">
              <span className="text-[11px] text-ink-soft block mb-0.5">Đợt 2 (30%)</span>
              <span className="font-mono text-sm font-semibold text-ink tabular-nums">
                {(raisedNum * 0.3).toFixed(3)} ETH
              </span>
              <span className="text-[10px] block mt-0.5 text-ink-soft">
                {proposal.status === ProposalStatus.Completed
                  ? 'Đã thanh toán'
                  : proposal.status === ProposalStatus.Disputed
                  ? 'Hoàn nhà tài trợ'
                  : 'Đang giữ ký quỹ'}
              </span>
            </div>
          </div>

          <div className="w-full h-2 bg-border rounded-full overflow-hidden">
            <div
              className={`h-full transition-all ${
                progressPct >= 100 ? 'bg-escrow-600' : 'bg-cobalt-700'
              }`}
              style={{ width: `${progressPct}%` }}
            />
          </div>

          {proposal.userContribution !== undefined && proposal.userContribution > 0n && (
            <p className="text-xs text-cobalt-700 font-medium mt-2 font-mono tabular-nums">
              Khoản đóng góp của bạn: {formatNumber(formatEther(proposal.userContribution), 4)} ETH
            </p>
          )}
        </div>

        {/* Phase 1: Voting */}
        {proposal.status === ProposalStatus.Voting && (
          <div className="mb-6 bg-canvas border border-border rounded-lg p-4">
            <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
              <h3 className="text-sm font-bold text-ink">Biểu quyết thông qua đề xuất</h3>
              <span className="inline-flex items-center gap-1 text-xs text-ink-muted font-mono">
                <Clock className="w-3.5 h-3.5" />
                {formatRemainingTime(proposal.votingEnd, blockTimestamp)} ({formatTimestampVi(proposal.votingEnd)})
              </span>
            </div>

            <div className="space-y-2 mb-4">
              <div className="flex justify-between text-xs text-ink-muted font-mono tabular-nums">
                <span>
                  Tán thành: {formatNumber(votesFor, 0)} EVT ({totalVotes > 0 ? `${votesForPct}%` : '0%'})
                </span>
                <span>Bác bỏ: {formatNumber(votesAgainst, 0)} EVT</span>
              </div>
              <div className="w-full h-2 bg-border rounded-full overflow-hidden flex">
                {totalVotes > 0 && (
                  <>
                    <div className="bg-escrow-600 h-full" style={{ width: `${votesForPct}%` }} />
                    <div className="bg-crimson-600 h-full" style={{ width: `${100 - votesForPct}%` }} />
                  </>
                )}
              </div>
              <p className="text-[11px] text-ink-soft font-mono">
                Snapshot tại block #{proposal.snapshotBlock}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {proposal.hasVotedProposal ? (
                <div className="inline-flex items-center gap-1.5 text-xs font-medium text-escrow-800 bg-escrow-50 border border-escrow-600/30 px-3 py-1.5 rounded-lg">
                  <Check className="w-3.5 h-3.5" />
                  <span>Bạn đã biểu quyết đề xuất này</span>
                </div>
              ) : (
                blockTimestamp <= proposal.votingEnd && (
                  <>
                    <button
                      type="button"
                      disabled={txPending}
                      onClick={() => onVote(proposal.id, true)}
                      className="flex-1 min-w-[140px] py-2 px-3 bg-escrow-700 hover:bg-escrow-800 text-white font-semibold rounded-lg text-xs transition disabled:opacity-50"
                    >
                      Bỏ phiếu Tán thành
                    </button>
                    <button
                      type="button"
                      disabled={txPending}
                      onClick={() => onVote(proposal.id, false)}
                      className="flex-1 min-w-[140px] py-2 px-3 bg-crimson-700 hover:bg-crimson-600 text-white font-semibold rounded-lg text-xs transition disabled:opacity-50"
                    >
                      Bỏ phiếu Bác bỏ
                    </button>
                  </>
                )
              )}

              {blockTimestamp > proposal.votingEnd && (
                <button
                  type="button"
                  disabled={txPending}
                  onClick={() => onFinalizeVoting(proposal.id)}
                  className="px-4 py-2 bg-ink hover:bg-cobalt-800 text-white font-semibold rounded-lg text-xs transition disabled:opacity-50"
                >
                  Chốt kết quả biểu quyết
                </button>
              )}
            </div>
          </div>
        )}

        {/* Phase 2: Fundraising */}
        {proposal.status === ProposalStatus.Fundraising && (
          <div className="mb-6 bg-canvas border border-border rounded-lg p-4">
            <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
              <h3 className="text-sm font-bold text-ink">Giai đoạn gây quỹ cộng đồng</h3>
              <span className="inline-flex items-center gap-1 text-xs text-ink-muted font-mono">
                <Clock className="w-3.5 h-3.5" />
                {formatRemainingTime(proposal.fundingEnd, blockTimestamp)} ({formatTimestampVi(proposal.fundingEnd)})
              </span>
            </div>

            <div className="flex flex-wrap gap-3">
              {blockTimestamp <= proposal.fundingEnd && (
                <button
                  type="button"
                  disabled={txPending}
                  onClick={() => onOpenContribute(proposal)}
                  className="flex-1 min-w-[160px] py-2.5 px-4 bg-cobalt-700 hover:bg-cobalt-800 text-white font-semibold rounded-lg text-xs sm:text-sm transition disabled:opacity-50"
                >
                  Đóng góp ETH vào quỹ
                </button>
              )}
              {(blockTimestamp > proposal.fundingEnd || proposal.raised >= proposal.goal) && (
                <button
                  type="button"
                  disabled={txPending}
                  onClick={() => onFinalizeFunding(proposal.id)}
                  className="px-4 py-2.5 bg-ink hover:bg-cobalt-800 text-white font-semibold rounded-lg text-xs sm:text-sm transition disabled:opacity-50"
                >
                  Chốt kết quả gây quỹ
                </button>
              )}
            </div>
          </div>
        )}

        {/* Phase 3: Funded (waiting for 70% withdrawal) */}
        {proposal.status === ProposalStatus.Funded && (
          <div className="mb-6 bg-escrow-50 border border-escrow-600/30 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-escrow-800">Đã đạt mục tiêu ngân sách</h3>
              <p className="text-xs text-ink-muted mt-0.5">
                {isOrganizer
                  ? 'Bạn có thể rút 70% ngân sách đợt 1 để triển khai sự kiện.'
                  : 'Đang chờ người tổ chức rút 70% đợt 1 để thực hiện sự kiện.'}
              </p>
            </div>
            {isOrganizer && (
              <button
                type="button"
                disabled={txPending}
                onClick={() => onWithdrawFirstTranche(proposal.id)}
                className="px-4 py-2 bg-escrow-700 hover:bg-escrow-800 text-white font-semibold rounded-lg text-xs transition disabled:opacity-50"
              >
                Rút 70% đợt 1
              </button>
            )}
          </div>
        )}

        {/* Phase 4 & 5: Reporting / Completed / Disputed */}
        {(proposal.status === ProposalStatus.Reporting ||
          proposal.status === ProposalStatus.Completed ||
          proposal.status === ProposalStatus.Disputed) && (
          <div className="mb-6 bg-canvas border border-border rounded-lg p-4">
            <div className="flex flex-wrap justify-between items-center gap-2 mb-3">
              <h3 className="text-sm font-bold text-ink flex items-center gap-1.5">
                <FileText className="w-4 h-4 text-cobalt-700" />
                <span>Báo cáo nghiệm thu và giải ngân đợt 2 (30%)</span>
              </h3>
              {proposal.reportCID && (
                <span className="text-xs font-mono font-semibold text-ink tabular-nums">
                  Thực chi: {proposal.spentFormatted} ETH
                </span>
              )}
            </div>

            {proposal.reportCID ? (
              <div className="space-y-3">
                <div className="bg-surface p-3.5 rounded-lg border border-border text-xs space-y-2">
                  {proposal.reportMetadata?.summary && (
                    <p className="text-ink leading-relaxed">{proposal.reportMetadata.summary}</p>
                  )}
                  {proposal.reportMetadata?.attendees && (
                    <p className="text-ink-muted">
                      Số người tham dự ghi nhận:{' '}
                      <strong className="font-mono text-ink">{proposal.reportMetadata.attendees}</strong>
                    </p>
                  )}
                  {proposal.reportMetadata?.evidence && (
                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-border">
                      <span className="font-mono text-ink-soft truncate">
                        {proposal.reportMetadata.evidence}
                      </span>
                      {isIpfsUri(proposal.reportMetadata.evidence) && (
                        <a
                          href={toIpfsGatewayUrl(proposal.reportMetadata.evidence)}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-cobalt-700 hover:underline font-mono shrink-0"
                        >
                          <span>Mở IPFS</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  )}
                </div>

                {proposal.status === ProposalStatus.Reporting && (
                  <div>
                    <div className="flex justify-between text-xs text-ink-muted mb-1 font-mono tabular-nums">
                      <span>
                        Duyệt: {formatNumber(reportFor, 0)} EVT ({totalReportVotes > 0 ? `${reportForPct}%` : '0%'})
                      </span>
                      <span>Bác bỏ: {formatNumber(reportAgainst, 0)} EVT</span>
                    </div>
                    <div className="w-full h-2 bg-border rounded-full overflow-hidden flex mb-3">
                      {totalReportVotes > 0 && (
                        <>
                          <div className="bg-escrow-600 h-full" style={{ width: `${reportForPct}%` }} />
                          <div className="bg-crimson-600 h-full" style={{ width: `${100 - reportForPct}%` }} />
                        </>
                      )}
                    </div>

                    <p className="text-[11px] text-ink-soft font-mono mb-3">
                      {formatRemainingTime(proposal.reportEnd, blockTimestamp)} ({formatTimestampVi(proposal.reportEnd)})
                    </p>

                    <div className="flex flex-wrap gap-2">
                      {proposal.hasVotedReport ? (
                        <div className="inline-flex items-center gap-1.5 text-xs font-medium text-escrow-800 bg-escrow-50 px-3 py-1.5 rounded-lg border border-escrow-600/30">
                          <Check className="w-3.5 h-3.5" />
                          <span>Bạn đã biểu quyết báo cáo này</span>
                        </div>
                      ) : (
                        blockTimestamp <= proposal.reportEnd && (
                          <>
                            <button
                              type="button"
                              disabled={txPending}
                              onClick={() => onVoteReport(proposal.id, true)}
                              className="flex-1 min-w-[130px] py-2 px-3 bg-escrow-700 hover:bg-escrow-800 text-white font-semibold rounded-lg text-xs transition disabled:opacity-50"
                            >
                              Duyệt báo cáo
                            </button>
                            <button
                              type="button"
                              disabled={txPending}
                              onClick={() => onVoteReport(proposal.id, false)}
                              className="flex-1 min-w-[130px] py-2 px-3 bg-crimson-700 hover:bg-crimson-600 text-white font-semibold rounded-lg text-xs transition disabled:opacity-50"
                            >
                              Bác bỏ báo cáo
                            </button>
                          </>
                        )
                      )}

                      {blockTimestamp > proposal.reportEnd && (
                        <button
                          type="button"
                          disabled={txPending}
                          onClick={() => onFinalizeReport(proposal.id)}
                          className="px-4 py-2 bg-ink hover:bg-cobalt-800 text-white font-semibold rounded-lg text-xs transition disabled:opacity-50"
                        >
                          Chốt duyệt báo cáo
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="text-xs text-ink-muted py-1">
                {isOrganizer ? (
                  <button
                    type="button"
                    disabled={txPending}
                    onClick={() => onOpenReport(proposal)}
                    className="px-4 py-2 bg-cobalt-700 hover:bg-cobalt-800 text-white font-semibold rounded-lg text-xs transition"
                  >
                    Nộp báo cáo nghiệm thu ngay
                  </button>
                ) : (
                  <span>Đang chờ người tổ chức nộp báo cáo kết quả và số tiền thực chi.</span>
                )}
              </div>
            )}
          </div>
        )}

        {/* Refund panel */}
        {(proposal.status === ProposalStatus.Failed || proposal.status === ProposalStatus.Disputed) &&
          Boolean(proposal.userContribution && proposal.userContribution > 0n) && (
            <div className="mb-6 bg-ochre-50 border border-ochre-600/30 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <span className="text-xs font-bold text-ochre-700 block">
                  {proposal.status === ProposalStatus.Disputed &&
                  proposal.refundedDisputed &&
                  proposal.refundedDisputed > 0n
                    ? 'Bạn đã nhận khoản hoàn tiền 30%'
                    : 'Có khoản ETH có thể rút hoàn lại'}
                </span>
                <span className="text-xs text-ink-muted">
                  {proposal.status === ProposalStatus.Failed
                    ? 'Gây quỹ không đạt mục tiêu: hoàn lại 100% số tiền đã đóng góp.'
                    : 'Báo cáo bị bác: hoàn lại 30% ngân sách còn lại trong hợp đồng.'}
                </span>
              </div>
              {!(
                proposal.status === ProposalStatus.Disputed &&
                proposal.refundedDisputed &&
                proposal.refundedDisputed > 0n
              ) && (
                <button
                  type="button"
                  disabled={txPending}
                  onClick={() => onClaimRefund(proposal.id)}
                  className="px-4 py-2 bg-ochre-700 hover:bg-ochre-600 text-white font-semibold rounded-lg text-xs transition disabled:opacity-50"
                >
                  Nhận hoàn tiền
                </button>
              )}
            </div>
          )}

        {/* Proposal Activity History */}
        <div className="mb-5">
          <h3 className="text-xs font-semibold text-ink-muted flex items-center gap-1.5 mb-2">
            <History className="w-3.5 h-3.5" />
            <span>Nhật ký giao dịch của sự kiện ({proposalActivities.length})</span>
          </h3>
          {proposalActivities.length === 0 ? (
            <p className="text-xs text-ink-soft">Chưa ghi nhận giao dịch nào.</p>
          ) : (
            <ul className="border border-border rounded-lg divide-y divide-border bg-canvas/50 max-h-48 overflow-y-auto">
              {proposalActivities.map((act) => (
                <li key={act.id} className="px-3 py-2 text-xs flex items-center justify-between gap-3">
                  <span className="text-ink">{act.summary}</span>
                  <span className="font-mono text-[11px] text-ink-soft shrink-0">
                    Block #{act.blockNumber}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Footer */}
        <div className="pt-4 border-t border-border flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-lg bg-surface border border-borderStrong hover:bg-subtle text-ink font-medium text-xs sm:text-sm transition"
          >
            Đóng
          </button>
        </div>
      </div>
    </div>
  );
};
