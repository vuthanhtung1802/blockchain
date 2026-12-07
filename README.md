    # 🎪 EventDAO — DAO quản lý sự kiện cộng đồng

> Đồ án cuối kì môn **Blockchain** — Nền tảng phi tập trung cho phép cộng đồng **đề xuất sự kiện**, **biểu quyết**, **huy động ngân sách** và **báo cáo kết quả** minh bạch trên blockchain.

![Solidity](https://img.shields.io/badge/Solidity-0.8.24-363636?logo=solidity)
![Hardhat](https://img.shields.io/badge/Hardhat-2.x-yellow)
![React](https://img.shields.io/badge/React-18-61DAFB?logo=react)
![Network](https://img.shields.io/badge/Network-Sepolia-blueviolet)
![License](https://img.shields.io/badge/License-MIT-green)

---

## 📑 Mục lục

1. [Giới thiệu](#1-giới-thiệu)
2. [Tính năng chính](#2-tính-năng-chính)
3. [Kiến trúc hệ thống](#3-kiến-trúc-hệ-thống)
4. [Vòng đời một sự kiện](#4-vòng-đời-một-sự-kiện)
5. [Thiết kế Smart Contract](#5-thiết-kế-smart-contract)
6. [Công nghệ sử dụng](#6-công-nghệ-sử-dụng)
7. [Cấu trúc thư mục](#7-cấu-trúc-thư-mục)
8. [Cài đặt & chạy dự án](#8-cài-đặt--chạy-dự-án)
9. [Hướng dẫn sử dụng](#9-hướng-dẫn-sử-dụng)
10. [Bảo mật](#10-bảo-mật)
11. [Hạn chế & hướng phát triển](#11-hạn-chế--hướng-phát-triển)
12. [Tác giả](#12-tác-giả)

---

## 1. Giới thiệu

### Vấn đề
Các sự kiện cộng đồng (hội thảo, workshop, hoạt động tình nguyện, giải đấu…) thường gặp:

- Quyết định tổ chức tập trung vào một nhóm nhỏ, thiếu sự tham gia của cộng đồng.
- Quỹ đóng góp **thiếu minh bạch**: không biết tiền được chi vào đâu.
- Người tổ chức **không có cơ chế ràng buộc** trong việc báo cáo kết quả sau sự kiện.

### Giải pháp
**EventDAO** là một tổ chức tự trị phi tập trung (DAO) chạy trên Ethereum (testnet Sepolia), trong đó:

- Thành viên nắm giữ token quản trị **EVT** để có quyền biểu quyết.
- Mọi đề xuất, phiếu bầu, khoản đóng góp và báo cáo đều được lưu **on-chain**, không thể sửa đổi.
- Tiền quyên góp được **giữ trong smart contract (escrow)** và giải ngân theo giai đoạn, gắn với việc báo cáo kết quả.

---

## 2. Tính năng chính

| Nhóm | Tính năng |
|------|-----------|
| 🗳️ **Đề xuất** | Thành viên tạo đề xuất sự kiện: tên, mô tả, mục tiêu ngân sách, hạn gây quỹ |
| ✅ **Biểu quyết** | Bỏ phiếu đồng ý / không đồng ý theo trọng số token (snapshot), có quorum |
| 💰 **Huy động ngân sách** | Ai cũng có thể đóng góp ETH; đạt mục tiêu thì giải ngân, không đạt thì **hoàn tiền tự động** |
| 📝 **Báo cáo kết quả** | Người tổ chức nộp báo cáo (hash IPFS + số tiền đã chi); cộng đồng biểu quyết duyệt báo cáo |
| 🔒 **Giải ngân theo giai đoạn** | 70% nhận sau khi gây quỹ thành công, 30% còn lại chỉ nhận khi báo cáo được duyệt |
| 📊 **Minh bạch** | Giao diện web hiển thị toàn bộ trạng thái, lịch sử giao dịch và sự kiện (events) của contract |

---

## 3. Kiến trúc hệ thống

```mermaid
flowchart LR
    U[👤 Người dùng<br/>MetaMask] --> FE[⚛️ React DApp<br/>ethers.js]
    FE -->|JSON-RPC| SC
    subgraph Blockchain [Ethereum - Sepolia]
        SC[EventDAO.sol] --- TK[GovernanceToken.sol<br/>ERC20Votes]
    end
    FE -->|Upload / đọc file| IPFS[(IPFS<br/>mô tả & báo cáo)]
    SC -. emit events .-> FE
```

- **Smart contract** xử lý toàn bộ logic nghiệp vụ và giữ tiền.
- **IPFS** lưu nội dung dài (mô tả chi tiết, báo cáo, hình ảnh); on-chain chỉ lưu **hash (CID)** để tiết kiệm gas.
- **Frontend** kết nối ví MetaMask, gọi contract và lắng nghe event để cập nhật giao diện.

---

## 4. Vòng đời một sự kiện

```mermaid
stateDiagram-v2
    [*] --> Voting: createProposal()
    Voting --> Rejected: không đạt quorum / đa số
    Voting --> Fundraising: finalizeVoting() ✔
    Fundraising --> Failed: hết hạn, chưa đạt mục tiêu
    Fundraising --> Funded: finalizeFunding() ✔
    Failed --> [*]: claimRefund()
    Funded --> Reporting: withdrawFirstTranche() + submitReport()
    Reporting --> Completed: báo cáo được duyệt → nhận 30% còn lại
    Reporting --> Disputed: báo cáo bị bác → hoàn 30% cho nhà tài trợ
    Rejected --> [*]
    Completed --> [*]
    Disputed --> [*]
```

**Diễn giải các bước:**

1. **Đề xuất** — Thành viên có ≥ `MIN_PROPOSER_TOKENS` EVT tạo đề xuất.
2. **Biểu quyết (3 ngày)** — Thông qua nếu đạt **quorum ≥ 10%** tổng cung và số phiếu *đồng ý* > *không đồng ý*.
3. **Gây quỹ** — Ai cũng có thể góp ETH cho đến hạn chót. Đạt `goal` → thành công; không đạt → nhà tài trợ tự rút lại tiền.
4. **Giải ngân đợt 1 (70%)** — Người tổ chức rút để chuẩn bị và tổ chức sự kiện.
5. **Báo cáo** — Người tổ chức nộp báo cáo kết quả (CID IPFS + số tiền đã chi thực tế).
6. **Duyệt báo cáo (3 ngày)** — Cộng đồng biểu quyết. Được duyệt → giải ngân 30% còn lại; bị bác → 30% hoàn lại cho nhà tài trợ theo tỉ lệ đóng góp.

---

## 5. Thiết kế Smart Contract

### 5.1. `GovernanceToken.sol`
- Chuẩn **ERC20Votes** (OpenZeppelin) — hỗ trợ snapshot số dư để chống mua token sau khi đề xuất đã mở.
- `joinDAO()` (payable): gửi ETH để nhận EVT theo tỉ giá cố định (`1 ETH = 1000 EVT`), ETH này đi vào quỹ chung của DAO.

### 5.2. `EventDAO.sol`

**Cấu trúc dữ liệu chính**

```solidity
enum Status { Voting, Rejected, Fundraising, Failed, Funded, Reporting, Completed, Disputed }

struct EventProposal {
    uint256 id;
    address organizer;
    string  title;
    string  metadataCID;      // mô tả chi tiết trên IPFS
    uint256 goal;             // mục tiêu ngân sách (wei)
    uint256 raised;           // đã huy động (wei)
    uint256 votingEnd;
    uint256 fundingEnd;
    uint256 votesFor;
    uint256 votesAgainst;
    uint256 snapshotBlock;
    uint256 spent;            // số tiền thực chi (từ báo cáo)
    string  reportCID;        // báo cáo kết quả trên IPFS
    uint256 reportEnd;
    uint256 reportFor;
    uint256 reportAgainst;
    bool    firstTrancheWithdrawn;
    Status  status;
}
```

**Các hàm chính**

| Hàm | Ai gọi | Mô tả |
|-----|--------|-------|
| `createProposal(title, metadataCID, goal, fundingDuration)` | Thành viên | Tạo đề xuất, mở biểu quyết |
| `vote(id, support)` | Thành viên | Bỏ phiếu theo trọng số token tại `snapshotBlock` |
| `finalizeVoting(id)` | Bất kỳ | Chốt kết quả: chuyển sang `Fundraising` hoặc `Rejected` |
| `contribute(id)` | Bất kỳ | Đóng góp ETH cho sự kiện |
| `finalizeFunding(id)` | Bất kỳ | Chốt gây quỹ: `Funded` hoặc `Failed` |
| `claimRefund(id)` | Nhà tài trợ | Rút lại tiền nếu gây quỹ thất bại |
| `withdrawFirstTranche(id)` | Người tổ chức | Rút 70% quỹ |
| `submitReport(id, reportCID, spent)` | Người tổ chức | Nộp báo cáo, mở biểu quyết báo cáo |
| `voteReport(id, approve)` | Thành viên | Biểu quyết duyệt/bác báo cáo |
| `finalizeReport(id)` | Bất kỳ | Giải ngân 30% còn lại hoặc hoàn tiền |

**Events:** `ProposalCreated`, `Voted`, `VotingFinalized`, `Contributed`, `FundingFinalized`, `Refunded`, `TrancheWithdrawn`, `ReportSubmitted`, `ReportFinalized`.

**Tham số cấu hình (có thể chỉnh trong constructor)**

| Tham số | Giá trị mặc định |
|---------|------------------|
| Thời gian biểu quyết đề xuất | 3 ngày |
| Thời gian biểu quyết báo cáo | 3 ngày |
| Quorum | 10% tổng cung EVT |
| Tỉ lệ giải ngân đợt 1 | 70% |
| Số EVT tối thiểu để tạo đề xuất | 100 EVT |

---

## 6. Công nghệ sử dụng

| Lớp | Công nghệ |
|-----|-----------|
| Smart contract | Solidity `^0.8.24`, OpenZeppelin Contracts |
| Dev framework | Hardhat, TypeScript, Chai/Mocha, hardhat-gas-reporter |
| Frontend | ReactJS (Vite), ethers.js v6, TailwindCSS |
| Ví | MetaMask |
| Lưu trữ off-chain | IPFS (Pinata) |
| Mạng triển khai | Ethereum Sepolia Testnet |

---

## 7. Cấu trúc thư mục

```
event-dao/
├── contracts/
│   ├── GovernanceToken.sol
│   └── EventDAO.sol
├── scripts/
│   └── deploy.ts
├── test/
│   ├── GovernanceToken.test.ts
│   └── EventDAO.test.ts
├── frontend/
│   ├── src/
│   │   ├── abi/                # ABI sinh ra sau khi compile
│   │   ├── components/         # ProposalCard, VoteButton, ContributeForm...
│   │   ├── pages/              # Home, CreateProposal, ProposalDetail, Report
│   │   ├── hooks/useContract.ts
│   │   └── config.ts           # địa chỉ contract, chainId
│   └── package.json
├── hardhat.config.ts
├── .env.example
├── package.json
└── README.md
```

---

## 8. Cài đặt & chạy dự án

### Yêu cầu
- Node.js ≥ 18, npm ≥ 9
- Ví MetaMask + ít ETH Sepolia (lấy từ [faucet](https://sepoliafaucet.com))
- Tài khoản [Alchemy](https://www.alchemy.com/) hoặc [Infura](https://www.infura.io/) (RPC) và [Pinata](https://www.pinata.cloud/) (IPFS)

### Bước 1 — Clone & cài đặt

```bash
git clone https://github.com/<your-username>/event-dao.git
cd event-dao
npm install
cd frontend && npm install && cd ..
```

### Bước 2 — Cấu hình môi trường

```bash
cp .env.example .env
```

```env
SEPOLIA_RPC_URL=https://eth-sepolia.g.alchemy.com/v2/<API_KEY>
PRIVATE_KEY=<private_key_vi_test>     # CHỈ dùng ví test, không dùng ví thật
ETHERSCAN_API_KEY=<etherscan_key>
```

Tạo `frontend/.env`:

```env
VITE_DAO_ADDRESS=<dia_chi_EventDAO>
VITE_TOKEN_ADDRESS=<dia_chi_GovernanceToken>
VITE_PINATA_JWT=<pinata_jwt>
```

### Bước 3 — Compile & test

```bash
npx hardhat compile
npx hardhat test
REPORT_GAS=true npx hardhat test    # xem báo cáo gas
npx hardhat coverage                # độ phủ test
```

### Bước 4 — Chạy local (khuyên dùng cho demo)

**Cách 1 — Chạy gộp bằng 1 lệnh duy nhất (1 terminal):**

```bash
npm run dev
```

Lệnh này sẽ tự động bật Hardhat node (`http://127.0.0.1:8545`), deploy smart contract + seed 4 đề xuất mẫu, rồi mở giao diện tại `http://localhost:5173`. Bấm `Ctrl+C` để dừng toàn bộ.

**Cách 2 — Chạy tách 3 terminal (nếu muốn xem log riêng):**

```bash
npx hardhat node                                         # terminal 1
npx hardhat run scripts/deploy.ts --network localhost    # terminal 2
cd frontend && npm run dev                               # terminal 3
```

> 💡 Kết nối MetaMask vào mạng Localhost (`RPC: http://127.0.0.1:8545`, `Chain ID: 31337`) và import 1–2 private key test từ log Hardhat node để thực hiện giao dịch. Nếu không cài ví, giao diện vẫn mở ở chế độ xem công khai.

### Bước 5 — Deploy lên Sepolia

```bash
npx hardhat run scripts/deploy.ts --network sepolia
npx hardhat verify --network sepolia <DAO_ADDRESS> <TOKEN_ADDRESS>
```

Copy địa chỉ contract vào `frontend/.env`.

### Bước 6 — Chạy giao diện

```bash
cd frontend
npm run dev
# Mở http://localhost:5173
```

---

## 9. Hướng dẫn sử dụng

1. **Kết nối ví** MetaMask (mạng Sepolia).
2. **Tham gia DAO:** bấm *Join DAO*, gửi ETH để nhận token EVT.
3. **Tạo đề xuất:** điền tên, mô tả, mục tiêu ngân sách, thời hạn gây quỹ → xác nhận giao dịch.
4. **Biểu quyết:** vào trang chi tiết đề xuất → *Đồng ý* / *Không đồng ý*.
5. **Đóng góp:** khi đề xuất ở trạng thái *Fundraising*, nhập số ETH và xác nhận.
6. **Nhận tiền (người tổ chức):** *Withdraw 70%* sau khi gây quỹ thành công.
7. **Báo cáo:** sau sự kiện, tải báo cáo lên → *Submit Report*; cộng đồng biểu quyết duyệt.
8. **Hoàn tiền:** nếu gây quỹ thất bại, nhà tài trợ bấm *Claim Refund*.

### Kịch bản demo nhanh (cho buổi bảo vệ)

| Bước | Tài khoản | Hành động |
|------|-----------|-----------|
| 1 | A, B, C | Mỗi người `joinDAO()` để nhận EVT |
| 2 | A | Tạo đề xuất *"Workshop Web3 cho sinh viên"*, goal = 1 ETH |
| 3 | B, C | Bỏ phiếu đồng ý → `finalizeVoting` |
| 4 | B, C | Đóng góp tổng 1 ETH → `finalizeFunding` |
| 5 | A | Rút 70% → tổ chức sự kiện → nộp báo cáo |
| 6 | B, C | Duyệt báo cáo → A nhận 30% còn lại |

---

## 10. Bảo mật

Các biện pháp đã áp dụng:

- **ReentrancyGuard** cho mọi hàm chuyển ETH (`claimRefund`, `withdraw*`, `finalizeReport`).
- Mẫu **Checks-Effects-Interactions** và dùng **pull payment** cho hoàn tiền.
- **Snapshot số dư (ERC20Votes)** chống thao túng phiếu bằng cách mua/chuyển token sau khi biểu quyết mở.
- Solidity ≥ 0.8 có sẵn kiểm tra tràn số.
- Kiểm soát truy cập: chỉ `organizer` được rút tiền / nộp báo cáo; mỗi địa chỉ chỉ bỏ phiếu **một lần** cho mỗi đề xuất.
- Kiểm tra bằng **Slither** và test các trường hợp biên (hết hạn, bỏ phiếu 2 lần, rút 2 lần…).

> ⚠️ Đây là sản phẩm học thuật, **chưa được audit** — không dùng với tiền thật trên mainnet.

---

## 11. Hạn chế & hướng phát triển

**Hạn chế hiện tại**
- Quyền biểu quyết theo token → có nguy cơ "cá voi" chi phối.
- Chưa xác minh được số tiền chi thực tế trong báo cáo (dựa vào sự giám sát của cộng đồng).
- Chạy trên testnet, chưa tối ưu gas cho quy mô lớn.

**Hướng phát triển**
- Dùng **quadratic voting** để giảm ảnh hưởng của cá voi.
- Thêm **nhiều mốc giải ngân** (milestone) thay vì 2 đợt cố định.
- Cơ chế **uỷ quyền biểu quyết** (delegation) và **staking người tổ chức** (cọc để chống gian lận).
- Triển khai trên **Layer 2** (Arbitrum/Optimism/Polygon) để giảm phí gas.
- Tích hợp **The Graph** để truy vấn lịch sử nhanh hơn; thêm **NFT vé/chứng nhận tham dự**.

---

## 12. Tác giả

| Họ và tên | MSSV | Phụ trách |
|-----------|------|-----------|
| _Vũ Thanh Tùng_ | _23810310048_ | Toàn bộ dự án: smart contract, kiểm thử, frontend, tích hợp IPFS, tài liệu |

**Giảng viên hướng dẫn:** _Họ tên GV_ — Trường _ĐH Điện Lực_ — Khoa _..._ — Năm học _2026–2027_

---

