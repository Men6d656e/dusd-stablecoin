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
import vaultJson from "../src/lib/abi/base-sepolia/ReserveVault.json";
import deployment from "../src/lib/deployments/base-sepolia/deployment.json";
import { installInjectedProvider } from "./injected-provider";

const complianceAbi = complianceJson as Abi;
const controllerAbi = controllerJson as Abi;
const dusdAbi = dusdJson as Abi;
const mockUsdcAbi = mockUsdcJson as Abi;
const vaultAbi = vaultJson as Abi;

const FORK_RPC = process.env.FORK_RPC ?? "http://127.0.0.1:8545";

const ACCOUNT = deployment.deployer;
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

async function readDeposits(owner: string): Promise<bigint> {
  const data = encodeFunctionData({
    abi: vaultAbi,
    functionName: "deposits",
    args: [owner],
  });
  return decodeFunctionResult({
    abi: vaultAbi,
    functionName: "deposits",
    data: await call(VAULT, data),
  }) as bigint;
}

async function readDusdAllowance(owner: string, spender: string) {
  const data = encodeFunctionData({
    abi: dusdAbi,
    functionName: "allowance",
    args: [owner, spender],
  });
  return decodeFunctionResult({
    abi: dusdAbi,
    functionName: "allowance",
    data: await call(DUSD, data),
  }) as bigint;
}

let snapshotId = "";

test.beforeAll(async () => {
  await rpc("anvil_impersonateAccount", [ACCOUNT]);
  await rpc("anvil_setBalance", [ACCOUNT, "0x56BC75E2D63100000"]);

  // Fund the account deterministically by impersonating MockUSDC's owner (the
  // faucet contract), then mint 100 dUSD through the real controller so the
  // UI has dUSD to redeem.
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
      args: [ACCOUNT, BigInt(150_000_000)],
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

  // The test asserts the two-step flow, so start from a clean dUSD allowance.
  if ((await readDusdAllowance(ACCOUNT, CONTROLLER)) > BigInt(0)) {
    await send(
      ACCOUNT,
      DUSD,
      encodeFunctionData({
        abi: dusdAbi,
        functionName: "approve",
        args: [CONTROLLER, BigInt(0)],
      }),
    );
  }

  snapshotId = (await rpc("evm_snapshot", [])) as string;
});

test.afterEach(async () => {
  await rpc("evm_revert", [snapshotId]);
  snapshotId = (await rpc("evm_snapshot", [])) as string;
});

test("approve the controller, then redeem 100 dUSD from the UI", async ({
  page,
}) => {
  const musdcBefore = await readBalance(MUSDC, mockUsdcAbi, ACCOUNT);
  const dusdBefore = await readBalance(DUSD, dusdAbi, ACCOUNT);
  const depositsBefore = await readDeposits(ACCOUNT);
  expect(await readDusdAllowance(ACCOUNT, CONTROLLER)).toBe(BigInt(0));

  await page.addInitScript(installInjectedProvider, {
    rpcUrl: FORK_RPC,
    account: ACCOUNT,
  });

  await page.goto("/redeem");
  await page.getByRole("button", { name: "Connect wallet" }).click();
  await page.getByRole("button", { name: /Fork Wallet/i }).click();

  const action = page.getByTestId("redeem-action");
  await page.getByTestId("redeem-amount").fill("100");

  await expect(action).toHaveText(/^Approve 100 dUSD$/);
  await expect(action).toBeEnabled({ timeout: 45_000 });
  await action.click();

  await expect(action).toHaveText(/^Redeem 100 dUSD$/, { timeout: 60_000 });
  await expect(action).toBeEnabled();
  await action.click();

  await expect(page.locator('[data-tx-state="confirmed"]')).toHaveCount(2, {
    timeout: 60_000,
  });
  await expect(
    page.getByText("Redeemed for 100.00 mUSDC. dUSD was burned."),
  ).toBeVisible();
  await expect(page.getByText("View on explorer")).toHaveCount(2);

  expect(await readBalance(DUSD, dusdAbi, ACCOUNT)).toBe(
    dusdBefore - BigInt("100000000000000000000"),
  );
  expect(await readBalance(MUSDC, mockUsdcAbi, ACCOUNT)).toBe(
    musdcBefore + BigInt(100_000_000),
  );
  expect(await readDeposits(ACCOUNT)).toBe(
    depositsBefore - BigInt(100_000_000),
  );

  // Allowance is consumed by burnFrom.
  expect(await readDusdAllowance(ACCOUNT, CONTROLLER)).toBe(BigInt(0));
});

test("dust is rejected and a blocked address sees the policy message", async ({
  page,
}) => {
  await page.addInitScript(installInjectedProvider, {
    rpcUrl: FORK_RPC,
    account: ACCOUNT,
  });

  await page.goto("/redeem");
  await page.getByRole("button", { name: "Connect wallet" }).click();
  await page.getByRole("button", { name: /Fork Wallet/i }).click();

  const action = page.getByTestId("redeem-action");
  await page.getByTestId("redeem-amount").fill("0.0000005");
  await expect(action).toHaveText(/^Amount has dust$/);
  await expect(action).toBeDisabled();

  // Block the account for this snapshot, then check the UI and the chain.
  await send(
    ACCOUNT,
    POLICY,
    encodeFunctionData({
      abi: complianceAbi,
      functionName: "setBlocked",
      args: [ACCOUNT, true],
    }),
  );

  const revert = await callError(
    ACCOUNT,
    CONTROLLER,
    encodeFunctionData({
      abi: controllerAbi,
      functionName: "redeem",
      args: [BigInt("100000000000000000000")],
    }),
  );
  expect(revert?.message).toMatch(/revert/i);
  expect(revert?.data).toMatch(
    new RegExp(`^${toFunctionSelector("NotCompliant(address)")}`, "i"),
  );

  await page.getByTestId("redeem-amount").fill("100");
  await expect(page.getByTestId("redeem-policy-error")).toContainText(
    /not allowed by the compliance policy/,
    { timeout: 45_000 },
  );
  await expect(page.getByTestId("redeem-action")).toBeDisabled();
});
