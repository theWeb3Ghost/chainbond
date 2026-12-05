// Minimal ABI for the ChainBondFactory + JointWallet contracts
// (source of truth: /contracts/*.sol - keep in sync).
export const FACTORY_ABI = [
  "function createJoint(address ownerA, address ownerB, uint256 splitRatio) external returns (address)",
  "event JointCreated(address indexed jointWallet, address indexed ownerA, address indexed ownerB, uint256 splitRatio)",
];

export const JOINT_WALLET_ABI = [
  "function ownerA() external view returns (address)",
  "function ownerB() external view returns (address)",
  "function splitRatio() external view returns (uint256)",
  "function deposit() external payable",
  "function execute(address to, uint256 value, bytes data) external",
  "function requestDissolution() external",
  "function confirmDissolution() external",
  "event Deposited(address indexed from, uint256 amount)",
  "function balance() external view returns (uint256)",
];
