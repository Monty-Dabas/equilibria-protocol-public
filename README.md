# Equilibria — C-IEL v0.7

**31 December — [URE v1.1 typed offline C-IEL diagnostic](docs/URE_CIEL_TYPED.md).** Pinned RKF/IEL arithmetic transport after mandatory original receipt verifier; 15 exact scalar outputs, five stale/malformed refusal controls. Synthetic, no live finality or transaction authorization.

**[31 December — offline native settlement acceptance](docs/CIEL_OFFLINE_ACCEPTANCE.md).** Exact Python replay of C-IEL balance, nonce, prebalance, entropy and SHA-256 ABI receipt commitments against a separately authenticated Sepolia checkpoint descriptor. Synthetic controls; no live finality, signature, transfer or deployment claim.

**Public source release · tEQL7 and C-IEL settlement deployed on Sepolia · test-only.**

Equilibria is an experimental evidence-governed currency and C-IEL settlement
protocol. The v0.7 implementation is already integrated on the public source
branch, with a separate capped test token (tEQL7) and settlement contract.
No production tokens, financial offer, market value, price peg or
purchasing-power stability are asserted.

## A flagship of the Celextrix ecosystem

**Money that asks for evidence before changing its supply.** Equilibria is the proposed economic layer alongside Recognition AI (intelligence), C-IEL (trust and settlement), and Relational Internet / SETU (communication). The Recognition Framework supplies the mathematical foundation. Equilibria is a public-facing way to explore that foundation through a wallet and executable contracts.

### Why it matters, in plain language

- **No separate mining farms:** tEQL7 uses Ethereum's existing proof-of-stake network. Unlike Bitcoin's proof-of-work model, it requires no dedicated mining network. Its own transaction energy and comparative gas costs have not yet been measured; it still consumes shared network resources.
- **Evidence before issuance:** Bitcoin follows a predetermined issuance schedule; conventional fiat-backed stablecoins depend on issuer and reserve arrangements. Equilibria instead tests reported evidence against explicit mathematical gates before bounded supply adjustments.
- **Permission to do nothing:** inconsistent or insufficient evidence can prevent monetary action. A HOLD is a valid outcome, not a failure.
- **Bounded changes:** the test contract has a supply cap, adjustment limits and a two-of-three reporter quorum. These controls do not guarantee stable prices or honest external data.
- **Checkable settlement:** C-IEL checks balances, transaction sequence and prior receipt state. Ethereum currently supplies consensus; this is not an independent blockchain.
- **Transparent implementation:** public code, reproducible certificates and deployment receipts let developers inspect the actual rules rather than rely on marketing.

### When the flagship technologies work together

| Layer | Role in the proposed integrated ecosystem |
| --- | --- |
| Recognition mathematics | Defines the rules and consistency checks |
| Recognition AI | Evaluates information and identifies uncertainty |
| C-IEL | Records and checks evidence and settlement |
| Relational Internet / SETU | Transports information and connects participants |
| Equilibria | Provides a potential payment and settlement unit where useful |

For example, a future energy marketplace could use measured generation data, AI-assisted evidence checks, C-IEL receipts and Equilibria payments. Similar workflows could support farmer payments, verified supply chains, environmental incentives, scientific services and network resource payments. Healthcare and education could use verification without requiring a token at all.

These are integration targets, not deployed end-to-end services. Public testnet contracts are live; production security, independent reporters, real demand, legal compliance, mainnet deployment and comparative energy/throughput benchmarks remain separate milestones. No price, investment return or purchasing-power stability is promised.

## Latest implementation: v0.7

- [C-IEL monetary and transaction gate specification](docs/CIEL_V07.md):
  recognized observation completeness and consistency, robust entropic
  interval, full EMK route agreement, symmetric hidden-return guard,
  four-layer Lambda prefix and lifted-sector checks before monetary action.
