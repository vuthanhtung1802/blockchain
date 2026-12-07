import React from 'react';
import { ProposalData, ProposalStatus } from '../types';
import {
  Calendar,
  MapPin,
  User,
  Check,
  X,
  Clock,
  ArrowUpRight,
} from 'lucide-react';
import {
  STATUS_DISPLAY,
  shortenAddress,
  formatRemainingTime,
  formatNumber,
} from '../utils/format';
import { LifecycleStepper } from './LifecycleStepper';

interface ProposalCardProps {
  proposal: ProposalData;
  account: string | null;
  blockTimestamp: number;
  onSelect: (proposal: ProposalData) => void;
  onOpenContribute: (proposal: ProposalData) => void;
  onOpenReport: (proposal: ProposalData) => void;
  onVote: (id: number, support: boolean) => void;
  onFinalizeVoting: (id: number) => void;
  onFinalizeFunding: (id: number) => void;
  onWithdrawFirstTranche: (id: number) => void;
  onFinalizeReport: (id: number) => void;
  onClaimRefund: (id: number) => void;
  txPending: boolean;
}

export const ProposalCard: React.FC<ProposalCardProps> = ({
  proposal,
  account,
  blockTimestamp,
  onSelect,
  onOpenContribute,
  onOpenReport,
  onVote,
  onFinalizeVoting,
  onFinalizeFunding,
  onWithdrawFirstTranche,
  onFinalizeReport,
  onClaimRefund,
  txPending,
}) => {
  const isOrganizer =
    Boolean(account) && proposal.organizer.toLowerCase() === account!.toLowerCase();
  const goalNum = parseFloat(proposal.goalFormatted || '0');
  const raisedNum = parseFloat(proposal.raisedFormatted || '0');
  const progressPct = goalNum > 0 ? Math.min(100, Math.round((raisedNum / goalNum) * 100)) : 0;

  const votesForNum = parseFloat(proposal.votesForFormatted || '0');
  const votesAgainstNum = parseFloat(proposal.votesAgainstFormatted || '0');
  const totalVotes = votesForNum + votesAgainstNum;
  const votesForPct = totalVotes > 0 ? Math.round((votesForNum / totalVotes) * 100) : 0;

  const statusMeta = STATUS_DISPLAY[proposal.status];

  const activeDeadline =
    proposal.status === ProposalStatus.Voting
      ? proposal.votingEnd
      : proposal.status === ProposalStatus.Fundraising
      ? proposal.fundingEnd
      : proposal.status === ProposalStatus.Reporting && proposal.reportEnd > 0
      ? proposal.reportEnd
      : 0;

  return (
    <article className="bg-surface border border-border hover:border-borderStrong rounded-xl p-5 flex flex-col justify-between transition">
      <div>
        {/* Top Row: ID + Category + Status */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <div className="flex items-center gap-1.5">
            <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded bg-subtle text-ink-muted border border-border tabular-nums">
              #{proposal.id < 10 ? `0${proposal.id}` : proposal.id}
            </span>
            {proposal.metadata?.category && (
              <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-canvas text-ink-soft border border-border">
                {proposal.metadata.category}
              </span>
            )}
          </div>
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-medium px-2.5 py-0.5 rounded-full border ${statusMeta.badgeClass}`}
          >
            <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dotClass}`} />
            {statusMeta.label}
          </span>
        </div>

        {/* Mini Lifecycle Strip */}
        <div className="mb-3">
          <LifecycleStepper status={proposal.status} compact />
        </div>

        {/* Title */}
        <h3 className="text-base font-bold text-ink leading-snug mb-2">
          <button
            type="button"
            onClick={() => onSelect(proposal)}
            className="text-left hover:text-cobalt-700 transition line-clamp-2"
          >
            {proposal.title}
          </button>
        </h3>

        {/* Metadata */}
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-soft mb-3">
          <span className="inline-flex items-center gap-1">
            <User className="w-3.5 h-3.5" />
            <span className="font-mono text-ink-muted">{shortenAddress(proposal.organizer)}</span>
            {isOrganizer && (
              <span className="text-[10px] font-semibold bg-cobalt-50 text-cobalt-700 px-1.5 py-0.5 rounded border border-cobalt-600/20">
                Bạn
              </span>
            )}
          </span>
          {proposal.metadata?.location && (
            <span className="inline-flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              <span className="truncate max-w-[150px]">{proposal.metadata.location}</span>
            </span>
          )}
          {proposal.metadata?.date && (
            <span className="inline-flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5" />
              <span>{proposal.metadata.date}</span>
            </span>
          )}
        </div>

        {/* Description snippet */}
        {proposal.metadata?.description && (
          <p className="text-xs text-ink-muted line-clamp-2 mb-4 leading-relaxed">
            {proposal.metadata.description}
          </p>
        )}

        {/* Contextual Metric Box */}
        {proposal.status === ProposalStatus.Voting ? (
          <div className="bg-canvas rounded-lg p-3 border border-border mb-4">
            <div className="flex justify-between items-center text-xs mb-1.5">
              <span className="text-ink-muted">Đồng thuận biểu quyết</span>
              <span className="font-mono font-semibold text-ink tabular-nums">
                {totalVotes > 0 ? `${votesForPct}% (${formatNumber(votesForNum, 0)} EVT)` : 'Chưa có phiếu'}
              </span>
            </div>
            <div className="w-full h-2 bg-border rounded-full overflow-hidden flex">
              {totalVotes > 0 && (
                <>
                  <div className="bg-escrow-600 h-full" style={{ width: `${votesForPct}%` }} />
                  <div className="bg-crimson-600 h-full" style={{ width: `${100 - votesForPct}%` }} />
                </>
              )}
            </div>
            <div className="flex justify-between text-[11px] text-ink-soft mt-1.5 font-mono tabular-nums">
              <span>Tán thành: {formatNumber(votesForNum, 0)}</span>
              <span>Bác bỏ: {formatNumber(votesAgainstNum, 0)}</span>
            </div>
          </div>
        ) : (
          <div className="bg-canvas rounded-lg p-3 border border-border mb-4">
            <div className="flex justify-between items-center text-xs mb-1.5">
              <span className="text-ink-muted">Ngân sách huy động</span>
              <span className="font-mono font-semibold text-ink tabular-nums">
                {raisedNum.toFixed(2)} / {goalNum.toFixed(2)} ETH ({progressPct}%)
              </span>
            </div>
            <div className="w-full h-2 bg-border rounded-full overflow-hidden">
              <div
                className={`h-full transition-all ${
                  progressPct >= 100 ? 'bg-escrow-600' : 'bg-cobalt-700'
                }`}
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <div className="flex justify-between text-[11px] text-ink-soft mt-1.5 font-mono tabular-nums">
              <span>Đợt 1 (70%): {(goalNum * 0.7).toFixed(2)} ETH</span>
              <span>Đợt 2 (30%): {(goalNum * 0.3).toFixed(2)} ETH</span>
            </div>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="pt-3 border-t border-border space-y-2.5">
        {activeDeadline > 0 && (
          <div className="flex items-center gap-1.5 text-[11px] text-ink-soft font-mono tabular-nums">
            <Clock className="w-3.5 h-3.5 text-ink-soft" />
            <span>{formatRemainingTime(activeDeadline, blockTimestamp)}</span>
          </div>
        )}

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => onSelect(proposal)}
            className="text-xs font-medium text-ink-muted hover:text-cobalt-700 inline-flex items-center gap-1 transition"
          >
            <span>Xem chi tiết</span>
            <ArrowUpRight className="w-3.5 h-3.5" />
          </button>

          <div className="flex items-center gap-1.5 flex-wrap">
            {proposal.status === ProposalStatus.Voting && (
              <>
                {proposal.hasVotedProposal ? (
                  <span className="text-[11px] font-medium text-escrow-800 bg-escrow-50 border border-escrow-600/30 px-2.5 py-1 rounded-md">
                    Đã bỏ phiếu
                  </span>
                ) : (
                  blockTimestamp <= proposal.votingEnd && (
                    <>
                      <button
                        type="button"
                        disabled={txPending}
                        onClick={() => onVote(proposal.id, true)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-escrow-50 hover:bg-escrow-100 text-escrow-800 border border-escrow-600/30 rounded-md text-xs font-medium transition disabled:opacity-50"
                      >
                        <Check className="w-3 h-3" />
                        <span>Đồng ý</span>
                      </button>
                      <button
                        type="button"
                        disabled={txPending}
                        onClick={() => onVote(proposal.id, false)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 bg-crimson-50 hover:bg-crimson-100 text-crimson-700 border border-crimson-600/30 rounded-md text-xs font-medium transition disabled:opacity-50"
                      >
                        <X className="w-3 h-3" />
                        <span>Bác bỏ</span>
                      </button>
                    </>
                  )
                )}
                {blockTimestamp > proposal.votingEnd && (
                  <button
                    type="button"
                    disabled={txPending}
                    onClick={() => onFinalizeVoting(proposal.id)}
                    className="px-2.5 py-1 bg-ink hover:bg-cobalt-800 text-white rounded-md text-xs font-medium transition disabled:opacity-50"
                  >
                    Chốt kết quả
                  </button>
                )}
              </>
            )}

            {proposal.status === ProposalStatus.Fundraising && (
              <>
                {blockTimestamp <= proposal.fundingEnd && (
                  <button
                    type="button"
                    disabled={txPending}
                    onClick={() => onOpenContribute(proposal)}
                    className="px-3 py-1 bg-cobalt-700 hover:bg-cobalt-800 text-white font-medium rounded-md text-xs transition disabled:opacity-50"
                  >
                    Góp ETH
                  </button>
                )}
                {(blockTimestamp > proposal.fundingEnd || proposal.raised >= proposal.goal) && (
                  <button
                    type="button"
                    disabled={txPending}
                    onClick={() => onFinalizeFunding(proposal.id)}
                    className="px-2.5 py-1 bg-ink hover:bg-cobalt-800 text-white rounded-md text-xs font-medium transition disabled:opacity-50"
                  >
                    Chốt quỹ
                  </button>
                )}
              </>
            )}

            {proposal.status === ProposalStatus.Funded && isOrganizer && (
              <button
                type="button"
                disabled={txPending}
                onClick={() => onWithdrawFirstTranche(proposal.id)}
                className="px-3 py-1 bg-escrow-700 hover:bg-escrow-800 text-white font-medium rounded-md text-xs transition disabled:opacity-50"
              >
                Rút 70% đợt 1
              </button>
            )}

            {proposal.status === ProposalStatus.Reporting && (
              <>
                {isOrganizer && !proposal.reportCID && (
                  <button
                    type="button"
                    disabled={txPending}
                    onClick={() => onOpenReport(proposal)}
                    className="px-3 py-1 bg-cobalt-700 hover:bg-cobalt-800 text-white font-medium rounded-md text-xs transition disabled:opacity-50"
                  >
                    Nộp báo cáo
                  </button>
                )}
                {proposal.reportCID && !proposal.hasVotedReport && blockTimestamp <= proposal.reportEnd && (
                  <button
                    type="button"
                    onClick={() => onSelect(proposal)}
                    className="px-3 py-1 bg-cobalt-50 text-cobalt-700 border border-cobalt-600/30 hover:bg-cobalt-100 rounded-md text-xs font-medium transition"
                  >
                    Duyệt báo cáo
                  </button>
                )}
                {proposal.reportEnd > 0 && blockTimestamp > proposal.reportEnd && (
                  <button
                    type="button"
                    disabled={txPending}
                    onClick={() => onFinalizeReport(proposal.id)}
                    className="px-2.5 py-1 bg-ink hover:bg-cobalt-800 text-white rounded-md text-xs font-medium transition disabled:opacity-50"
                  >
                    Chốt báo cáo
                  </button>
                )}
              </>
            )}

            {(proposal.status === ProposalStatus.Failed ||
              proposal.status === ProposalStatus.Disputed) &&
              Boolean(proposal.userContribution && proposal.userContribution > 0n) &&
              !(proposal.status === ProposalStatus.Disputed && proposal.refundedDisputed && proposal.refundedDisputed > 0n) && (
                <button
                  type="button"
                  disabled={txPending}
                  onClick={() => onClaimRefund(proposal.id)}
                  className="px-3 py-1 bg-ochre-700 hover:bg-ochre-600 text-white font-medium rounded-md text-xs transition disabled:opacity-50"
                >
                  Nhận hoàn tiền
                </button>
              )}
          </div>
        </div>
      </div>
    </article>
  );
};
