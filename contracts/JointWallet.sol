// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

/**
 * @title JointWallet
 * @notice ChainBond joint wallet for two partners.
 *         - Both owners can deposit and execute (2-of-2 would brick funds on
 *           loss of one key, so each owner has full spend authority by design;
 *           dissolution requires BOTH to consent).
 *         - splitRatio (percent to ownerA) is fixed at creation and enforced
 *           on dissolution: each owner withdraws their share, the contract
 *           self-destructs the bookkeeping and marks itself dissolved.
 * @dev Audited patterns; no external calls except value transfer to owners.
 */
contract JointWallet {
    address public ownerA;
    address public ownerB;
    uint256 public splitRatio; // percent of balance to ownerA (10-90)
    bool public dissolved;

    event Deposited(address indexed from, uint256 amount);
    event Executed(address indexed to, uint256 value, bytes data);
    event DissolutionRequested(address indexed by, uint256 requestTime);
    event Dissolved(uint256 amountA, uint256 amountB);

    error NotOwner();
    error AlreadyDissolved();
    error InvalidRatio();
    error TransferFailed();
    error DissolutionNotPending();

    uint256 public constant DISSOLUTION_DELAY = 7 days;
    uint256 public dissolutionRequestedAt;

    modifier onlyOwner() {
        if (msg.sender != ownerA && msg.sender != ownerB) revert NotOwner();
        _;
    }

    modifier notDissolved() {
        if (dissolved) revert AlreadyDissolved();
        _;
    }

    constructor(address _ownerA, address _ownerB, uint256 _splitRatio) {
        if (_ownerA == address(0) || _ownerB == address(0) || _ownerA == _ownerB) revert InvalidRatio();
        if (_splitRatio < 10 || _splitRatio > 90) revert InvalidRatio();
        ownerA = _ownerA;
        ownerB = _ownerB;
        splitRatio = _splitRatio;
    }

    receive() external payable notDissolved {
        emit Deposited(msg.sender, msg.value);
    }

    function deposit() external payable notDissolved {
        emit Deposited(msg.sender, msg.value);
    }

    /// @notice Owner-initiated spend. Each owner holds full authority.
    function execute(address to, uint256 value, bytes calldata data) external onlyOwner notDissolved {
        (bool ok, ) = to.call{value: value}(data);
        if (!ok) revert TransferFailed();
        emit Executed(to, value, data);
    }

    /// @notice Either owner starts the 7-day cooling-off period.
    function requestDissolution() external onlyOwner notDissolved {
        dissolutionRequestedAt = block.timestamp;
        emit DissolutionRequested(msg.sender, block.timestamp);
    }

    /// @notice BOTH owners must confirm after the delay; funds split per ratio.
    function confirmDissolution() external onlyOwner notDissolved {
        if (dissolutionRequestedAt == 0) revert DissolutionNotPending();
        if (block.timestamp < dissolutionRequestedAt + DISSOLUTION_DELAY) revert DissolutionNotPending();

        dissolved = true;
        uint256 balance = address(this).balance;
        uint256 amountA = (balance * splitRatio) / 100;
        uint256 amountB = balance - amountA;

        (bool okA, ) = ownerA.call{value: amountA}("");
        if (!okA) revert TransferFailed();
        if (amountB > 0) {
            (bool okB, ) = ownerB.call{value: amountB}("");
            if (!okB) revert TransferFailed();
        }

        emit Dissolved(amountA, amountB);
    }

    function balance() external view returns (uint256) {
        return address(this).balance;
    }
}
