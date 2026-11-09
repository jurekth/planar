# Engineering philosophy

## Build the right design

Evolve this repository in place. Reuse code that serves the product and remove code that does not. Existing code, file structure and plans are starting points, not obligations. Prefer a coherent design over preserving historical choices.

Backwards compatibility is not a requirement. Change interfaces, rename concepts, restructure modules and delete obsolete paths when that improves the system. Update callers and tests together. Do not add compatibility shims, legacy modes, duplicate implementations or fallback behavior merely to preserve the old design.

Move fast and break things deliberately. Make decisive changes, keep them reviewable and verify the resulting behavior. Breaking an obsolete interface is acceptable; silently losing data or weakening security is not.

## Reduce complexity

Follow the principles of John Ousterhout’s _A Philosophy of Software Design_: reduce the knowledge a developer needs to understand or change the system.

- Build deep modules: simple interfaces that hide substantial implementation detail.
- Hide design decisions behind clear boundaries. Keep knowledge in one place rather than spreading it across callers.
- Define errors out of existence where a better interface or invariant makes invalid states impossible.
- Prefer general mechanisms that simplify actual use cases. Avoid both special-case patches and speculative frameworks.
- Invest in the design when complexity appears. Do not accumulate layers of tactical fixes around a weak abstraction.
- Write comments that explain intent, invariants and non-obvious choices. Do not narrate the code.

Judge abstractions by how much complexity they remove, not by how many files, interfaces or layers they introduce.

## Keep code maintainable

Use precise names, explicit contracts and clear ownership of data and behavior. Keep related logic together. Make dependencies and side effects visible. A reader should be able to find where a behavior lives and understand what changing it affects.

Keep one authoritative implementation for each rule. Remove dead code, unused dependencies, stale documentation and obsolete tests as part of the change that makes them unnecessary. Do not retain unused features “just in case.”

Do not use weird hardcoded checks to make a particular example work. Avoid magic IDs, names, paths, string matching, environment exceptions and scattered flags that stand in for a real model or policy. Express rules through types, invariants, configuration or a clearly owned domain rule. Meaningful constants are fine; unexplained exceptions are not.

Handle failures explicitly. Do not hide broken assumptions behind silent fallbacks, swallowed errors or fabricated success. Validate at boundaries and establish invariants that internal code can rely on.

## Design for growth

Build an architecture that can grow without pervasive rewrites. Use cohesive modules, narrow interfaces, explicit state ownership and deliberate dependency direction. Isolate external systems behind boundaries that reflect the operations the product needs.

Keep state transitions, concurrency and failure semantics explicit. Use idempotency and atomic operations where retries or concurrent work require them. Treat authorisation and tenant isolation as system invariants.

Scale from measured needs. Start with the simplest architecture that supports the product, and preserve useful seams for growth. Do not equate scalability with more services, queues, frameworks or indirection. Add distribution and infrastructure when a concrete requirement justifies their cost.

## Finish changes

Solve the underlying problem rather than patching its symptom. Carry a change through its callers, types, tests, configuration and documentation. Leave one clear way to do the work.

Test behavior and important invariants, especially permissions, state transitions, concurrency and recovery. Do not preserve tests that encode discarded behavior or write tests that merely mirror the implementation. Run checks appropriate to the change and report material limitations honestly.
