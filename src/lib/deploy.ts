/**
 * Joint wallet deployment service.
 *
 * PRODUCTION PATH (all three envs set):
 *   RPC_PROVIDER_URL + DEPLOYER_PRIVATE_KEY + FACTORY_ADDRESS
 *   -> relayer sends createJoint() on the ChainBondFactory, waits for
 *      the receipt and reads the deployed JointWallet address from the
 *      JointCreated event.
 *
 * DEMO PATH (any env missing):
 *   -> deterministic pseudo-address (keccak of participants + timestamp),
 *      flagged demo=true, clearly shown in the UI as "Testnet mode".
 *      NEVER pretend demo addresses hold funds.
 */
import { Wallet, JsonRpcProvider, Contract, keccak256, AbiCoder, toBeHex } from "ethers";
import { FACTORY_ABI } from "./jointwallet-abi";

export interface DeployResult {
  address: string;
  txHash: string | null;
  demo: boolean;
}

export function deployConfigured(): boolean {
  return !!(
    process.env.RPC_PROVIDER_URL &&
    process.env.DEPLOYER_PRIVATE_KEY &&
    process.env.FACTORY_ADDRESS
  );
}

export async function deployJointWallet(
  ownerA: string,
  ownerB: string,
  splitRatio: number
): Promise<DeployResult> {
  if (!deployConfigured()) {
    const seed = keccak256(
      AbiCoder.defaultAbiCoder().encode(
        ["address", "address", "uint256", "uint256"],
        [ownerA, ownerB, splitRatio, Date.now()]
      )
    );
    return { address: seed.slice(0, 42), txHash: null, demo: true };
  }

  const provider = new JsonRpcProvider(process.env.RPC_PROVIDER_URL);
  const relayer = new Wallet(process.env.DEPLOYER_PRIVATE_KEY as string, provider);
  const factory = new Contract(process.env.FACTORY_ADDRESS as string, FACTORY_ABI, relayer);

  const tx = await factory.createJoint(ownerA, ownerB, toBeHex(splitRatio), { gasLimit: 1_500_000 });
  const receipt = await tx.wait();

  const event = receipt.logs
    .map((log: { topics: string[]; data: string }) => {
      try {
        return factory.interface.parseLog({ topics: log.topics as string[], data: log.data });
      } catch {
        return null;
      }
    })
    .find((p: { name: string } | null) => p?.name === "JointCreated");

  const jointAddress = event?.args?.jointWallet as string | undefined;
  if (!jointAddress) throw new Error("JointCreated event not found in receipt");

  return { address: jointAddress, txHash: receipt.hash, demo: false };
}
