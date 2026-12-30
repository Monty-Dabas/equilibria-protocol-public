# Equilibria recognition test candidate v0.6

**Public source release — v0.6 testnet-only candidate. No production tokens.**

Equilibria explores evidence-governed supply control. The current tEQL
contract is testnet-only; no market, fiat value, financial offer, or
purchasing-power stability is promised. Legacy contracts are retained only
for regression tests. The test contract enforces a capped supply, immutable
2-of-3 report quorum, conservative signed interval policy, cooldown and
treasury-approved burn.

- [Scoped mathematics and source references](docs/RECOGNITION_MONETARY_POLICY.md)
- [Exact finite replay](recognition/CERTIFICATE.json)
- [Synthetic control comparisons](recognition/SIMULATION.json)
- [Testnet launch instructions](docs/RECOGNITION_TESTNET_LAUNCH.md)

Review and local reproduction:
    npm ci
    python -B recognition/verify.py
    python -B recognition/simulate.py
    npm test
    npx hardhat run scripts/deploy_recognition_test.js --network hardhat

The local chain is ephemeral. No public deployment is asserted.
External security audit and empirical economic validation remain necessary.
This standalone release contains no inherited Git history or secret key material.
Rights and licensing remain subject to the owner's approval; no new license
grant is made by publishing this source snapshot.
