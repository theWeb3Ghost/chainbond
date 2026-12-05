// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import "./JointWallet.sol";

/**
 * @title ChainBondFactory
 * @notice Deploys JointWallet contracts cheaply (CREATE2-friendly, event
 *         indexed so the ChainBond backend can read the new address from
 *         the transaction receipt).
 */
contract ChainBondFactory {
    event JointCreated(
        address indexed jointWallet,
        address indexed ownerA,
        address indexed ownerB,
        uint256 splitRatio
    );

    address public immutable backendRelayer;

    error OnlyRelayer();

    constructor(address _backendRelayer) {
        require(_backendRelayer != address(0), "relayer required");
        backendRelayer = _backendRelayer;
    }

    /**
     * @notice Called by the ChainBond server relayer after plan verification.
     * @param ownerA First partner wallet
     * @param ownerB Second partner wallet
     * @param splitRatio percent to ownerA (10-90)
     */
    function createJoint(address ownerA, address ownerB, uint256 splitRatio) external returns (address) {
        if (msg.sender != backendRelayer) revert OnlyRelayer();

        JointWallet joint = new JointWallet(ownerA, ownerB, splitRatio);
        emit JointCreated(address(joint), ownerA, ownerB, splitRatio);
        return address(joint);
    }
}
