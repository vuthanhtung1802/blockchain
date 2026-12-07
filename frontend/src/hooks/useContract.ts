import { useState, useEffect, useCallback, useRef } from 'react';
import {
  ethers,
  BrowserProvider,
  JsonRpcProvider,
  Contract,
  EventLog,
  formatEther,
  parseEther,
} from 'ethers';
import { CONTRACT_CONFIG } from '../config';
import TokenABI from '../abi/GovernanceToken.json';
import DAOABI from '../abi/EventDAO.json';
import {
  ProposalData,
  ProposalStatus,
  ProposalMetadata,
  DAOConfig,
  DAOActivityEvent,
  ToastMessage,
} from '../types';
import {
  uploadJsonToIpfs,
  resolveProposalMetadata,
  resolveReportMetadata,
} from '../utils/ipfs';
import { formatWeb3Error } from '../utils/errors';
import { shortenAddress, STATUS_DISPLAY } from '../utils/format';

declare global {
  interface Window {
    ethereum?: any;
  }
}

function getDefaultRpcUrl(): string {
  const envRpc = import.meta.env.VITE_RPC_URL as string | undefined;
  if (envRpc && envRpc.trim()) return envRpc.trim();
  if (CONTRACT_CONFIG.chainId === 11155111) {
    return 'https://rpc.sepolia.org';
  }
  return 'http://127.0.0.1:8545';
}

