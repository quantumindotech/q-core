// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;
import "@openzeppelin/contracts/token/ERC1155/ERC1155.sol";
import "@openzeppelin/contracts/utils/ReentrancyGuard.sol";
contract QMC6Core is ERC1155, ReentrancyGuard {
    uint256 public constant ID_QMC_MASTER = 0;
    uint256 public constant ID_KOPI = 1;
    uint256 public constant ID_EDU = 2;
    uint256 public constant ID_JAMU = 3;
    uint256 public constant ID_ART = 4;
    uint256 public constant ID_FOOD = 5;
    uint8 public constant DECIMALS = 8;
    uint256 public constant MAX_QMC_ZETA_CAP = 16_449_340_700 * 10**8;
    uint256 public constant FEE_DENOMINATOR = 1_000_000;
    uint256 public constant UTILITY_CLEARING_FEE_PPM = 360;
    uint256 public constant MIN_MICRO_TX_UNITS = 50_000;
    uint256 public constant TESLA_DIVISOR = 18;
    uint256 public constant ACC_PRECISION = 1e18;
    mapping(uint256 => uint256) public lockedUtilityReserve;
    uint256 public totalBackedQMCSupply;
    mapping(uint256 => uint256) public pillar6CultureAndUtilityReserve;
    mapping(uint256 => uint256) public pillar9SovereignTreasuryReserve;
    uint256 public totalMatoPoints;
    mapping(address => uint256) public contributorPoints;
    mapping(uint256 => uint256) public accVolunteerRewardPerPoint;
    mapping(uint256 => uint256) public undistributedVolunteerDust;
    mapping(address => mapping(uint256 => uint256)) public userRewardDebt;
    address public qstateGovernance;
    uint256 public constant TIMELOCK_DELAY = 2 days;
    mapping(bytes32 => uint256) public queuedActions;
    event UtilityMinted(address indexed to, uint256 indexed utilityId, uint256 amount);
    event UtilitySettled(address indexed payer, address indexed merchant, uint256 indexed utilityId, uint256 netAmount, uint256 protocolFee);
    event ConvertedToQMC(address indexed account, uint256 indexed utilityId, uint256 amount);
    event RedeemedFromQMC(address indexed account, uint256 indexed targetUtilityId, uint256 amount);
    event MatoContributorUpdated(address indexed worker, uint256 newPoints);
    event MatoRewardClaimed(address indexed worker, uint256 indexed utilityId, uint256 payout);
    event ActionQueued(bytes32 indexed actionId, uint256 executeAfter);
    modifier onlyQState() { require(msg.sender == qstateGovernance, "QMC6: Caller is not QSTATE"); _; }
    constructor(address _qstateGovernance, string memory _uri) ERC1155(_uri) {
        require(_qstateGovernance != address(0), "QMC6: Invalid governance");
        qstateGovernance = _qstateGovernance;
    }
    function mintNativeUtility(address to, uint256 utilityId, uint256 amount) external onlyQState {
        require(utilityId >= ID_KOPI && utilityId <= ID_FOOD, "QMC6: ID 0 cannot be minted unbacked");
        require(amount > 0, "QMC6: Amount must be > 0");
        _mint(to, utilityId, amount, "");
        emit UtilityMinted(to, utilityId, amount);
    }
    function settleUtilityPayment(address merchant, uint256 utilityId, uint256 grossAmount) external nonReentrant {
        require(utilityId >= ID_KOPI && utilityId <= ID_FOOD, "QMC6: Use utility ID 1..5");
        require(merchant != address(0), "QMC6: Invalid merchant");
        require(grossAmount >= MIN_MICRO_TX_UNITS, "QMC6: Below 0.00050000 micro-tx minimum");
        uint256 totalFee = (grossAmount * UTILITY_CLEARING_FEE_PPM) / FEE_DENOMINATOR;
        uint256 merchantNet = grossAmount - totalFee;
        _safeTransferFrom(msg.sender, merchant, utilityId, merchantNet, "");
        if (totalFee > 0) {
            _safeTransferFrom(msg.sender, address(this), utilityId, totalFee, "");
            uint256 harmonicUnit = totalFee / TESLA_DIVISOR;
            uint256 pillar3Volunteer = harmonicUnit * 3;
            uint256 pillar6Culture = harmonicUnit * 6;
            uint256 pillar9Treasury = harmonicUnit * 9;
            uint256 harmonicDust = totalFee - (pillar3Volunteer + pillar6Culture + pillar9Treasury);
            pillar6CultureAndUtilityReserve[utilityId] += pillar6Culture;
            pillar9SovereignTreasuryReserve[utilityId] += (pillar9Treasury + harmonicDust);
            if (totalMatoPoints > 0 && pillar3Volunteer > 0) {
                uint256 distributable = pillar3Volunteer + undistributedVolunteerDust[utilityId];
                uint256 deltaPerPoint = (distributable * ACC_PRECISION) / totalMatoPoints;
                uint256 accounted = (deltaPerPoint * totalMatoPoints) / ACC_PRECISION;
                accVolunteerRewardPerPoint[utilityId] += deltaPerPoint;
                undistributedVolunteerDust[utilityId] = distributable - accounted;
            } else {
                undistributedVolunteerDust[utilityId] += pillar3Volunteer;
            }
        }
        emit UtilitySettled(msg.sender, merchant, utilityId, merchantNet, totalFee);
    }
    function convergeToZeroPoint(uint256 utilityId, uint256 amount) external nonReentrant {
        require(utilityId >= ID_KOPI && utilityId <= ID_FOOD, "QMC6: Invalid utility ID");
        require(amount > 0, "QMC6: Amount must be > 0");
        require(totalBackedQMCSupply + amount <= MAX_QMC_ZETA_CAP, "QMC6: Exceeds Zeta backing cap");
        _safeTransferFrom(msg.sender, address(this), utilityId, amount, "");
        lockedUtilityReserve[utilityId] += amount;
        totalBackedQMCSupply += amount;
        _mint(msg.sender, ID_QMC_MASTER, amount, "");
        emit ConvertedToQMC(msg.sender, utilityId, amount);
    }
    function redeemFromZeroPoint(uint256 targetUtilityId, uint256 amount) external nonReentrant {
        require(targetUtilityId >= ID_KOPI && targetUtilityId <= ID_FOOD, "QMC6: Invalid utility ID");
        require(amount > 0, "QMC6: Amount must be > 0");
        require(lockedUtilityReserve[targetUtilityId] >= amount, "QMC6: Insufficient locked reserve");
        _burn(msg.sender, ID_QMC_MASTER, amount);
        totalBackedQMCSupply -= amount;
        lockedUtilityReserve[targetUtilityId] -= amount;
        _safeTransferFrom(address(this), msg.sender, targetUtilityId, amount, "");
        emit RedeemedFromQMC(msg.sender, targetUtilityId, amount);
    }
    function queueGovernanceAction(bytes32 actionId) external onlyQState {
        uint256 executeAfter = block.timestamp + TIMELOCK_DELAY;
        queuedActions[actionId] = executeAfter;
        emit ActionQueued(actionId, executeAfter);
    }
    function executeSetMatoContributor(address worker, uint256 newPoints) external onlyQState {
        bytes32 actionId = keccak256(abi.encodePacked("SET_MATO", worker, newPoints));
        uint256 readyAt = queuedActions[actionId];
        require(readyAt != 0 && block.timestamp >= readyAt, "QMC6: Timelock not satisfied");
        delete queuedActions[actionId];
        uint256 oldPoints = contributorPoints[worker];
        for (uint256 id = ID_KOPI; id <= ID_FOOD; id++) {
            if (oldPoints > 0) {
                uint256 pending = ((oldPoints * accVolunteerRewardPerPoint[id]) / ACC_PRECISION) - userRewardDebt[worker][id];
                if (pending > 0) {
                    _safeTransferFrom(address(this), worker, id, pending, "");
                    emit MatoRewardClaimed(worker, id, pending);
                }
            }
            userRewardDebt[worker][id] = (newPoints * accVolunteerRewardPerPoint[id]) / ACC_PRECISION;
        }
        totalMatoPoints = totalMatoPoints - oldPoints + newPoints;
        contributorPoints[worker] = newPoints;
        emit MatoContributorUpdated(worker, newPoints);
    }
    function claimMatoReward(uint256 utilityId) external nonReentrant {
        require(utilityId >= ID_KOPI && utilityId <= ID_FOOD, "QMC6: Invalid utility ID");
        uint256 pts = contributorPoints[msg.sender];
        require(pts > 0, "QMC6: No active MATO points");
        uint256 accumulated = (pts * accVolunteerRewardPerPoint[utilityId]) / ACC_PRECISION;
        uint256 pending = accumulated - userRewardDebt[msg.sender][utilityId];
        require(pending > 0, "QMC6: Nothing to claim");
        userRewardDebt[msg.sender][utilityId] = accumulated;
        _safeTransferFrom(address(this), msg.sender, utilityId, pending, "");
        emit MatoRewardClaimed(msg.sender, utilityId, pending);
    }
    function onERC1155Received(address, address, uint256, uint256, bytes memory) public pure returns (bytes4) { return 0xf23a6e61; }
    function onERC1155BatchReceived(address, address, uint256[] memory, uint256[] memory, bytes memory) public pure returns (bytes4) { return 0xbc197c81; }
}
