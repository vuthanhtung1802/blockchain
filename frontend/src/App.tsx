import React, { useState } from 'react';
import { useContract } from './hooks/useContract';
import { Navbar } from './components/Navbar';
import { HeroStats } from './components/HeroStats';
import { ProposalFilter, FilterType } from './components/ProposalFilter';
import { ProposalCard } from './components/ProposalCard';
import { ActivityLedger } from './components/ActivityLedger';
import { JoinDAOModal } from './components/JoinDAOModal';
import { CreateProposalModal } from './components/CreateProposalModal';
import { ContributeModal } from './components/ContributeModal';
import { ReportModal } from './components/ReportModal';
import { ProposalDetailModal } from './components/ProposalDetailModal';
import { ToastContainer } from './components/ToastContainer';
import { ProposalStatus } from './types';
import {
  Loader2,
  Search,
  Shield,
  FileCheck,
  Layers,
  AlertTriangle,
  RefreshCw,
} from 'lucide-react';
import { CONTRACT_CONFIG } from './config';
import { shortenAddress } from './utils/format';

export function App() {
  const {
    account,
    chainId,
    isWrongNetwork,
    ethBalance,
    evtBalance,
    votingPower,
    proposals,
    activities,
    daoConfig,
    blockTimestamp,
    isLoading,
    txPending,
    rpcError,
    toasts,
    dismissToast,
    connectWallet,
    disconnectWalletView,
    switchNetwork,
    fetchProposals,
    joinDAO,
    createProposal,
    vote,
    finalizeVoting,
    contribute,
    finalizeFunding,
    withdrawFirstTranche,
    submitReport,
    voteReport,
    finalizeReport,
    claimRefund,
  } = useContract();

  // Modals state using IDs to keep live state synchronized
  const [isJoinOpen, setIsJoinOpen] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isContributeOpen, setIsContributeOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [selectedProposalId, setSelectedProposalId] = useState<number | null>(null);
  const [actionProposalId, setActionProposalId] = useState<number | null>(null);

  // Explorer tabs, Filter & Search
  const [activeView, setActiveView] = useState<'proposals' | 'ledger'>('proposals');
  const [currentFilter, setCurrentFilter] = useState<FilterType>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const selectedProposal =
    selectedProposalId !== null ? proposals.find((p) => p.id === selectedProposalId) ?? null : null;
  const actionProposal =
    actionProposalId !== null ? proposals.find((p) => p.id === actionProposalId) ?? null : null;

  const filteredProposals = proposals.filter((p) => {
    const q = searchQuery.trim().toLowerCase();
    const matchSearch =
      !q ||
      p.title.toLowerCase().includes(q) ||
      p.metadata?.description?.toLowerCase().includes(q) ||
      p.metadata?.location?.toLowerCase().includes(q) ||
      p.organizer.toLowerCase().includes(q);

    if (!matchSearch) return false;

    switch (currentFilter) {
      case 'voting':
        return p.status === ProposalStatus.Voting;
      case 'fundraising':
        return p.status === ProposalStatus.Fundraising;
      case 'reporting':
        return p.status === ProposalStatus.Funded || p.status === ProposalStatus.Reporting;
      case 'completed':
        return p.status === ProposalStatus.Completed;
      case 'other':
        return (
          p.status === ProposalStatus.Rejected ||
          p.status === ProposalStatus.Failed ||
          p.status === ProposalStatus.Disputed
        );
      default:
        return true;
    }
  });

  const requireWalletOrRun = (fn: () => void) => {
    if (!account) {
      connectWallet();
      return;
    }
    fn();
  };

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink font-sans">
      {/* Pending On-Chain Banner */}
      {txPending && (
        <div
          role="status"
          className="bg-cobalt-700 text-white text-xs py-2 px-4 flex items-center justify-center gap-2 sticky top-0 z-50 shadow-sm"
        >
          <Loader2 className="w-4 h-4 animate-spin" />
          <span className="font-medium">
            Giao dịch đang được xác nhận trên blockchain. Vui lòng giữ cửa sổ mở.
          </span>
        </div>
      )}

      {/* Navigation */}
      <Navbar
        account={account}
        chainId={chainId}
        isWrongNetwork={isWrongNetwork}
        evtBalance={evtBalance}
        votingPower={votingPower}
        onConnect={connectWallet}
        onDisconnectView={disconnectWalletView}
        onOpenJoin={() => setIsJoinOpen(true)}
        onSwitchNetwork={switchNetwork}
      />

      {/* Main Content */}
      <main className="flex-1">
        <HeroStats
          proposals={proposals}
          daoConfig={daoConfig}
          onOpenCreate={() => requireWalletOrRun(() => setIsCreateOpen(true))}
          onShowLedger={() => {
            setActiveView('ledger');
            document.getElementById('explorer-section')?.scrollIntoView({ behavior: 'smooth' });
          }}
        />

        {/* Explorer Section */}
        <section id="explorer-section" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          {/* RPC Error Alert */}
          {rpcError && (
            <div
              role="alert"
              className="mb-6 bg-crimson-50 border border-crimson-600/30 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs text-crimson-700"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Không thể đồng bộ dữ liệu blockchain</p>
                  <p className="text-ink-muted mt-0.5">{rpcError}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => fetchProposals()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-surface border border-borderStrong text-ink font-medium hover:bg-subtle transition"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Thử lại</span>
              </button>
            </div>
          )}

          {/* Top Toolbar: View Mode + Search */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
            <div className="inline-flex rounded-lg bg-subtle p-1 border border-border self-start">
              <button
                type="button"
                onClick={() => setActiveView('proposals')}
                className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition ${
                  activeView === 'proposals'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Danh sách sự kiện ({proposals.length})
              </button>
              <button
                type="button"
                onClick={() => setActiveView('ledger')}
                className={`px-3.5 py-1.5 rounded-md text-xs sm:text-sm font-semibold transition ${
                  activeView === 'ledger'
                    ? 'bg-surface text-ink shadow-xs'
                    : 'text-ink-muted hover:text-ink'
                }`}
              >
                Sổ cái giao dịch ({activities.length})
              </button>
            </div>

            {activeView === 'proposals' && (
              <div className="relative w-full sm:w-72">
                <Search className="w-4 h-4 text-ink-soft absolute left-3 top-2.5" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Tìm theo tên, địa điểm, ví..."
                  aria-label="Tìm kiếm đề xuất sự kiện"
                  className="w-full bg-surface border border-border rounded-lg pl-9 pr-3.5 py-2 text-xs sm:text-sm text-ink placeholder-ink-soft focus:outline-none focus:border-cobalt-700 transition"
                />
              </div>
            )}
          </div>

          {activeView === 'proposals' ? (
            <>
              <div className="mb-6">
                <ProposalFilter
                  currentFilter={currentFilter}
                  onFilterChange={setCurrentFilter}
                  proposals={proposals}
                />
              </div>

              {isLoading ? (
                <div className="py-20 flex flex-col items-center justify-center text-ink-muted gap-3">
                  <Loader2 className="w-7 h-7 animate-spin text-cobalt-700" />
                  <span className="text-sm">Đang đồng bộ dữ liệu từ smart contract...</span>
                </div>
              ) : filteredProposals.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {filteredProposals.map((proposal) => (
                    <ProposalCard
                      key={proposal.id}
                      proposal={proposal}
                      account={account}
                      blockTimestamp={blockTimestamp}
                      onSelect={(p) => setSelectedProposalId(p.id)}
                      onOpenContribute={(p) =>
                        requireWalletOrRun(() => {
                          setActionProposalId(p.id);
                          setIsContributeOpen(true);
                        })
                      }
                      onOpenReport={(p) =>
                        requireWalletOrRun(() => {
                          setActionProposalId(p.id);
                          setIsReportOpen(true);
                        })
                      }
                      onVote={(id, support) => requireWalletOrRun(() => vote(id, support))}
                      onFinalizeVoting={(id) => requireWalletOrRun(() => finalizeVoting(id))}
                      onFinalizeFunding={(id) => requireWalletOrRun(() => finalizeFunding(id))}
                      onWithdrawFirstTranche={(id) =>
                        requireWalletOrRun(() => withdrawFirstTranche(id))
                      }
                      onFinalizeReport={(id) => requireWalletOrRun(() => finalizeReport(id))}
                      onClaimRefund={(id) => requireWalletOrRun(() => claimRefund(id))}
                      txPending={txPending}
                    />
                  ))}
                </div>
              ) : (
                <div className="py-16 text-center bg-surface border border-border rounded-xl p-8">
                  <h3 className="text-base font-bold text-ink mb-1.5">
                    Chưa có đề xuất nào khớp với bộ lọc
                  </h3>
                  <p className="text-xs sm:text-sm text-ink-muted max-w-md mx-auto mb-5">
                    Thử chuyển sang mục Tất cả hoặc khởi tạo một đề xuất sự kiện mới cho cộng đồng biểu quyết.
                  </p>
                  <div className="flex flex-wrap justify-center gap-2.5">
                    {(currentFilter !== 'all' || searchQuery) && (
                      <button
                        type="button"
                        onClick={() => {
                          setCurrentFilter('all');
                          setSearchQuery('');
                        }}
                        className="px-4 py-2 bg-surface border border-borderStrong hover:bg-subtle text-ink font-medium rounded-lg text-xs sm:text-sm transition"
                      >
                        Xóa bộ lọc
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => requireWalletOrRun(() => setIsCreateOpen(true))}
                      className="px-4 py-2 bg-cobalt-700 hover:bg-cobalt-800 text-white font-semibold rounded-lg text-xs sm:text-sm transition"
                    >
                      Đề xuất sự kiện mới
                    </button>
                  </div>
                </div>
              )}
            </>
          ) : (
            <ActivityLedger
              activities={activities}
              proposals={proposals}
              onSelectProposal={(p) => setSelectedProposalId(p.id)}
            />
          )}
        </section>

        {/* Governance Architecture Strip */}
        <section className="border-t border-border bg-surface py-10 mt-8">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="mb-6">
              <h2 className="text-base sm:text-lg font-bold text-ink">
                Ba lớp kiểm soát minh bạch trên hợp đồng thông minh
              </h2>
              <p className="text-xs sm:text-sm text-ink-muted mt-1">
                Toàn bộ quy trình từ biểu quyết đến giải ngân và hoàn tiền được thực thi tự động trên chuỗi.
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="bg-canvas border border-border p-5 rounded-xl space-y-2">
                <div className="w-8 h-8 rounded-lg bg-cobalt-50 text-cobalt-700 flex items-center justify-center border border-cobalt-600/20">
                  <Shield className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-ink">Biểu quyết theo Snapshot ERC20Votes</h3>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Quyền biểu quyết được chốt tại thời điểm đề xuất mở, ngăn chặn việc mua gom token sau khi cuộc bỏ phiếu bắt đầu.
                </p>
              </div>

              <div className="bg-canvas border border-border p-5 rounded-xl space-y-2">
                <div className="w-8 h-8 rounded-lg bg-escrow-50 text-escrow-700 flex items-center justify-center border border-escrow-600/20">
                  <Layers className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-ink">Ký quỹ Escrow và giải ngân 70/30</h3>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Người tổ chức nhận 70% khi gây quỹ thành công. 30% còn lại giữ trong hợp đồng và chỉ thanh toán khi báo cáo được duyệt.
                </p>
              </div>

              <div className="bg-canvas border border-border p-5 rounded-xl space-y-2">
                <div className="w-8 h-8 rounded-lg bg-ochre-50 text-ochre-700 flex items-center justify-center border border-ochre-600/20">
                  <FileCheck className="w-4 h-4" />
                </div>
                <h3 className="text-sm font-bold text-ink">Lưu trữ minh chứng IPFS và hoàn tiền</h3>
                <p className="text-xs text-ink-muted leading-relaxed">
                  Tài liệu và hóa đơn thực chi gắn mã CID bất biến. Nếu gây quỹ thiếu hoặc báo cáo bị bác, nhà tài trợ tự rút tiền hoàn lại.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border bg-surface py-6 text-xs text-ink-muted">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="font-bold text-ink">EventDAO</span>
            <span>Đồ án môn Blockchain — Quản trị sự kiện cộng đồng</span>
          </div>
          <div className="flex flex-wrap items-center gap-4 font-mono text-[11px] text-ink-soft">
            <span>Mạng: {CONTRACT_CONFIG.networkName} ({CONTRACT_CONFIG.chainId})</span>
            <span>DAO: {shortenAddress(CONTRACT_CONFIG.daoAddress)}</span>
            <span>EVT: {shortenAddress(CONTRACT_CONFIG.tokenAddress)}</span>
          </div>
        </div>
      </footer>

      {/* Modals */}
      <JoinDAOModal
        isOpen={isJoinOpen}
        onClose={() => setIsJoinOpen(false)}
        onJoin={joinDAO}
        txPending={txPending}
        ethBalance={ethBalance}
      />

      <CreateProposalModal
        isOpen={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreate={createProposal}
        txPending={txPending}
        evtBalance={evtBalance}
        minProposerTokens={daoConfig?.minProposerTokens}
        onOpenJoin={() => setIsJoinOpen(true)}
      />

      <ContributeModal
        isOpen={isContributeOpen}
        onClose={() => {
          setIsContributeOpen(false);
          setActionProposalId(null);
        }}
        proposal={actionProposal}
        onContribute={contribute}
        txPending={txPending}
        ethBalance={ethBalance}
      />

      <ReportModal
        isOpen={isReportOpen}
        onClose={() => {
          setIsReportOpen(false);
          setActionProposalId(null);
        }}
        proposal={actionProposal}
        onSubmitReport={submitReport}
        txPending={txPending}
      />

      <ProposalDetailModal
        isOpen={selectedProposal !== null}
        onClose={() => setSelectedProposalId(null)}
        proposal={selectedProposal}
        activities={activities}
        account={account}
        blockTimestamp={blockTimestamp}
        onVote={(id, support) => requireWalletOrRun(() => vote(id, support))}
        onFinalizeVoting={(id) => requireWalletOrRun(() => finalizeVoting(id))}
        onOpenContribute={(p) =>
          requireWalletOrRun(() => {
            setActionProposalId(p.id);
            setIsContributeOpen(true);
          })
        }
        onFinalizeFunding={(id) => requireWalletOrRun(() => finalizeFunding(id))}
        onWithdrawFirstTranche={(id) => requireWalletOrRun(() => withdrawFirstTranche(id))}
        onOpenReport={(p) =>
          requireWalletOrRun(() => {
            setActionProposalId(p.id);
            setIsReportOpen(true);
          })
        }
        onVoteReport={(id, approve) => requireWalletOrRun(() => voteReport(id, approve))}
        onFinalizeReport={(id) => requireWalletOrRun(() => finalizeReport(id))}
        onClaimRefund={(id) => requireWalletOrRun(() => claimRefund(id))}
        txPending={txPending}
      />

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

export default App;
