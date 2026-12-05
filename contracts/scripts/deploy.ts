/**
 * Deploy ChainBondFactory + print the address to paste into .env (FACTORY_ADDRESS).
 * Run from /contracts:  npx hardhat run scripts/deploy.ts --network sepolia
 */
import { ethers } from "hardhat";

async function main() {
  const [deployer] = await ethers.getSigners();
  console.log("Deploying with relayer:", deployer.address);

  const Factory = await ethers.getContractFactory("ChainBondFactory");
  const factory = await Factory.deploy(deployer.address);
  await factory.waitForDeployment();

  const address = await factory.getAddress();
  console.log("\nChainBondFactory deployed:", address);
  console.log("\nAdd to your .env:");
  console.log(`FACTORY_ADDRESS=${address}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
