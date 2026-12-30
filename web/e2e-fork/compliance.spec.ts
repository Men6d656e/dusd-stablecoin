import { expect, test } from "@playwright/test";
import {
  type Abi,
  decodeFunctionResult,
  encodeFunctionData,
  type Hex,
} from "viem";
import complianceJson from "../src/lib/abi/base-sepolia/CompliancePolicy.json";
import deployment from "../src/lib/deployments/base-sepolia/deployment.json";

const complianceAbi = complianceJson as Abi;
const FORK_RPC = process.env.FORK_RPC ?? "http://127.0.0.1:8545";
const ACCOUNT = deployment.deployer;
const POLICY = deployment.contracts.CompliancePolicy;

async function rpc(method: string, params: unknown[]): Promise<unknown> {
  const response = await fetch(FORK_RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
  });
  const body = await response.json();
  if (body.error) throw new Error(`${method}: ${body.error.message}`);
  return body.result;
}

async function send(from: string, to: string, data: Hex): Promise<Hex> {
  return (await rpc("eth_sendTransaction", [{ from, to, data }])) as Hex;
}

async function isAllowed(account: string): Promise<boolean> {
  const data = encodeFunctionData({
    abi: complianceAbi,
    functionName: "isAllowed",
    args: [account],
  });
  const result = (await rpc("eth_call", [
    { to: POLICY, data },
    "latest",
  ])) as Hex;
  return decodeFunctionResult({
    abi: complianceAbi,
    functionName: "isAllowed",
    data: result,
  }) as boolean;
}

let snapshotId = "";

test.beforeAll(async () => {
  await rpc("anvil_impersonateAccount", [ACCOUNT]);
  await rpc("anvil_setBalance", [ACCOUNT, "0x56BC75E2D63100000"]);
  snapshotId = (await rpc("evm_snapshot", [])) as string;
});

test.afterEach(async () => {
  await rpc("evm_revert", [snapshotId]);
  snapshotId = (await rpc("evm_snapshot", [])) as string;
});

test("look up an allowed address, then see it denied after a real block", async ({
  page,
}) => {
  expect(await isAllowed(ACCOUNT)).toBe(true);

  await page.goto("/compliance");
  await page.getByTestId("compliance-address").fill(ACCOUNT);

  await expect(page.getByTestId("compliance-verdict")).toContainText(
    /Allowed: this address can use/,
    { timeout: 45_000 },
  );
  await expect(page.getByTestId("compliance-blocked")).toHaveText("false");

  await send(
    ACCOUNT,
    POLICY,
    encodeFunctionData({
      abi: complianceAbi,
      functionName: "setBlocked",
      args: [ACCOUNT, true],
    }),
  );
  expect(await isAllowed(ACCOUNT)).toBe(false);
  await rpc("anvil_mine", ["0x1"]);

  await expect(page.getByTestId("compliance-verdict")).toContainText(
    /Denied: this address cannot use/,
    { timeout: 45_000 },
  );
  await expect(page.getByTestId("compliance-blocked")).toHaveText("true");
  await expect(page.getByTestId("compliance-reasons")).toContainText(
    /Address is blocked/,
  );
});