export function useContract() {
  const [account, setAccount] = useState<string | null>(null);
  const [chainId, setChainId] = useState<number | null>(null);
  const [hasWalletProvider, setHasWalletProvider] = useState<boolean>(false);
  const [provider, setProvider] = useState<BrowserProvider | JsonRpcProvider | null>(null);
  const [signer, setSigner] = useState<ethers.Signer | null>(null);

  const [tokenContract, setTokenContract] = useState<Contract | null>(null);
  const [daoContract, setDaoContract] = useState<Contract | null>(null);

  const [ethBalance, setEthBalance] = useState<string>('0');
  const [evtBalance, setEvtBalance] = useState<string>('0');
  const [votingPower, setVotingPower] = useState<string>('0');

  const [proposals, setProposals] = useState<ProposalData[]>([]);
  const [activities, setActivities] = useState<DAOActivityEvent[]>([]);
  const [daoConfig, setDaoConfig] = useState<DAOConfig | null>(null);
  const [blockTimestamp, setBlockTimestamp] = useState<number>(Math.floor(Date.now() / 1000));

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [txPending, setTxPending] = useState<boolean>(false);
  const [rpcError, setRpcError] = useState<string | null>(null);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const toastTimerRefs = useRef<Record<string, number>>({});
  const manualDisconnectRef = useRef<boolean>(false);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
    if (toastTimerRefs.current[id]) {
      window.clearTimeout(toastTimerRefs.current[id]);
      delete toastTimerRefs.current[id];
    }
  }, []);

  const addToast = useCallback(
    (type: ToastMessage['type'], title: string, description?: string) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev.slice(-3), { id, type, title, description }]);
      toastTimerRefs.current[id] = window.setTimeout(() => {
        dismissToast(id);
      }, 5500);
    },
    [dismissToast]
  );

  // Initialize Provider & Signer (with read-only RPC fallback)
  const initWeb3 = useCallback(async () => {
    const ethereumAvailable = typeof window !== 'undefined' && Boolean(window.ethereum);
    setHasWalletProvider(ethereumAvailable);

    try {
      if (ethereumAvailable && !manualDisconnectRef.current) {
        const browserProvider = new BrowserProvider(window.ethereum);
        const network = await browserProvider.getNetwork();
        const currentChain = Number(network.chainId);
        setChainId(currentChain);

        const accounts = await browserProvider.listAccounts();
        if (accounts.length > 0 && currentChain === CONTRACT_CONFIG.chainId) {
          const currentSigner = await browserProvider.getSigner();
          const address = await currentSigner.getAddress();
          setAccount(address);
          setSigner(currentSigner);
          setProvider(browserProvider);
          setTokenContract(new Contract(CONTRACT_CONFIG.tokenAddress, TokenABI, currentSigner));
          setDaoContract(new Contract(CONTRACT_CONFIG.daoAddress, DAOABI, currentSigner));
          setRpcError(null);
          return;
        }

        if (accounts.length > 0) {
          const currentSigner = await browserProvider.getSigner();
          setAccount(await currentSigner.getAddress());
          setSigner(currentSigner);
        } else {
          setAccount(null);
          setSigner(null);
          setEthBalance('0');
          setEvtBalance('0');
          setVotingPower('0');
        }
      } else {
        setAccount(null);
        setSigner(null);
        setEthBalance('0');
        setEvtBalance('0');
        setVotingPower('0');
      }

      // Read-only fallback against configured network RPC
      const readProvider = new JsonRpcProvider(getDefaultRpcUrl());
      const readNetwork = await readProvider.getNetwork();
      if (!ethereumAvailable || manualDisconnectRef.current) {
        setChainId(Number(readNetwork.chainId));
      }
      setProvider(readProvider);
      setTokenContract(new Contract(CONTRACT_CONFIG.tokenAddress, TokenABI, readProvider));
      setDaoContract(new Contract(CONTRACT_CONFIG.daoAddress, DAOABI, readProvider));
      setRpcError(null);
    } catch (err: any) {
      console.error('Failed to init web3:', err);
      setRpcError(
        'Chưa kết nối được tới node blockchain. Hãy chạy Hardhat node ở cổng 8545 hoặc kiểm tra mạng.'
      );
      setIsLoading(false);
    }
  }, []);

  const connectWallet = async () => {
    if (!window.ethereum) {
      addToast(
        'info',
        'Chưa phát hiện ví Web3 trên trình duyệt',
        'Cài đặt MetaMask để thực hiện giao dịch. Hiện bạn vẫn có thể xem toàn bộ dữ liệu công khai.'
      );
      return;
    }

    try {
      manualDisconnectRef.current = false;
      setIsLoading(true);
      const browserProvider = new BrowserProvider(window.ethereum);
      await browserProvider.send('eth_requestAccounts', []);
      const currentSigner = await browserProvider.getSigner();
      const address = await currentSigner.getAddress();
      const network = await browserProvider.getNetwork();
      const currentChain = Number(network.chainId);

      setAccount(address);
      setSigner(currentSigner);
      setChainId(currentChain);

      if (currentChain === CONTRACT_CONFIG.chainId) {
        setProvider(browserProvider);
        setTokenContract(new Contract(CONTRACT_CONFIG.tokenAddress, TokenABI, currentSigner));
        setDaoContract(new Contract(CONTRACT_CONFIG.daoAddress, DAOABI, currentSigner));
      }

      addToast('success', 'Đã kết nối ví', `Địa chỉ: ${shortenAddress(address)}`);
    } catch (err: any) {
      addToast('error', 'Không thể kết nối ví', formatWeb3Error(err));
    } finally {
      setIsLoading(false);
    }
  };

  const disconnectWalletView = () => {
    manualDisconnectRef.current = true;
    setAccount(null);
    setSigner(null);
    setEthBalance('0');
    setEvtBalance('0');
    setVotingPower('0');
    initWeb3();
    addToast('info', 'Đã ngắt phiên hiển thị ví', 'Giao diện chuyển về chế độ xem công khai.');
  };

  const switchNetwork = async (targetChainId: number) => {
    if (!window.ethereum) {
      addToast('info', 'Cần ví Web3 để chuyển mạng', 'Cài đặt MetaMask để chuyển đổi giữa Localhost và Sepolia.');
      return;
    }
    const hexChainId = `0x${targetChainId.toString(16)}`;
    try {
      await window.ethereum.request({
        method: 'wallet_switchEthereumChain',
        params: [{ chainId: hexChainId }],
      });
    } catch (switchError: any) {
      if (switchError.code === 4902 && targetChainId === 31337) {
        try {
          await window.ethereum.request({
            method: 'wallet_addEthereumChain',
            params: [
              {
                chainId: '0x7a69',
                chainName: 'Hardhat Localhost',
                rpcUrls: ['http://127.0.0.1:8545'],
                nativeCurrency: { name: 'ETH', symbol: 'ETH', decimals: 18 },
              },
            ],
          });
        } catch (addErr: any) {
          addToast('error', 'Không thêm được mạng Localhost', formatWeb3Error(addErr));
        }
      } else {
        addToast('error', 'Không chuyển được mạng', formatWeb3Error(switchError));
      }
    }
  };

  const refreshBalances = useCallback(async () => {
    if (!account || !provider || !tokenContract) return;
    try {
      const [ethBal, tokenBal, votes] = await Promise.all([
        provider.getBalance(account),
        tokenContract.balanceOf(account),
        tokenContract.getVotes(account),
      ]);
      setEthBalance(formatEther(ethBal));
      setEvtBalance(formatEther(tokenBal));
      setVotingPower(formatEther(votes));
    } catch (err) {
      console.error('Error fetching balances:', err);
    }
  }, [account, provider, tokenContract]);

  const parseActivities = useCallback(async (dao: Contract) => {
    try {
      const rawLogs = await dao.queryFilter('*', 0, 'latest');
      const reportSubmittedIds = new Set<number>();

      const mapped: DAOActivityEvent[] = [];
      for (const log of rawLogs) {
        if (!(log instanceof EventLog)) continue;
        const name = log.eventName as DAOActivityEvent['eventName'];
        const args = log.args;
        const pid = Number(args.id ?? 0);
        let actor = '';
        let summary = '';

        switch (name) {
          case 'ProposalCreated':
            actor = args.organizer;
            summary = `Tạo đề xuất "${args.title}" (Mục tiêu ${formatEther(args.goal)} ETH)`;
            break;
          case 'Voted': {
            actor = args.voter;
            const label = reportSubmittedIds.has(pid) ? 'Bỏ phiếu báo cáo' : 'Biểu quyết đề xuất';
            summary = `${label}: ${args.support ? 'Tán thành' : 'Bác bỏ'} (${parseFloat(
              formatEther(args.weight)
            ).toLocaleString('vi-VN', { maximumFractionDigits: 1 })} EVT)`;
            break;
          }
          case 'VotingFinalized': {
            const st = Number(args.status) as ProposalStatus;
            summary = `Chốt biểu quyết → ${STATUS_DISPLAY[st]?.label ?? 'Đã cập nhật'}`;
            break;
          }
          case 'Contributed':
            actor = args.contributor;
            summary = `Đóng góp ${formatEther(args.amount)} ETH vào quỹ sự kiện`;
            break;
          case 'FundingFinalized': {
            const st = Number(args.status) as ProposalStatus;
            summary = `Chốt gây quỹ → ${STATUS_DISPLAY[st]?.label ?? 'Đã cập nhật'}`;
            break;
          }
          case 'TrancheWithdrawn':
            actor = args.organizer;
            summary = `Giải ngân đợt ${Number(args.tranche)} (${formatEther(args.amount)} ETH)`;
            break;
          case 'ReportSubmitted':
            reportSubmittedIds.add(pid);
            summary = `Nộp báo cáo nghiệm thu (Thực chi ${formatEther(args.spent)} ETH)`;
            break;
          case 'ReportFinalized': {
            const st = Number(args.status) as ProposalStatus;
            summary = `Chốt duyệt báo cáo → ${STATUS_DISPLAY[st]?.label ?? 'Đã cập nhật'}`;
            break;
          }
          case 'Refunded':
            actor = args.contributor;
            summary = `Hoàn trả ${formatEther(args.amount)} ETH cho nhà tài trợ`;
            break;
          default:
            continue;
        }

        mapped.push({
          id: `${log.transactionHash}-${log.index}`,
          eventName: name,
          proposalId: pid,
          actor,
          summary,
          txHash: log.transactionHash,
          blockNumber: log.blockNumber,
        });
      }

      mapped.reverse();
      setActivities(mapped);
    } catch (err) {
      console.warn('Could not query contract events:', err);
    }
  }, []);

  const fetchProposals = useCallback(async () => {
    if (!daoContract || !provider) return;
    try {
      setIsLoading(true);
      const [all, latestBlock] = await Promise.all([
        daoContract.getAllProposals(),
        provider.getBlock('latest'),
      ]);

      if (latestBlock?.timestamp) {
        setBlockTimestamp(Number(latestBlock.timestamp));
      }

      if (tokenContract) {
        try {
          const [
            vDur,
            rDur,
            qNum,
            tranche1,
            minTokens,
            supply,
          ] = await Promise.all([
            daoContract.votingDuration(),
            daoContract.reportVotingDuration(),
            daoContract.quorumNumerator(),
            daoContract.firstTranchePercentage(),
            daoContract.minProposerTokens(),
            tokenContract.totalSupply(),
          ]);
          setDaoConfig({
            votingDuration: Number(vDur),
            reportVotingDuration: Number(rDur),
            quorumNumerator: Number(qNum),
            firstTranchePercentage: Number(tranche1),
            minProposerTokens: formatEther(minTokens),
            totalSupply: formatEther(supply),
          });
        } catch {
          // Ignore config read errors
        }
      }

      const parsed: ProposalData[] = await Promise.all(
        all.map(async (p: any) => {
          const id = Number(p.id);
          let userContr = 0n;
          let votedProp = false;
          let votedRep = false;
          let refundedDisputed = 0n;

          if (account) {
            try {
              const [c, vp, vr, rd] = await Promise.all([
                daoContract.contributions(id, account),
                daoContract.hasVotedProposal(id, account),
                daoContract.hasVotedReport(id, account),
                daoContract.refundedDisputed(id, account),
              ]);
              userContr = c;
              votedProp = vp;
              votedRep = vr;
              refundedDisputed = rd;
            } catch {
              // Ignore per-account read errors
            }
          }

          const [metadata, reportMetadata] = await Promise.all([
            resolveProposalMetadata(p.metadataCID),
            resolveReportMetadata(p.reportCID),
          ]);

          return {
            id,
            organizer: p.organizer,
            title: p.title,
            metadataCID: p.metadataCID,
            metadata,
            goal: p.goal,
            goalFormatted: formatEther(p.goal),
            raised: p.raised,
            raisedFormatted: formatEther(p.raised),
            votingEnd: Number(p.votingEnd),
            fundingEnd: Number(p.fundingEnd),
            votesFor: p.votesFor,
            votesForFormatted: formatEther(p.votesFor),
            votesAgainst: p.votesAgainst,
            votesAgainstFormatted: formatEther(p.votesAgainst),
            snapshotBlock: Number(p.snapshotBlock),
            spent: p.spent,
            spentFormatted: formatEther(p.spent),
            reportCID: p.reportCID,
            reportMetadata,
            reportEnd: Number(p.reportEnd),
            reportFor: p.reportFor,
            reportForFormatted: formatEther(p.reportFor),
            reportAgainst: p.reportAgainst,
            reportAgainstFormatted: formatEther(p.reportAgainst),
            firstTrancheWithdrawn: p.firstTrancheWithdrawn,
            status: Number(p.status) as ProposalStatus,
            userContribution: userContr,
            hasVotedProposal: votedProp,
            hasVotedReport: votedRep,
            refundedDisputed,
          };
        })
      );

      parsed.sort((a, b) => b.id - a.id);
      setProposals(parsed);
      setRpcError(null);
      await parseActivities(daoContract);
    } catch (err: any) {
      console.error('Error fetching proposals:', err);
      setRpcError(formatWeb3Error(err));
    } finally {
      setIsLoading(false);
    }
  }, [daoContract, tokenContract, provider, account, parseActivities]);

  const requireSigner = () => {
    if (!signer || !account) {
      throw new Error('Vui lòng kết nối ví Web3 trước khi thực hiện giao dịch.');
    }
    if (chainId !== null && chainId !== CONTRACT_CONFIG.chainId) {
      throw new Error(`Ví đang ở sai mạng (Chain ${chainId}). Hãy chuyển sang mạng ${CONTRACT_CONFIG.chainId}.`);
    }
  };

  // Contract write actions with toast reporting
  const joinDAO = async (ethAmount: string) => {
    requireSigner();
    if (!tokenContract) throw new Error('Hợp đồng chưa sẵn sàng.');
    setTxPending(true);
    try {
      const tx = await tokenContract.joinDAO({ value: parseEther(ethAmount) });
      await tx.wait();
      await Promise.all([refreshBalances(), fetchProposals()]);
      addToast('success', 'Đã tham gia EventDAO', `Nhận thành công EVT từ ${ethAmount} ETH.`);
    } catch (err: any) {
      const msg = formatWeb3Error(err);
      addToast('error', 'Không thể nhận EVT', msg);
      throw new Error(msg);
    } finally {
      setTxPending(false);
    }
  };

  const createProposal = async (
    title: string,
    metadata: ProposalMetadata,
    goalEth: string,
    fundingDays: number
  ) => {
    requireSigner();
    if (!daoContract) throw new Error('Hợp đồng chưa sẵn sàng.');
    setTxPending(true);
    try {
      const uploaded = await uploadJsonToIpfs(`eventdao-proposal-${Date.now()}`, metadata);
      const fundingDurationSeconds = Math.floor(fundingDays * 24 * 3600);
      const tx = await daoContract.createProposal(
        title.trim(),
        uploaded.cidOrPayload,
        parseEther(goalEth),
        fundingDurationSeconds
      );
      await tx.wait();
      await fetchProposals();
      addToast(
        'success',
        'Đã tạo đề xuất mới',
        uploaded.storedOnIpfs
          ? 'Metadata đã lưu lên IPFS và ghi nhận on-chain.'
          : 'Đề xuất đã được mở biểu quyết trên blockchain.'
      );
    } catch (err: any) {
      const msg = formatWeb3Error(err);
      addToast('error', 'Tạo đề xuất thất bại', msg);
      throw new Error(msg);
    } finally {
      setTxPending(false);
    }
  };

  const runAction = async (
    successTitle: string,
    successDesc: string,
    errorTitle: string,
    fn: () => Promise<any>,
    alsoRefreshBalances = false
  ) => {
    try {
      requireSigner();
      setTxPending(true);
      const tx = await fn();
      await tx.wait();
      await fetchProposals();
      if (alsoRefreshBalances) {
        await refreshBalances();
      }
      addToast('success', successTitle, successDesc);
    } catch (err: any) {
      addToast('error', errorTitle, formatWeb3Error(err));
    } finally {
      setTxPending(false);
    }
  };

  const vote = async (id: number, support: boolean) => {
    if (!daoContract) return;
    await runAction(
      support ? 'Đã bỏ phiếu Tán thành' : 'Đã bỏ phiếu Bác bỏ',
      `Phiếu bầu của bạn cho đề xuất #${id} đã được ghi nhận.`,
      'Bỏ phiếu thất bại',
      () => daoContract.vote(id, support)
    );
  };

  const finalizeVoting = async (id: number) => {
    if (!daoContract) return;
    await runAction(
      'Đã chốt kết quả biểu quyết',
      `Trạng thái đề xuất #${id} đã được cập nhật trên blockchain.`,
      'Chưa thể chốt biểu quyết',
      () => daoContract.finalizeVoting(id)
    );
  };

  const contribute = async (id: number, ethAmount: string) => {
    requireSigner();
    if (!daoContract) throw new Error('Hợp đồng chưa sẵn sàng.');
    setTxPending(true);
    try {
      const tx = await daoContract.contribute(id, { value: parseEther(ethAmount) });
      await tx.wait();
      await Promise.all([fetchProposals(), refreshBalances()]);
      addToast('success', 'Đã đóng góp vào quỹ sự kiện', `Góp ${ethAmount} ETH cho đề xuất #${id}.`);
    } catch (err: any) {
      const msg = formatWeb3Error(err);
      addToast('error', 'Đóng góp thất bại', msg);
      throw new Error(msg);
    } finally {
      setTxPending(false);
    }
  };

  const finalizeFunding = async (id: number) => {
    if (!daoContract) return;
    await runAction(
      'Đã chốt giai đoạn gây quỹ',
      `Quỹ của đề xuất #${id} đã chuyển sang bước tiếp theo.`,
      'Chưa thể chốt gây quỹ',
      () => daoContract.finalizeFunding(id)
    );
  };

  const withdrawFirstTranche = async (id: number) => {
    if (!daoContract) return;
    await runAction(
      'Đã giải ngân 70% đợt 1',
      `Khoản ngân sách đợt 1 của đề xuất #${id} đã chuyển về ví người tổ chức.`,
      'Rút quỹ đợt 1 thất bại',
      () => daoContract.withdrawFirstTranche(id),
      true
    );
  };

  const submitReport = async (
    id: number,
    reportCIDInput: string,
    spentEth: string,
    notes: string,
    attendees?: string
  ) => {
    requireSigner();
    if (!daoContract) throw new Error('Hợp đồng chưa sẵn sàng.');
    setTxPending(true);
    try {
      let finalCidOrPayload = reportCIDInput.trim();
      if (!finalCidOrPayload) {
        const uploaded = await uploadJsonToIpfs(`eventdao-report-${id}-${Date.now()}`, {
          summary: notes.trim(),
          attendees: attendees ? parseInt(attendees, 10) : undefined,
          timestamp: new Date().toISOString(),
          organizer: account,
        });
        finalCidOrPayload = uploaded.cidOrPayload;
      }
      const tx = await daoContract.submitReport(id, finalCidOrPayload, parseEther(spentEth));
      await tx.wait();
      await fetchProposals();
      addToast(
        'success',
        'Đã nộp báo cáo nghiệm thu',
        `Cộng đồng có thể biểu quyết duyệt báo cáo của đề xuất #${id}.`
      );
    } catch (err: any) {
      const msg = formatWeb3Error(err);
      addToast('error', 'Nộp báo cáo thất bại', msg);
      throw new Error(msg);
    } finally {
      setTxPending(false);
    }
  };

  const voteReport = async (id: number, approve: boolean) => {
    if (!daoContract) return;
    await runAction(
      approve ? 'Đã duyệt báo cáo' : 'Đã bác bỏ báo cáo',
      `Phiếu biểu quyết báo cáo cho đề xuất #${id} đã được ghi nhận.`,
      'Biểu quyết báo cáo thất bại',
      () => daoContract.voteReport(id, approve)
    );
  };

  const finalizeReport = async (id: number) => {
    if (!daoContract) return;
    await runAction(
      'Đã chốt nghiệm thu báo cáo',
      `30% ngân sách còn lại của đề xuất #${id} đã được xử lý theo kết quả biểu quyết.`,
      'Chưa thể chốt báo cáo',
      () => daoContract.finalizeReport(id),
      true
    );
  };

  const claimRefund = async (id: number) => {
    if (!daoContract) return;
    await runAction(
      'Đã nhận hoàn tiền',
      `Khoản ETH hoàn lại từ đề xuất #${id} đã chuyển về ví của bạn.`,
      'Hoàn tiền thất bại',
      () => daoContract.claimRefund(id),
      true
    );
  };

  useEffect(() => {
    initWeb3();

    if (window.ethereum) {
      const handleAccountsChanged = (accounts?: string[]) => {
        if (Array.isArray(accounts) && accounts.length > 0) {
          manualDisconnectRef.current = false;
        }
        initWeb3();
      };
      const handleChainChanged = () => {
        initWeb3();
      };

      window.ethereum.on('accountsChanged', handleAccountsChanged);
      window.ethereum.on('chainChanged', handleChainChanged);

      return () => {
        window.ethereum.removeListener('accountsChanged', handleAccountsChanged);
        window.ethereum.removeListener('chainChanged', handleChainChanged);
      };
    }
  }, [initWeb3]);

  useEffect(() => {
    if (account) {
      refreshBalances();
    }
  }, [account, refreshBalances]);

  useEffect(() => {
    if (daoContract) {
      fetchProposals();
    }
  }, [daoContract, fetchProposals]);

  const isWrongNetwork =
    Boolean(account) && chainId !== null && chainId !== CONTRACT_CONFIG.chainId;

  return {
    account,
    chainId,
    hasWalletProvider,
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
    addToast,
    connectWallet,
    disconnectWalletView,
    switchNetwork,
    refreshBalances,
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
  };
}
