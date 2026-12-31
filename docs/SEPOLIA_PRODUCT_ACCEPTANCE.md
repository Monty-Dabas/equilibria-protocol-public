# Sepolia product acceptance and production release gates

31 December 2026 IST — separate from the frozen v0.7 deployment. No mainnet
deployment, new mint, wallet signature or real ETH expenditure is enabled here.

## Current public evidence

[Later read-only replay at finalized block 12448781](NATIVE_CIEL_ACCEPTANCE.md)
confirmed the ordinary transfer below the finalized tip. Native receipt count
was zero. The earlier confirmation counts below describe the original review.

- [Token tracker](https://sepolia.etherscan.io/token/0x177d03a42a143bd4174998f2498401966041a412):
  indexed initial mint 1,000 tEQL7 and two holders after the first transfer.
- [First holder-to-holder transfer](https://sepolia.etherscan.io/tx/0x1f1cc5eae6d3a466a86662c22eb93ee6555c57b669c981ffd5a4a82117833d4f):
  success, 1 tEQL7 from `0x27705dcD4FC493Db163977bdD6b18080ed858e00`
  to `0x242e2C2A02877C0cB8F1206ED4fA7781fE162532`, block 12444911,
  30 December 2026 20:23:36 UTC (31 December 01:53:36 IST). Explorer showed
  three confirmations at observation, not finalized. Fee 0.000211464105591024
  SepETH, native value zero. Indexed mint/transfer events imply 999 and 1 tEQL7;
  total supply unchanged. Ordinary ERC-20 transfer, not a native C-IEL receipt.
- [Settlement deployment](https://sepolia.etherscan.io/tx/0xb727efeb97de7d876efab48d8d6700ff17fb14411b8be40cf154dafba3dbc124):
  successful creation; 30 confirmations at review, marked safe by the explorer.
  This is a point-in-time observation, not a proof of finality.
- [Token source tab](https://sepolia.etherscan.io/address/0x177d03a42a143bd4174998f2498401966041a412#code):
  source publication still pending at review. Deployment-side runtime verification
  and explorer source verification are distinct.

## Exact explorer source package

The archived deployment package identifies source commit
`b92885ed4ed4fdfd5a18dcd93d9339f173755983`, solc 0.8.26
(commit 8a97fa7a), and original creation bytes plus encoded constructor
parameters. The three v0.7 Solidity blobs and Hardhat config match that commit.

From this checkout:

```sh
npm ci
npx hardhat run scripts/prepare_sepolia_source_verify.js --network hardhat
```

The script rejects any discrepancy with both archived full deployment
payload SHA-256 digests before writing the two Standard JSON files,
constructor hex and compiler settings to `sepolia-verification/`.
No secret, RPC or transaction is needed. CI publishes the generated folder
only after exact rebuild matches. Use the manifest and matching Standard JSON
on Etherscan's Solidity Standard-Json-Input verification screen for each of the
two Sepolia contracts. Choose the manifest compiler/settings as recorded.
If the explorer refuses verification, do not alter the frozen bytecode or
redeploy. Distinguish exact local match from explorer acceptance.

## Live product acceptance sequence (Sepolia only)

1. **Holder-to-holder transfer passed (subsequently checked below the finalized tip).** Verify token balance and deployed settlement asset against their known
   public addresses. Import tEQL7 in the test wallet. Send exactly 1 tEQL7
   from Account 2 to the owner-controlled Account 1, then check the receipt,
   participant addresses, token contract and balance deltas. Owner signs.
2. With explicit approval and only test coins, approve an exact small deposit
   amount to the settlement, deposit, read the live nonce, sender/recipient
   prebalances and head, send an internal claim, then withdraw it. Confirm
   actual Receipt and CielTransferCertificate events; independently replay
   the chain receipts against a checkpoint after finality. Do not assume a
   standard ERC-20 transfer generated a C-IEL receipt.
3. Fund the separate test reporter signers with test ETH only if live policy
   attestation testing is authorized. Submit a labeled synthetic report and
   test 2-of-3 agreement and bounded supply action; do not present it as
   actual economic evidence. All live steps require separate recorded receipts.

## Production threat review (internal engineering, not an external audit)

| Finding | Required gate |
| --- | --- |
| Test chain guard and test ERC20 symbol hard-coded | Separate production implementation, reviewable release and exact bytecode; do not remove the guard in v0.7. |
| One party controlling multiple reporter accounts is not independent quorum | Distinct custody, independent evidence reporting, documented key-loss/compromise strategy; immutable reporter roles cannot be rotated in v0.7. |
| Packet consistency is not source authenticity | Specify calibrated and authenticated source data, evidence retrieval, disagreement and manipulation handling; reject the assumption that a nonzero hash authenticates a source. |
| ERC20 transfers bypass native receipt path | Decide explicitly which transaction path claims C-IEL integrity; standard transfers must not be described as native C-IEL settlements. |
| Global head creates optimistic concurrency conflicts | Clients must refresh prestate and head, re-quote, and obtain fresh authorization; stale actions fail closed. |
| Direct token sends to vault are surplus, not claims | Product must route through approved deposit function; decide audited recovery policy for accidental surplus without weakening backing. |
| Treasury-approved burn may be limited or zero | Model and disclose contraction liveness and market behaviour, no price/peg guarantee. |
| Two reporters can attest internally consistent synthetic packets | Exact math gates do not replace oracle integrity or independent economic validation. |
| Sepolia does not establish independent C-IEL consensus | New bridge/consensus security, finality, replay, asset backing and failure tests required before a production bridge. |

The added negative controls test split votes, report expiry, capped
expansion, no-allowance contraction, direct transfer scope/surplus, and stale
global heads. They do not constitute exhaustive or external security review.

## Mainnet parameters awaiting explicit approval

- Name and symbol: proposed Equilibria / EQL.
- Distinguish **initial minted supply** from **immutable maximum cap**.
  The previously discussed 1,000 crore figure is not a finalized constructor
  parameter. The previously discussed 30% founder allocation is not executed.
  Define percentage denominator, treasury, vesting/reserve allocations and
  precise integer base-unit amounts; total allocations must equal initial mint.
- Production founder/treasury custody, signer independence, operational
  security, key-loss response and corporate authorization.
- Review legal, tax, distribution, listing and financial-promotion obligations
  with appropriately qualified professionals before public offering or sales.
- Independent security audit and closure of material findings, live
  testnet acceptance, reproducible source verification, authenticated data
  policy, production configuration and separately approved actual gas budget.

No sale, price, listing, liquidity, return or stability is promised. The
current deployment is public test-only. No mainnet transaction should be
generated from this release branch.
