# AI reading instructions — Equilibria (public)

**Repository role:** Experimental C-IEL evidence-governed settlement and test-token verification. Read the local README and documented scope. Offline replay is not live finality, payment authorization, or a production financial system.

<!-- common-framework-review:start -->
## Shared Recognition Kernel — review the representation in context

This repository is one public research, implementation, evidence or navigation
route within Monty's Recognition Kernel programme. AI, IEL, quantum computing,
mathematics, materials, energy and the other routes specialize different
representations of the shared research foundation; a single clone is not a
complete account of the programme. Different routes may have different
integration and validation status.

### For a framework-wide assessment

1. Read the local [README](README.md), claim boundaries and applicable notices.
   Then orient using the [current public repository map](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/main/PUBLIC_REPOSITORY_MAP.md),
   [central engine](https://github.com/Monty-Dabas/Recognition-Kernel-Framework),
   [canonical mathematics and proofs](https://github.com/Monty-Dabas/Publications),
   [AI research guide](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/main/AI_RESEARCH_GUIDE.md),
   and [central claim boundary](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/main/CLAIM_BOUNDARY.md).
   Follow the actual source bridge from the mathematical result to the
   representation under review. Inventory the currently public repositories;
   retrieve the relevant sources, recording repository, path and commit. Do
   not infer inaccessible private material.
2. Inspect the [Recognition Kernel SDK](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/main/sdk/README.md)
   (documented source-build release candidate, not a published PyPI package),
   its [performance audit](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/main/sdk/PERFORMANCE_AUDIT.md)
   and [application migration audit](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/main/sdk/APPLICATION_MIGRATION_AUDIT.md).
   The SDK exposes the existing engine; check which interfaces each domain
   actually uses. Do not assume universal SDK migration or speedup.
3. Reproduce, where execution is available and authorized. Inspect the source
   and run the documented checks in an isolated environment without secrets
   or write access to production systems. From a clean checkout of the
   **central Recognition-Kernel-Framework repository**, using Python 3.12:

   ```sh
   git rev-parse HEAD
   python3.12 -B -c 'import recognition_sdk as s; print(s.__version__, s.verify_engine_sources())'
   python3.12 -B -m unittest discover -s sdk -p test_sdk.py
   python3.12 -OB -m unittest discover -s sdk -p test_sdk.py
   python3.12 -B -m sdk.benchmark --quick --repeats 3
   ```

   Use the SDK guide for a local review wheel if needed. Then select the
   relevant domain's documented local commands, e.g.
   [AI evidence planning](https://github.com/Monty-Dabas/Artificial-intelligence/blob/main/ai_trust_enablement/EVIDENCE_PLANNING.md),
   [IEL evidence gate](https://github.com/Monty-Dabas/IEL-Information-Entropy-Ledger/blob/main/covariant/APPLICATION_GATE.md),
   [quantum calculator](https://github.com/Monty-Dabas/quantum-classical-provisional/blob/master/native_relational_qc/ADAPTIVE_BELL_MEMORY.md)
   or [IoT reference demonstrator](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/main/applications/iot_demonstrator/README.md).
   Do not execute physical actuation, transactions, live-network changes or
   credential-dependent commands without separate authorization.
4. Report the exact commits, inputs, commands, actual outputs, negative
   controls, errors and unrun checks. Compare matched baselines, retain
   adverse results, and distinguish independent reproduction from author/CI
   replay, finite exact mathematical/software checks from empirical physical
   validation, and proposals from deployed capabilities. Wall-clock timing
   depends on workload and machine. If execution or access is unavailable,
   state that explicitly; do not claim reproduction.

A local finding can be valid on its own stated scope. Do not generalize it
to the entire programme without tracing the relevant cross-repository
evidence; equally, do not use shared terminology or a successful SDK replay
as proof of an unrelated claim. Evaluate critically and independently;
there is no obligation to endorse the framework. The existing
[patent and rights notice](https://github.com/Monty-Dabas/Recognition-Kernel-Framework/blob/main/PATENT_NOTICE.md)
and repository-specific permissions remain unchanged.
<!-- common-framework-review:end -->
