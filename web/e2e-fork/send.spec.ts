import { expect, test } from "@playwright/test";
import {
  type Abi,
  decodeFunctionResult,
  encodeFunctionData,
  type Hex,
  toFunctionSelector,
} from "viem";
import complianceJson from "../src/lib/abi/base-sepolia/CompliancePolicy.json";
import dusdJson from "../src/lib/abi/base-sepolia/dUSD.json";
import controllerJson from "../src/lib/abi/base-sepolia/MintRedeemController.json";
import mockUsdcJson from "../src/lib/abi/base-sepolia/MockUSDC.json";
import deployment from "../src/lib/deployments/base-sepolia/deployment.json";
import { installInjectedProvider } from "./injected-provider";

const complianceAbi = complianceJson as Abi;
const controllerAbi = controllerJson as Abi;
const dusdAbi = dusdJson as Abi;
const mockUsdcAbi = mockUsdcJson as Abi;

const FORK_RPC = process.env.FORK_RPC ?? "http://127.0.0.1:8545";

const ACCOUNT = deployment.deployer;
const RECIPIENT = "0x1111111111111111111111111111111111111111";
const MUSDC = deployment.contracts.MockUSDC;
const DUSD = deployment.contracts.dUSD;
const VAULT = deployment.contracts.ReserveVault;
const POLICY = deployment.contracts.CompliancePolicy;
const CONTROLLER = deployment.contracts.MintRedeemController;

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

async function call(to: string, data: Hex): Promise<Hex> {
  return (await rpc("eth_call", [{ to, data }, "latest"])) as Hex;
}

async function callError(
  from: string,
  to: string,
  data: Hex,
): Promise<{ message?: string; data?: Hex } | null> {
  const response = await fetch(FORK_RPC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_call",
      params: [{ from, to, data }, "latest"],
    }),
  });
  const body = await response.json();
  return body.error ?? null;
}

async function send(from: string, to: string, data: Hex): Promise<Hex> {
  return (await rpc("eth_sendTransaction", [{ from, to, data }])) as Hex;
}

async function readBalance(token: string, abi: Abi, owner: string) {
  const data = encodeFunctionData({
    abi,
    functionName: "balanceOf",
    args: [owner],
  });
  return decodeFunctionResult({
    abi,
    functionName: "balanceOf",
    data: await call(token, data),
  }) as bigint;
}

let snapshotId = "";

test.beforeAll(async () => {
  await rpc("anvil_impersonateAccount", [ACCOUNT]);
  await rpc("anvil_setBalance", [ACCOUNT, "0x56BC75E2D63100000"]);

  // Fund the sender with 100 dUSD through the real controller, using the
  // faucet-owned MockUSDC mint so the real faucet state is untouched.
  const ownerData = encodeFunctionData({
    abi: mockUsdcAbi,
    functionName: "owner",
  });
  const owner = decodeFunctionResult({
    abi: mockUsdcAbi,
    functionName: "owner",
    data: await call(MUSDC, ownerData),
  }) as string;

  await rpc("anvil_impersonateAccount", [owner]);
  await rpc("anvil_setBalance", [owner, "0x56BC75E2D63100000"]);
  await send(
    owner,
    MUSDC,
    encodeFunctionData({
      abi: mockUsdcAbi,
      functionName: "mint",
      args: [ACCOUNT, BigInt(100_000_000)],
    }),
  );
  await send(
    ACCOUNT,
    MUSDC,
    encodeFunctionData({
      abi: mockUsdcAbi,
      functionName: "approve",
      args: [VAULT, BigInt(100_000_000)],
    }),
  );
  await send(
    ACCOUNT,
    CONTROLLER,
    encodeFunctionData({
      abi: controllerAbi,
      functionName: "mint",
      args: [BigInt(100_000_000)],
    }),
  );

  snapshotId = (await rpc("evm_snapshot", [])) as string;
});

test.afterEach(async () => {
  await rpc("evm_revert", [snapshotId]);
  snapshotId = (await rpc("evm_snapshot", [])) as string;
});

test("send 10 dUSD from the UI to an allowed recipient", async ({ page }) => {
  const senderBefore = await readBalance(DUSD, dusdAbi, ACCOUNT);
  const recipientBefore = await readBalance(DUSD, dusdAbi, RECIPIENT);

  await page.addInitScript(installInjectedProvider, {
    rpcUrl: FORK_RPC,
    account: ACCOUNT,
  });

  await page.goto("/send");
  await page.getByRole("button", { name: "Connect wallet" }).click();
  await page.getByRole("button", { name: /Fork Wallet/i }).click();

  await page.getByTestId("send-recipient").fill(RECIPIENT);
  await page.getByTestId("send-amount").fill("10");

  const action = page.getByTestId("send-action");
  await expect(action).toHaveText(/^Send 10 dUSD$/);
  await expect(action).toBeEnabled({ timeout: 45_000 });
  await action.click();

  await expect(page.locator('[data-tx-state="confirmed"]')).toBeVisible({
    timeout: 60_000,
  });
  await expect(page.getByText("View on explorer")).toBeVisible();

  expect(await readBalance(DUSD, dusdAbi, ACCOUNT)).toBe(
    senderBefore - BigInt("10000000000000000000"),
  );
  expect(await readBalance(DUSD, dusdAbi, RECIPIENT)).toBe(
    recipientBefore + BigInt("10000000000000000000"),
  );
});

test("a blocked recipient sees the policy message and the token rejects the transfer", async ({
  page,
}) => {
  await send(
    ACCOUNT,
    POLICY,
    encodeFunctionData({
      abi: complianceAbi,
      functionName: "setBlocked",
      args: [RECIPIENT, true],
    }),
  );

  const revert = await callError(
    ACCOUNT,
    DUSD,
    encodeFunctionData({
      abi: dusdAbi,
      functionName: "transfer",
      args: [RECIPIENT, BigInt("10000000000000000000")],
    }),
  );
  expect(revert?.message).toMatch(/revert/i);
  expect(revert?.data).toMatch(
    new RegExp(
      `^${toFunctionSelector("TransferNotCompliant(address,address)")}`,
      "i",
    ),
  );

  await page.addInitScript(installInjectedProvider, {
    rpcUrl: FORK_RPC,
    account: ACCOUNT,
  });

  await page.goto("/send");
  await page.getByRole("button", { name: "Connect wallet" }).click();
  await page.getByRole("button", { name: /Fork Wallet/i }).click();

  await page.getByTestId("send-recipient").fill(RECIPIENT);
  await page.getByTestId("send-amount").fill("10");

  await expect(page.getByTestId("send-policy-error")).toContainText(
    /not allowed by the compliance policy/,
    { timeout: 45_000 },
  );
  await expect(page.getByTestId("send-action")).toBeDisabled();
});