- [Exact scoped mathematics and Python replay in IEL](https://github.com/Monty-Dabas/IEL-Information-Entropy-Ledger/blob/8c1c3408442f5d645293f7a6d8cfbaf2c400ebd6/native_eql/CIEL_MONETARY_V07.md):
  pinned source provenance, proofs and limits of the specialization.
- [Frozen cross-language certificate](recognition/CIEL_CERTIFICATE.json):
  19 synthetic cases (7 admitted, including HOLD; 12 rejected).
  These are finite engineering certificates, not live market measurements.
- [Monetary gate](contracts/CielMonetaryGate.sol),
  [tEQL7 token](contracts/EquilibriaCielTest.sol) and
  [C-IEL settlement](contracts/IELCielSettlementTest.sol):
  exact live prebalances, nonce and prior receipt head for native sends.
  Ethereum serializes competing operations; independent IEL consensus
  and bridge finality are not established by this rehearsal.
- [Solidity regression suite](test/cielPolicy.test.js) and
  [deployment rehearsal workflow](.github/workflows/ciel-v07.yml).

The implementation commit [71168fd](https://github.com/Monty-Dabas/equilibria-protocol-public/commit/71168fdaf52e21d1a784464d71309e5062278e27)
passed the wallet helper, v0.6 regression and v0.7 local deployment workflows.
The [v0.7 rehearsal](https://github.com/Monty-Dabas/equilibria-protocol-public/actions/runs/52809910828)
ran the Solidity gate tests and deployed the token/settlement locally, checking
receipt status, bytecode and initial state. The subsequent public Sepolia
deployment receipts are recorded below; neither establishes real monetary value.

## Reproduce locally

```sh
npm ci
npm test
npx hardhat run scripts/deploy_ciel_test.js --network hardhat
```

## Public Sepolia testnet launch — 31 December 2026 (IST)

Both v0.7 contracts were deployed successfully on chain ID 11155111 from the
[test deployment account](https://sepolia.etherscan.io/address/0x27705dcD4FC493Db163977bdD6b18080ed858e00).
The initial mint is 1,000 tEQL7; the test-only cap is 1,000,000 tEQL7.

| Contract | Public contract address | Successful deployment receipt | Block |
| --- | --- | --- | --- |
| tEQL7 token | [0x177d03a42a143bd4174998f2498401966041a412](https://sepolia.etherscan.io/address/0x177d03a42a143bd4174998f2498401966041a412) | [0x7c1ca1eb…f5996](https://sepolia.etherscan.io/tx/0x7c1ca1ebe665483057a11a16888bbd1e1434ac87af1789a9574297524f4f5996) | 12444731 |
| C-IEL settlement | [0xad3c6df363de19ca863adddc629f725eb15fc5e9](https://sepolia.etherscan.io/address/0xad3c6df363de19ca863adddc629f725eb15fc5e9) | [0xb727efeb…bc124](https://sepolia.etherscan.io/tx/0xb727efeb97de7d876efab48d8d6700ff17fb14411b8be40cf154dafba3dbc124) | 12444777 |

Public explorer receipts were checked for successful contract creation.
The deployment-side replay reported that both deployed runtime bytecodes
matched the expected compiled runtime (including immutable values).
At the first settlement receipt observation its block was not yet finalized;
receipt success is not itself a finality proof. Explorer source-code
verification and independently verified public test transfers remain pending.
The initial mint belongs to the test deployment account, not a final
production founder or company allocation.

See [v0.7 deployment instructions](docs/CIEL_V07.md) for reproducibility.
Never share recovery phrases or private keys. External security audit,
external calibration and empirical economic validation remain necessary.
No independent C-IEL consensus, production bridge or mainnet deployment
is asserted; the v0.7 test script has no production deployment route.

## Preserved v0.6 evidence

The original tEQL v0.6 and native v1 vault remain separately scoped.
The v0.6 test contract enforces a capped supply, immutable 2-of-3 report
quorum, conservative signed interval policy, cooldown and treasury-approved
burn. Legacy code and historical frozen evidence remain unchanged.

- [Scoped mathematics and source references](docs/RECOGNITION_MONETARY_POLICY.md)
- [Exact finite replay](recognition/CERTIFICATE.json)
- [Synthetic control comparisons](recognition/SIMULATION.json)
- [v0.6 testnet launch instructions](docs/RECOGNITION_TESTNET_LAUNCH.md)

```sh
python -B recognition/verify.py
python -B recognition/simulate.py
npx hardhat run scripts/deploy_recognition_test.js --network hardhat
```

This standalone release contains no inherited private Git history.
Rights and licensing remain subject to the owner's approval; no new
license grant is made by publishing this source snapshot.
