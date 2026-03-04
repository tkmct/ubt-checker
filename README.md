# UBT Checker

React + Vite UI for checking state/proofs between a standard MPT endpoint and a UBT-enabled endpoint.

## Requirements

- Node.js + npm
- RPC access to:
1. MPT endpoint (for `eth_*` + debug witness APIs)
2. UBT endpoint (for `debug_ubt_*` APIs)

## Quick start

```bash
npm install
npm run dev
```

Open the app and set:
- `MPT RPC URL` (default `http://localhost:8545`)
- `UBT RPC URL` (default `http://localhost:9545`)
- optional `API Key` (sent as `X-API-Key`)

## Functionality

### Global behavior

- Endpoint settings and block selector are persisted in `localStorage`.
- Shared block selector supports: `latest`, `safe`, `finalized`, block number (hex or decimal), and block hash.
- During local dev, cross-origin RPC URLs are proxied through `/__proxy` with `X-Proxy-Target`.

### Status page

- Fetches node sync/head status for both endpoints:
1. `eth_syncing`
2. `eth_getBlockByNumber("latest", false)`
- Supports auto-refresh every 5 seconds.

### Compare page

- Compares account/state data for one address and optional storage slots.
- MPT calls:
1. `eth_getBalance`
2. `eth_getTransactionCount`
3. `eth_getCode`
4. `eth_getStorageAt`
5. `eth_getBlockByNumber` or `eth_getBlockByHash` (to show `stateRoot`)
- UBT calls:
1. `debug_ubt_getAccount`
2. `debug_ubt_getStorageAt`
- Shows balance/nonce in hex + decimal, code hash/size, and slot-by-slot storage diff.

### MPT Proof page

- Fetches `eth_getProof` for address + storage keys.
- Resolves target header (`eth_getBlockByNumber` / `eth_getBlockByHash`) and verifies proof against `stateRoot`.
- Verification uses `@ethereumjs/trie` and reports:
1. account validity
2. per-slot proof validity
3. mismatch/error details
- Includes raw JSON viewer with copy support.

### UBT Proof page

- Fetches `debug_ubt_getProof` for address + storage keys.
- Displays root/block/account summary and proof node counts.
- Shows raw proof JSON with copy support.
- Note: this page currently inspects/reports proofs; it does not perform local cryptographic verification.

### Witness page

- Fetches both:
1. `debug_executionWitness` or `debug_executionWitnessByHash` (MPT)
2. `debug_ubt_executionWitness` (UBT)
- For tag blocks with no transactions (`latest/safe/finalized`), scans backward (up to 20 blocks) to find a block with txs.
- Verifies MPT witness via `debug_verifyExecutionWitness`.
- Shows verification roots (`stateRoot`, `receiptRoot`) and mismatch errors, plus raw JSON for both witnesses.

### Fetch Addresses modal

- Header action `Fetch Addresses` opens a modal and calls:
1. `debug_accountRange(block, "0x", 20, false, true, false)`
- Shows returned addresses, balance/nonce, and next key cursor.
- Supports one-click address copy.

## Scripts

```bash
npm run dev       # start Vite dev server
npm run build     # production build
npm run preview   # preview built app
npm run test      # run vitest
npm run test:ui   # open vitest UI
```

## Tests and vectors

- Unit tests currently cover MPT proof verification logic in `src/lib/__tests__/ethProof.test.ts`.
- Regenerate UBT test vectors (requires Go + go-ethereum deps):

```bash
go run ./scripts/gen-ubt-vectors.go > ./testdata/ubt_vectors.json
```
