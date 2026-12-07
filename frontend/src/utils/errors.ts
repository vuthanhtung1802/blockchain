/**
 * Chuyển đổi lỗi kỹ thuật từ ethers.js / MetaMask / Smart Contract
 * thành thông báo dễ hiểu và hướng dẫn xử lý cho người dùng cuối.
 */
export function formatWeb3Error(err: any): string {
  if (!err) return "Đã xảy ra lỗi không xác định.";

  if (err.code === "ACTION_REJECTED" || err.code === 4001 || err?.info?.error?.code === 4001) {
    return "Bạn đã hủy xác nhận giao dịch trên ví.";
  }

  const raw = [err.reason, err.shortMessage, err.message, err?.data?.message]
    .filter(Boolean)
    .join(" ");

  if (raw.includes("No voting weight at snapshot block")) {
    return "Ví của bạn chưa có token EVT tại thời điểm chốt (snapshot) của đề xuất này. Chỉ số dư EVT sở hữu trước khi đề xuất được tạo mới có hiệu lực biểu quyết.";
  }
  if (raw.includes("Already voted on report")) {
    return "Ví này đã bỏ phiếu cho báo cáo nghiệm thu này rồi.";
  }
  if (raw.includes("Already voted")) {
    return "Ví này đã bỏ phiếu cho đề xuất này rồi.";
  }
  if (raw.includes("Voting has ended")) {
    return "Thời hạn biểu quyết đã kết thúc. Hãy bấm 'Chốt kết quả biểu quyết' để chuyển bước.";
  }
  if (raw.includes("Voting duration has not ended")) {
    return "Thời gian biểu quyết vẫn đang diễn ra, chưa thể chốt kết quả.";
  }
  if (raw.includes("Insufficient tokens to propose")) {
    return "Cần tối thiểu 100 EVT để tạo đề xuất mới. Hãy nhận thêm EVT trước khi gửi.";
  }
  if (raw.includes("Funding duration has ended")) {
    return "Thời hạn gây quỹ đã kết thúc.";
  }
  if (raw.includes("Funding deadline not reached yet")) {
    return "Sự kiện chưa đạt mục tiêu và vẫn còn trong hạn gây quỹ.";
  }
  if (raw.includes("Only organizer can withdraw")) {
    return "Chỉ địa chỉ người tổ chức đề xuất mới có quyền rút quỹ đợt 1.";
  }
  if (raw.includes("Only organizer can submit report")) {
    return "Chỉ địa chỉ người tổ chức đề xuất mới có quyền nộp báo cáo nghiệm thu.";
  }
  if (raw.includes("Report voting has ended")) {
    return "Thời hạn biểu quyết báo cáo đã kết thúc. Hãy bấm 'Chốt duyệt báo cáo'.";
  }
  if (raw.includes("Report voting has not ended")) {
    return "Thời gian biểu quyết báo cáo vẫn chưa kết thúc.";
  }
  if (raw.includes("No contribution to refund")) {
    return "Ví hiện tại không có khoản đóng góp nào cần hoàn lại cho sự kiện này.";
  }
  if (raw.includes("Already claimed disputed refund")) {
    return "Bạn đã rút khoản hoàn tiền 30% cho sự kiện này rồi.";
  }
  if (raw.includes("insufficient funds")) {
    return "Số dư ETH trong ví không đủ để thanh toán số tiền và phí gas.";
  }
  if (raw.includes("could not decode result data") || raw.includes("BAD_DATA")) {
    return "Chưa tìm thấy smart contract trên node hiện tại. Nếu bạn vừa mở lại Hardhat node, hãy chạy lệnh: npx hardhat run scripts/deploy.ts --network localhost rồi bấm Thử lại.";
  }
  if (raw.includes("Failed to fetch") || raw.includes("network") || raw.includes("ECONNREFUSED")) {
    return "Không kết nối được tới node blockchain. Hãy kiểm tra Hardhat node hoặc kết nối mạng.";
  }

  return err.reason || err.shortMessage || err.message || "Giao dịch không thành công.";
}
