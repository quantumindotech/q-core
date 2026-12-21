// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

import "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";

/**
 * @title QMC5Core — Quantum Master Cooperation (Multi-Asset Standard & MATO Engine)
 * @notice Unifies the 5 Primary Utility Coins (Kopi & Tea, Sekolah, Jamu, Music, Kuliner)
 *         around Zero-Point Cooperation (ID 0: QMC5) with inclusive entity support
 *         (Human, AI, Robotics) and automated MATO profit-sharing distribution.
 */
contract QMC5Core is ERC1155, ReentrancyGuard {
    // Asset IDs inside UNY -> QMC5
    uint256 public constant ID_QMC5_MASTER = 0; // Zero-Point Cooperation Coin
    uint256 public constant ID_KOPI_TEA    = 1; // Kopi & Tea Utility
    uint256 public constant ID_SEKOLAH     = 2; // Sekolah & Education Guarantee
    uint256 public constant ID_JAMU_CARE   = 3; // Jamu, Urut, Grooming & Meditation
    uint256 public constant ID_MUSIC       = 4; // Music & Entertainment
    uint256 public constant ID_KULINER     = 5; // Breakfast, Dinner & Culinary

    uint8 public constant DECIMALS = 8; // 8-decimal parity with UTY & BTC
    uint256 public constant BASIS_POINTS = 10_000;

    // MATO Cooperative Contribution Fee (Default: 100 bps = 1.00%)
    uint256 public matoContributionBps = 100;
    address public qstateGovernance;

    // MATO System Storage (Organic Volunteer Equity)
    struct MatoContributor {
        uint256 points;
        bool isActive;
        string roleTag; // e.g., "Core-Dev", "Barista-Node", "Teacher", "AI-Agent"
    }

    mapping(address => MatoContributor) public contributors;
    address[] public contributorList;
    uint256 public totalMatoPoints;

    // Accumulated MATO reward pool per Asset ID (0..5)
    mapping(uint256 => uint256) public matoRewardPool;

    event UtilitySettled(
        address indexed payer,
        address indexed merchant,
        uint256 indexed utilityId,
        uint256 netAmount,
        uint256 matoContribution
    );
    event MatoPointsUpdated(address indexed contributor, uint256 newPoints, string roleTag);
    event MatoDistributed(uint256 indexed utilityId, uint256 totalDistributed);
    event ConvertedToZeroPoint(address indexed account, uint256 indexed utilityId, uint256 amount);

    modifier onlyQState() {
        require(msg.sender == qstateGovernance, "QMC5: Caller is not QSTATE governance");
        _;
    }

    constructor(address _qstateGovernance, string memory _uri) ERC1155(_uri) {
        require(_qstateGovernance != address(0), "QMC5: Invalid governance address");
        qstateGovernance = _qstateGovernance;
    }

    /**
     * @dev Mint initial or treasury-backed supply for ID 0..5 (8 decimals).
     */
    function mintUtilitySupply(
        address to,
        uint256 id,
        uint256 amount
    ) external onlyQState {
        require(id <= ID_KULINER, "QMC5: Invalid utility ID (must be 0..5)");
        _mint(to, id, amount, "");
    }

    /**
     * @dev Inclusive real-world utility payment (Human, AI, or Robotics).
     *      Automatically routes a small cooperative share into the MATO pool.
     */
    function settleUtilityPayment(
        address merchant,
        uint256 utilityId,
        uint256 grossAmount
    ) external nonReentrant {
        require(utilityId >= ID_KOPI_TEA && utilityId <= ID_KULINER, "QMC5: Use utility ID 1..5");
        require(merchant != address(0), "QMC5: Invalid merchant");
        require(grossAmount > 0, "QMC5: Amount must be > 0");

        uint256 matoShare = (grossAmount * matoContributionBps) / BASIS_POINTS;
        uint256 merchantNet = grossAmount - matoShare;

        // Transfer net payment directly to service provider / merchant
        _safeTransferFrom(msg.sender, merchant, utilityId, merchantNet, "");

        // Route MATO share into the cooperative pool held by this contract
        if (matoShare > 0) {
            _safeTransferFrom(msg.sender, address(this), utilityId, matoShare, "");
            matoRewardPool[utilityId] += matoShare;
        }

        emit UtilitySettled(msg.sender, merchant, utilityId, merchantNet, matoShare);
    }

    /**
     * @dev Converts any of the 5 utility coins (ID 1..5) at 1:1 parity into
     *      Zero-Point Cooperation Coin (ID 0: QMC5) for cross-sector clearing.
     */
    function convergeToZeroPoint(uint256 utilityId, uint256 amount) external nonReentrant {
        require(utilityId >= ID_KOPI_TEA && utilityId <= ID_KULINER, "QMC5: Invalid utility ID");
        require(amount > 0, "QMC5: Amount must be > 0");

        _burn(msg.sender, utilityId, amount);
        _mint(msg.sender, ID_QMC5_MASTER, amount, "");

        emit ConvertedToZeroPoint(msg.sender, utilityId, amount);
    }

    /**
     * @dev Register or update organic volunteer / worker MATO points based on real effort.
     */
    function setMatoContributor(
        address worker,
        uint256 points,
        string calldata roleTag
    ) external onlyQState {
        require(worker != address(0), "QMC5: Invalid worker address");

        if (!contributors[worker].isActive && points > 0) {
            contributors[worker].isActive = true;
            contributorList.push(worker);
        }

        totalMatoPoints = totalMatoPoints - contributors[worker].points + points;
        contributors[worker].points = points;
        contributors[worker].roleTag = roleTag;

        emit MatoPointsUpdated(worker, points, roleTag);
    }

    /**
     * @dev Distributes accumulated MATO pool for a specific utility ID proportionally
     *      to all active organic contributors regardless of profit/loss cycles.
     */
    function distributeMatoPool(uint256 utilityId) external nonReentrant {
        require(utilityId <= ID_KULINER, "QMC5: Invalid ID");
        uint256 poolBalance = matoRewardPool[utilityId];
        require(poolBalance > 0, "QMC5: MATO pool empty");
        require(totalMatoPoints > 0, "QMC5: No active MATO points");

        matoRewardPool[utilityId] = 0;
        uint256 distributedTotal = 0;

        for (uint256 i = 0; i < contributorList.length; i++) {
            address worker = contributorList[i];
            uint256 pts = contributors[worker].points;
            if (pts > 0) {
                uint256 share = (poolBalance * pts) / totalMatoPoints;
                if (share > 0) {
                    distributedTotal += share;
                    _safeTransferFrom(address(this), worker, utilityId, share, "");
                }
            }
        }

        // Retain any dust remainder in the pool for the next cycle
        if (poolBalance > distributedTotal) {
            matoRewardPool[utilityId] += (poolBalance - distributedTotal);
        }

        emit MatoDistributed(utilityId, distributedTotal);
    }
}
