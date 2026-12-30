# EQL-RMP 1–6 · Recognition monetary policy test (v0.6)

30 December 2026 · Celextrix · additive test-token release candidate.

## 1. Source audit and scope

The previous v0.5 deployment configures a v0.3 invariant score, a v0.4 policy
and a v0.2 token. The current engine uses owner-supplied liquidity, volatility
and supply ratio, divides by volatility + 1 atom despite scaled inputs, and
has no freshness or one-use check. Owners can replace both the engine and
mint controller, change thresholds, and direct newly minted tokens to an
arbitrary recipient. The v0.5 deploy script seeds synthetic permissive inputs.
The README v0.2 supply parameters are not the v0.5 script defaults.
These old files and tests are frozen here, not silently reinterpreted.

The new experiment applies *specific finite recognition constructions* from:
- [Śūnya/change marked cuts SCE](https://github.com/Monty-Dabas/Publications/blob/e30422782d9d5b534eed22089a1baec113a7509c/papers/layered-shunya/shunya-change-equivalence/THEOREM.md):
  distinguish opposite signed directions; zero is not absence of information.
- [Λ tower necessity](https://github.com/Monty-Dabas/Publications/blob/e30422782d9d5b534eed22089a1baec113a7509c/papers/lambda-tower-necessity/THEOREM.md):
  layered source refinement and the distinction between algebraic preservation
  and positive stability. No infinite monetary model assumed.
- [URRC](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/5c68d0486a47deceb52abfe1d1ad64af63433788/calculus/00-recognition-residue/UNIVERSAL_REPRESENTATION_CLOSURE.md),
  [adaptive EMK](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/bb6aac5f08f8ca6d2d8312ecb85eda57a2fc5e3b/calculus/04-emk-connection/ADAPTIVE_EMK_GEOMETRY.md):
  retain decision-bearing distinctions and acquire missing evidence.
- [RROC draft #22](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/a91a5099de37325f79e037a24c03cae15ff2167a/calculus/00-recognition-residue/rroc/THEOREM.md),
  [SMRC draft #23](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/c3e4459c886f3bd489bc3e8f1a28b0f7a7c45fcf/calculus/00-recognition-residue/smrc/THEOREM.md),
  [ROML draft #24](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/37f0d7976e7014b208566edd5a5aa4d3f02f1d80/calculus/00-recognition-residue/roml/THEOREM.md):
  typed recognizer as an object, refuse blind targets, distinguish acquisition
  of reports from computation over them. Drafts are not asserted merged.
- [IEL December 30 application upgrade](https://github.com/Monty-Dabas/IEL-Information-Entropy-Ledger/blob/c8eeb86bef3bc694617f63fdf70eca21a29811f9/covariant/DEC30_APPLICATION_UPGRADES.md)
  and [causal receipts](https://github.com/Monty-Dabas/IEL-Information-Entropy-Ledger/blob/c8eeb86bef3bc694617f63fdf70eca21a29811f9/covariant/CAUSAL_RECEIPT.md):
  source-labelled, retained evidence and authenticated transition records.
  New hash is an adapter/commitment field, not an actual IEL ledger replay or
  a certificate of the truth of the market observations.

The 25 basis-point deadband, 100 basis-point action ceiling, 24-hour
cooldown, 1-hour data age, finite carrier, and 2-of-3 reporters are explicit
**engineering choices**, not new foundational axioms or derived laws of
economics. Pressure means desired token balances at a declared reference
condition minus current supply, not directly measured price or a proven
causal law. The new app does not claim to automatically discover a monetary
law or infer economic stability from EMK/RH physics.

## 2. EQL-RMP1 · Exact complementary decision

Let S>0 be outstanding token atoms and W a nonempty finite compatible set
of economic candidate models. Each w reports nonnegative desired balance D_w
at a declared reference condition. Define clipped exact rational pressure

    p_w = clip(10000 (D_w-S)/S, -10000, 10000).

The clipping defines the policy observation, not a bound on raw demand.
Let L=floor(min_w p_w), U=ceil(max_w p_w). Let h=25.
Expansion is authorized only if L>h; contraction only if U<−h;
otherwise hold. In particular opposite pressures, an interval touching
either seam, missing evidence (no report), or inconsistent evidence
(empty fibre) cannot authorize a signed action.

**Proof.** For every compatible w, L<=p_w<=U. If L>h then each p_w>h,
and if U<−h then each p_w<−h. The branches are disjoint because L<=U and
h>=0. Restriction to a nonempty subset can only raise the lower and
lower the upper bound, by monotonicity of min/max and floor/ceil. Thus
a previously admitted sign cannot reverse under sound evidence refinement.
No assertion about actual model coverage follows.

## 3. EQL-RMP2 · Bound and conservation

Set a=min(100,L−h) for expansion; a=min(100,−U−h) for contraction.
Let C be cap, B treasury balance, A voluntary allowance. The action (d,n)
is computed by

    +: n=min(floor(S*a/10000), C−S), d=+1 if n>0 else 0
    −: n=min(floor(S*a/10000), S−1, B, A), d=−1 if n>0 else 0
    hold: (d,n)=(0,0).

Then 0<S+d*n<=C and n<=floor(S/100). In expansion, n<=C−S; in
contraction n<=S−1 and the treasury balance and allowance, immediately
imply the bounds. A zero atom result is HOLD. Transfers conserve S.
Induction proves the cap and positive supply for every reachable action
sequence if the initial supply satisfies 0<S<=C. The only mint/burn paths
after construction are the code's settlement branches. No other account's
balance is forcibly burned. Expansion credits the immutable treasury.

Over k successful expansion actions S_k <= S_0*(101/100)^k (and cap).
This is a bound on **quantity**, not purchasing power or inflation.

## 4. EQL-RMP3 · Evidence closure; single-use and quorum

The on-chain report binds chain ID, contract address, epoch, observation
time, exact outstanding supply, both pressure endpoints and nonzero
evidence digest. Vote counts are indexed by that report hash.
A reporter may vote at most once in an epoch. Any two subsets of at least
2 of 3 reporters intersect; distinct report hashes therefore cannot both
receive quorum in the same epoch (assuming hash collision resistance).
The contract rejects stale, future, wrong-supply, wrong-epoch, inverted
interval or already executed reports, and marks the epoch and timestamp
before settlement. There are no external token callbacks. Operations are
atomic EVM transactions. Cooldown prevents the epoch-boundary double mint.
The quote amount for a burn may be reduced by the current treasury balance
or allowance at settlement; its sign cannot change and its realized amount
is in the event. Anyone can relay execution, but only three immutable
reporter addresses can attest; there is no owner or replaceable controller.

Assumptions: actual chain ID and timestamp semantics, crypto binding,
attesters' availability and key custody, reliable data, correct and
complete finite candidate contract. Two colluding reporters can endorse
false data; a hash does not establish truth. A silent reporter or split
votes can prevent settlement for the whole epoch. Test token has no
key rotation, upgrade, or emergency policy bypass; a stale or compromised
configuration requires a new test deployment. There is no price peg.

## 5. EQL-RMP4 · Adaptive recognition under a declared finite source

Let candidate set F support known labelled probes and qualitative target
T(w) in {EXPAND,HOLD,CONTRACT}. Current trusted observations partition the
source. If all T(w) on the compatible fibre agree, the qualitative decision
is uniquely determined. If not, opposite or different compatible targets
are a witness to blindness; deterministic reprocessing cannot decide which
is actual. A finite acquisition planner chooses the next discriminating
probe, not its value. The recurrence for optimal worst-case additional
probe count is 0 for a unanimous target; otherwise

    C(F,P)=1 + min_p max_v C(F_{p=v}, P\{p}),

ignoring non-splitting probes and treating impossible branches as infinity.
Proof by induction on the remaining probe count: a successful decision tree
must choose some first probe, then pay at least its worst child's optimum;
the chosen optimum child trees attain the bound. No guarantee of probe
availability or model completeness in a real market is inferred.

The supplied six-world synthetic example has three sectors, each with
a binary balance target. First ask sector, then the corresponding sector
probe. Adaptive worst case 2, minimum fixed bank 3 (exhaustive comparison).
Every one of six possible realized branches is checked, while absent and
inconsistent observations hold or refuse. An adaptive strategy does not
invent a probe result. This application is not an advantage over all
conventional adaptive decision-tree methods, and is not learning a real law
from market data.

## 6. EQL-RMP5 · Evidence trace and negative controls

The exact Python adapter hashes canonical JSON including source/provenance,
candidate IDs and desired balances, supply, signed interval, time and epoch
using SHA-256. An independent reviewer must recompute from the trusted
source record, check its coverage contract and compare the event digest.
The on-chain report hash separately binds its own ABI fields. Reporters
must check both records, chain/address and the exact observation before
submitting. No private source data need be placed on-chain. Missing readings
cannot be recovered from a digest. The external IEL receipt connection
is intentionally a future interface; no ledger is modified.

Replay:
    python -B recognition/verify.py
    npm test
    npx hardhat run scripts/deploy_recognition_test.js --network hardhat

Exact replay includes cap, floor, treasury allowance, sign, empty-fibre,
quorum-intersection, refinement and deterministic adaptive controls.
The certificate is synthetic. Solidity tests separately exercise on-chain
access, reports, cooldown, replay, quorum conflicts, mint and burn.

## 7. EQL-RMP6 · Stability obstruction and deployment boundary

A bounded supply change does not imply bounded purchasing power. Example:
two possible markets have the same outstanding S and identical admitted
reports, but different price demand curves or an exogenous availability
shock. They can have different prices after the same token transition.
Without a valid empirical demand/response map, fiat redemption, reserve
contract or another externally enforceable price anchor, no fixed exchange
rate or stability theorem is established.

The v0.6 contract uses a distinct test symbol tEQL and a chain-ID allowlist
(Hardhat local, Sepolia and Polygon Amoy). No sale, funding, redemption,
mainnet or public trading action is implemented. A testnet deployment
requires a user-controlled dedicated funded test wallet, appropriate RPC,
treasury and three reporter addresses. See recognition launch guide.
Independent smart-contract review, data validation, governance, market risk
and applicable jurisdictional review remain before any real-money release.

## 8. Synthetic quantity-control trials (not market data)

Five 30-step trials compare the exact interval controller, fixed supply,
single-midpoint controller and a matched conventional interval controller.
The latter ties exactly by construction. Rising target cumulative absolute
quantity mismatch: 49,772 vs 300,000 (fixed); falling target 51,288 vs
300,000; switching target 415,182 vs 450,000. For a shared ambiguous
[90,000,140,000] wanted-balance interval, the midpoint makes 14 wrong-sign
actions if actual demand is 90,000; the robust rule makes none, but if
actual demand is 140,000 the midpoint tracks better (855,145 vs 1,200,000
cumulative mismatch). Conservatism sacrifices responsiveness. All quantities
are synthetic token atoms; no market prices, fees, reserves or welfare
are simulated. See [simulation replay](../recognition/SIMULATION.json).

Build uses locked solc-js 0.8.26 (already the Hardhat lockfile's compiler),
instead of fetching a separate 0.8.24 binary. Original Solidity sources
remain unchanged and their ^0.8.24 pragma admits 0.8.26. Re-run all tests.
