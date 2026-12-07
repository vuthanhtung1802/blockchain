// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {ERC20} from "@openzeppelin/contracts/token/ERC20/ERC20.sol";
import {ERC20Votes} from "@openzeppelin/contracts/token/ERC20/extensions/ERC20Votes.sol";
import {EIP712} from "@openzeppelin/contracts/utils/cryptography/EIP712.sol";
import {Ownable} from "@openzeppelin/contracts/access/Ownable.sol";

/**
 * @title GovernanceToken (EVT)
 * @dev Token quản trị chuẩn ERC20Votes cho EventDAO.
 * Hỗ trợ snapshot số dư (checkpoints) để biểu quyết on-chain.
 */
contract GovernanceToken is ERC20, ERC20Votes, Ownable {
    // 1 ETH = 1000 EVT
    uint256 public constant RATE = 1000;

    // Địa chỉ DAO nhận quỹ dự trữ
    address public dao;

    event JoinedDAO(address indexed member, uint256 ethAmount, uint256 tokenAmount);
    event DAOSet(address indexed newDao);

    constructor(address initialOwner)
        ERC20("Event Governance Token", "EVT")
        EIP712("Event Governance Token", "1")
        Ownable(initialOwner)
    {}

    /**
     * @notice Thiết lập địa chỉ EventDAO để chuyển tiếp ETH khi người dùng mua token
     * @param _dao Địa chỉ hợp đồng EventDAO
     */
    function setDAO(address _dao) external onlyOwner {
        require(_dao != address(0), "Invalid DAO address");
        dao = _dao;
        emit DAOSet(_dao);
    }

    /**
     * @notice Tham gia DAO bằng cách nộp ETH để đổi lấy token EVT (tỉ giá 1 ETH = 1000 EVT)
     */
    function joinDAO() external payable {
        require(msg.value > 0, "Must send ETH");
        uint256 tokenAmount = msg.value * RATE;

        _mint(msg.sender, tokenAmount);

        // Tự động ủy quyền cho chính mình nếu chưa ủy quyền ai để kích hoạt voting checkpoints
        if (delegates(msg.sender) == address(0)) {
            _delegate(msg.sender, msg.sender);
        }

        // Chuyển ETH vào quỹ DAO nếu địa chỉ DAO đã được cấu hình
        if (dao != address(0)) {
            (bool success, ) = dao.call{value: msg.value}("");
            require(success, "ETH transfer to DAO failed");
        }

        emit JoinedDAO(msg.sender, msg.value, tokenAmount);
    }

    /**
     * @notice Cho phép DAO hoặc Owner rút ETH dự phòng (nếu còn giữ trong contract)
     */
    function withdrawTreasury(address payable recipient, uint256 amount) external onlyOwner {
        require(recipient != address(0), "Invalid recipient");
        require(amount <= address(this).balance, "Insufficient balance");
        (bool success, ) = recipient.call{value: amount}("");
        require(success, "Withdraw failed");
    }

    // Các hàm override bắt buộc cho OpenZeppelin v5 ERC20Votes
    function _update(address from, address to, uint256 value) internal override(ERC20, ERC20Votes) {
        super._update(from, to, value);
    }
}
