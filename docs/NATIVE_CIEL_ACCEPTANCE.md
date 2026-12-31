# Read-only native C-IEL acceptance on Sepolia

**Live checkpoint verified. Native round trip pending.** On 31 December 2026,
PublicNode and Tenderly returned the same [checkpoint and replay](../evidence/ciel/sepolia-12448781.json)
at [block 12448781](https://sepolia.etherscan.io/block/12448781) (11:26:12 UTC).
This is a historical observation. It says nothing about later blocks.

| Observation | Result at the checkpoint |
| --- | --- |
| [PR #3 ordinary transfer](https://sepolia.etherscan.io/tx/0x1f1cc5eae6d3a466a86662c22eb93ee6555c57b669c981ffd5a4a82117833d4f) | Successful 1 tEQL7 Transfer at canonical block 12444911, below both finalized tips |
| Native sequence, entropy, total claims, escrow and surplus | All zero |
| Receipt head | 32 zero bytes |
| Native claim balances and next nonces for the two PR #3 addresses | All zero |
| Native transfer certificates | None observed. No live positive send or withdrawal evidence |

The two token holders have distinct ERC-20 and vault balances. The first
ordinary transfer contributes zero receipts. The validator never substitutes
that event, token supply, or a successful deployment for a settlement.

## Reproduce the checks

From the repository root with Node 20 or newer, start without wallet credentials.
The local replay only requires Node. Use a trusted copy of the expected digest.

```sh
node scripts/ciel_replay.js evidence/ciel/sepolia-12448781.json ac6f55d7fb028aba1728a30534d02fd89cc662539ac690ac6c48dc02921eb99e
```

A successful consistency check of this historical file returns **2** because
the native path is incomplete. Run the offline tests separately. They compile
the ABI, then encode and decode synthetic events without deploying a contract.

```sh
npm ci --ignore-scripts --no-audit --no-fund
npx --no-install hardhat compile
node --test checks/ciel.test.cjs
```

To re-read the same finalized block from two HTTPS services with historical
state access, use a new output path. Omit the final height to choose the
lower of their two current finalized tips. Reduce CIEL_SPAN if required by
a provider. Neither endpoint needs an account or signer.

```sh
CIEL_RPC=https://ethereum-sepolia-rpc.publicnode.com \
CIEL_WITNESS=https://sepolia.gateway.tenderly.co CIEL_SPAN=1300 \
node scripts/ciel_acceptance.js fresh.json 12448781
# For this historical run, expect exit 2. Compare the bytes separately.
cmp fresh.json evidence/ciel/sepolia-12448781.json
```

| Exit | Meaning |
| --- | --- |
| 0 | The replay includes an ordered equal-amount deposit by A, certified send A to B, then withdrawal by B. |
| 2 | Valid replay with no such witness. The separate nativeSends count may be positive. |
| 1 | Missing access, conflicting data, invalid evidence or another error. A failed live read is marked LIVE_UNVERIFIED. |

The equal-amount sequence is a reproducible product test for PR #3. Partial
transfers can still be valid contract operations. The witness records receipt
indices and event order. It cannot trace particular fungible units or prove
that participants intended a shared test.

## What is checked

- The [snapshot reader](../scripts/ciel_snapshot.js) retains its original
  four arguments and snapshot shape. The [live command](../scripts/ciel_acceptance.js)
  calls it twice with fixed chain 11155111, addresses and deployment heights.
  Each reader checks the compiled runtimes, token binding, symbol, decimals,
  finalized height and canonical block hash before and after state reads.
  All state reads use that block number. The two normalized histories,
  account states, checkpoint and ordinary receipt summary must agree.
- [Replay](../scripts/ciel_replay.js) starts at zero. For receipt i, increment
  only the actor's next nonce, advance entropy by 1 + floor(sqrt(amount)),
  and apply the contract's exact unsigned base-unit deltas. Send requires
  matching sender and recipient prebalances and previous head. A receive
  alone never increments the recipient's nonce.
- Each send requires an adjacent certificate from the same vault, block,
  transaction and index. The SHA-256 input uses the exact static ABI word
  order in [the contract](../contracts/IELCielSettlementTest.sol), with
  domain SHA-256 of the UTF-8 string `IEL-EQL-CIEL-SETTLEMENT-v2`.
  The recomputed certificate must equal both event certificate and receipt
  evidence. Recompute every new head, including deposits and withdrawals.
- Start token history at block 12444731 and vault history at 12444777.
  Each deposit and withdrawal must have the matching immediately preceding
  tEQL7 Transfer. Internal sends preserve total claims. Unmatched inflows
  are surplus, unmatched outflows fail. Thus the sum of claims equals
  deposits minus withdrawals, and vault balance equals claims plus surplus.
  Compare all touched balances, nonces, entropy, sequence and final head to
  the checkpoint. The PR #3 parties are read even with no native activity.

Two provider observations depend on the chosen RPCs. Distinct hostnames do
not guarantee independent infrastructure. No consensus light client or
state proof is included. The offline file digest binds the normalized report,
including the separate ordinary summary. It cannot establish finality,
authenticate the source of an evidence hash or prove a live event on its own.
The synthetic vectors in [the tests](../checks/ciel.test.cjs) never count
as live evidence. No contract, policy or historical deployment is changed.
