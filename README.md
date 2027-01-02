# Equilibria — C-IEL v0.7

<!-- shared-recognition-entry:start -->
> **One framework, many representations — Equilibria/C-IEL — experimental test-only evidence-governed settlement and monetary gate, not a production financial system.** This repository is a specialized route within the [Recognition Kernel Framework](https://github.com/Monty-Dabas/Recognition-Kernel-Framework), not a separate foundational theory.
>
> **Start with executable technology:** [Shared Recognition Kernel SDK — build, run and reproduce](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/main/sdk/README.md) · [AI evidence planning](https://github.com/Monty-Dabas/Artificial-intelligence/blob/main/ai_trust_enablement/EVIDENCE_PLANNING.md) · [IEL evidence gate](https://github.com/Monty-Dabas/IEL-Information-Entropy-Ledger/blob/main/covariant/APPLICATION_GATE.md) · [Quantum calculator](https://github.com/Monty-Dabas/quantum-classical-provisional/blob/master/native_relational_qc/ADAPTIVE_BELL_MEMORY.md) · [IoT reference demonstrator](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/main/applications/iot_demonstrator/README.md).
>
> **Connect the evidence:** [Complete public repository map](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/main/PUBLIC_REPOSITORY_MAP.md) · [Canonical mathematical foundations — Publications](https://github.com/Monty-Dabas/Publications) · [AI-assisted review and reproduction guide](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/main/AI_RESEARCH_GUIDE.md) · [Measured SDK adoption audit](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/main/sdk/APPLICATION_MIGRATION_AUDIT.md). If you arrived through a single clone, use the map to locate the other representations and trace the actual implementation and source revision; run the relevant checks where possible. Keep each domain's evidence and limits intact. A shared framework does not mean every implementation already uses the SDK, or that a software replay validates every physical claim. Existing [rights and notices](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/main/PATENT_NOTICE.md) remain unchanged.
<!-- shared-recognition-entry:end -->

**31 December — [URE v1.1 typed offline C-IEL diagnostic](docs/URE_CIEL_TYPED.md).** Pinned RKF/IEL arithmetic transport after mandatory original receipt verifier; 15 exact scalar outputs, five stale/malformed refusal controls. Synthetic, no live finality or transaction authorization.

**[31 December — offline native settlement acceptance](docs/CIEL_OFFLINE_ACCEPTANCE.md).** Exact Python replay of C-IEL balance, nonce, prebalance, entropy and SHA-256 ABI receipt commitments against a separately authenticated Sepolia checkpoint descriptor. Synthetic controls; no live finality, signature, transfer or deployment claim.

**Public source release · tEQL7 and C-IEL settlement deployed on Sepolia · test-only.**

Equilibria is an experimental evidence-governed currency and C-IEL settlement
protocol. The v0.7 implementation is already integrated on the public source
branch, with a separate capped test token (tEQL7) and settlement contract.
No production tokens, financial offer, market value, price peg or
purchasing-power stability are asserted.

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


## Sovereign Curvature Safety (SCS-10) — shared SDK review candidate

The [pinned shared reference SDK](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/tree/a02ce2868fe0b319c833569649f3e106fe3b68c7) includes a mathematical code-to-model refinement proof for a fictional-unit local journal: exact scoped local authorization, reserve/conservation and at-most-once settlement are invariant against arbitrary quantum-generated public byte inputs, assuming complete mediation and an independently protected non-rollbackable root. No public cryptographic hardness assumption is used. This is not a claim that all cryptography is unbreakable, or that this repository's existing protocols, physical devices, wallets or deployed systems have been migrated or certified. No production state changes are made.

[Proof and assumptions](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/a02ce2868fe0b319c833569649f3e106fe3b68c7/sdk/SOVEREIGN_SAFETY.md) · [Local author replay evidence and adverse controls](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/a02ce2868fe0b319c833569649f3e106fe3b68c7/sdk/SOVEREIGN_SAFETY_VERIFICATION.json) · [Central SDK PR #82](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/pull/82).

Review with Python 3.12. Check out the central SDK at `a02ce2868fe0b319c833569649f3e106fe3b68c7` in a separate directory, then from this repository's root run:

```sh
PYTHONPATH=/absolute/path/to/central-sdk python3.12 -B scs_sdk_check.py
```

This entry point replays the same pinned central module, not a replacement or proof of this domain's existing runtime. Third-party evaluation remains independent. Existing cryptography, deployed balances, notices and permission boundaries remain unchanged.
