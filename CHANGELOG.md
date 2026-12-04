# Changelog

## [1.4.1] - 2026-12-04
- Security: updated the dependencies `npm audit` reported against 1.4.0.
  `@modelcontextprotocol/server` 2.0.0 -> 2.4.0 (four advisories about the
  HTTP transports: messages delivered across clients, memory exhaustion
  during validation, bearer tokens issued for another service, unlimited
  request body and batch length; this server only serves over stdio, so
  none of them was reachable here), `zod` 4.5.4 -> 4.6.7 (memory exhaustion
  on oversized constrained collections; zod validates the tool arguments
  an MCP client sends), `fast-xml-parser` 5.11.1 -> 5.12.1 (quadratic CPU
  time on malformed input; only SAP responses are parsed). The client used
  by the tests moves with the server, and its `cross-spawn` resolves to
  7.1.2 (command injection on Windows, development dependency only).
  No tool, parameter or result changed.
- `verify:package` audits against registry.npmjs.org whatever the machine's
  default registry is, and fails when the audit cannot run. On a machine
  whose default registry is a mirror without an audit endpoint, the check
  used to report a pass without auditing anything.

## [1.4.0] - 2026-12-04
- New `zadt_*` tools for the ZADT-API polyfill service (`/sap/bc/zadt_api`),
  which covers gaps in the standard ADT REST API: `zadt_probe`,
  `zadt_discovery`, `zadt_get_textelements` and `zadt_set_textelements`
  (program text elements). They never call `/sap/bc/adt`; locking and
  activating the program stay with the ADT tools, and they run in the same
  SAP session as the ADT tools, so a lock taken through `lock` is valid for
  `zadt_set_textelements`. The service must be active in SICF; without it the
  other tools are unaffected and a `zadt_*` call fails with the service's
  status. 133 domain tools plus `healthcheck` and `readResultPage`.
- `@lingc-sun/abap-adt-api` ^8.4.3 -> ^10.1.3. The library now requires
  Node.js 20.19.5+ or 22.15+ (this server already required 22.22.2+ or
  24.15+) and is built on Effect instead of fp-ts/io-ts/axios. Requests
  still go through this server's own HTTP client, so the transport change
  does not reach SAP traffic. Input contracts of `atcRequestExemption.proposal`,
  `debuggerSetBreakpoints.breakpoints` and `debuggerDeleteBreakpoints.breakpoint`
  follow the library's types; no tool was removed and no parameter count changed.
- New dependency `@lingc-sun/abap-zadt-api` ^0.1.0. Both libraries are now
  installed from npm instead of sibling checkouts.
- `healthcheck` reports the tool count instead of a fixed number, and
  `zadtConfigured` next to `sapConfigured`.

## [1.3.0] - 2026-09-19
- `syntaxCheckCode`: new `filePath` parameter reads the source from a local
  file (for large files, bypassing the client context); mutually exclusive
  with `code`; precedence is explicit `code` > `filePath` > the session
  source cache. Ported back after being lost in the upstream merge.
- `createObject`: new optional `language`, `masterLanguage`, `masterSystem`
  parameters via the options-object overload; without them object creation
  fails on non-English systems and leaves a stale lock record.
- `validateNewObject`: takes structured parameters instead of a JSON-encoded
  options string; the handler args double as the client's `ValidateOptions`.
- `dumps`: each dump now returns the key ST22 sections (header key/values,
  where terminated, error analysis, source extract with the `>>` crash line,
  call stack as include:line frames) instead of the full escaped HTML body.
- `setDomainProperties` / `setDataElementProperties`: fixed tool dispatch —
  invocations previously fell through to `packageSearchHelp` instead of the
  dedicated handlers.

## [1.2.1] - 2026-09-18
- `setObjectSource`: restored the `filePath` parameter (read source from a
  local file, bypassing the client context), lost in the upstream merge.
  `source` and `filePath` are mutually exclusive; exactly one is required.
- `login`: returns a stable `{status: "logged in", httpStatus}` contract
  instead of leaking the raw compatibility-graph HTTP response.
- Restored fork identity fields overwritten by the merge: `bin`
  (`mcp-abap-adt`), `mcpName`, author, repository links; removed the stray
  duplicate dependency on unscoped `abap-adt-api`.
- Fixed post-merge test/verify drift: tool count 126→129 (handlers) /
  128→131 (catalog), verify-package temp-dir isolation and bin lookup.

## [1.2.0] - 2026-09-18
- Merged upstream PR #23 (bounded workflows rewrite: ResultPages paging,
  SourceCache, BoundedHttpClient timeouts, HTTP origin gate with
  `SAP_ALLOW_HTTP=1`, MCP v2 support); ported fork tools
  `downloadObjectSource`, `setDataElementProperties`, `setDomainProperties`;
  dependency on `@lingc-sun/abap-adt-api` (session-expiry auto-relogin).

## [0.1.0] - Initial Commit
- Initial project setup.

## [0.1.1] - Better unified response structure
- Improved and unified the response structure.
