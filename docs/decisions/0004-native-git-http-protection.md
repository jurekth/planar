# Native Git HTTP and protected receive — 10 November 2026

Status: private storage boundary implemented. Public human clone/push and personal credentials are deferred by the user's 10 November scope update.

## Decision

Keep Git protocol handling in native `git-http-backend`. Trusted internal callers dispatch one of four private operations: upload/receive advertisement or upload/receive RPC. A future sandbox-facing boundary must authenticate a run-scoped capability and recheck current authority and placement before dispatch. It must not pass client-selected CGI paths, arbitrary environment variables or commands. Gzip/identity encoding and Git protocol versions 0/1/2 are explicit validated transport options. The private storage token stays between trusted services.

The storage transport carries raw binary bodies, binds replies to repository/node/operation IDs, rejects redirects and bounds buffers. The initial supported limits are 16 MiB request/pack input, 64 MiB CGI output, 30 seconds of native execution and four concurrent HTTP operations per storage process. The private client has a 35-second deadline. Saturation fails before allocation. A process group terminates Git and its helpers on native timeout/output overflow. Shutdown waits for admitted HTTP operations before releasing the exclusive writer lease.

The current trusted transport uses these grants:

- `read`: upload only; receive advertisement and RPC are denied in storage.
- `initialise`: receive may create exactly one ref, `refs/heads/main`, with an all-zero expected old object ID and a nonzero new object ID. Native Git's ref lock and compare-and-swap arbitrate concurrent imports. It cannot delete or replace an existing protected head.
- `branches`: receive may change ordinary `refs/heads/*` branches. `main`, the `ayumi` namespace and all non-head refs are denied. Reserved agent branches need a future run-specific grant, not a human branch credential.

A trusted pre-receive hook validates the entire proposed update set before Git updates any ref. Hook code belongs to the storage application, outside repositories, in an owned, private, content-addressed directory. A policy change creates another immutable hook directory. Every HTTP invocation overrides `core.hooksPath`; new bare repositories also default to that trusted path. Missing write grants fail closed. Repository-local hooks and templates never execute. Source readers and provisioning Git commands continue to disable hooks entirely.

The hook is for receive-pack admission. The future merge operation must be a separate trusted storage operation using a durable operation receipt and an exact protected-head compare-and-swap. It must not grant receive-pack permission to bypass review/check policy.

## Failure and security semantics

Client disconnect or a lost private HTTP response does not undo an admitted push. Native processing may finish within its execution bound. Callers must inspect authoritative refs and durable accepted-push records before claiming an outcome; those push records and their reconciliation are still pending. No dispatch alone establishes success.

Private storage HTTP access is not a user or sandbox credential. The storage service remains bound to loopback with bearer authentication, node pinning, fixed operation/grant enums and body limits. The test bridge supplies grants directly solely to exercise native HTTP with real Git clients. It does not establish sandbox capability enforcement. The current milestone instead needs an authorised app command for template initialisation. Run-scoped grants, revocation, current-authority checks and accepted-ref persistence must land before execution can access this transport. A public human gateway is deferred.

## Evidence

Real native HTTP tests import a commit, clone and read its file, push a user branch, reject protected writes/deletions and reserved/non-head refs, reject a mixed protected/user update batch, and prove exactly one winner under concurrent initial import. They verify that repository hook/config changes cannot replace the HTTP policy hook and that an ungranted local receive is denied. Transport tests cover authentication, node placement, binary response binding, request limits and admission saturation. The complete product milestone remains unfinished.

References: [Git HTTP backend](https://git-scm.com/docs/git-http-backend), [Git hooks](https://git-scm.com/docs/githooks).
