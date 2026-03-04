import React, { useCallback, useEffect, useRef, useState } from 'react';
import EndpointForm, { EndpointValues } from '../components/EndpointForm';
import ResultPanel from '../components/ResultPanel';
import { useLocalStorage } from '../hooks/useLocalStorage';
import { createRpcClient } from '../lib/rpc';

const defaultEndpoints: EndpointValues = {
  mptUrl: 'http://localhost:8545',
  ubtUrl: 'http://localhost:9545',
  apiKey: '',
};

type SyncStatus =
  | false
  | {
      startingBlock?: string;
      currentBlock?: string;
      highestBlock?: string;
      healedBytecodeBytes?: string;
      healedBytecodes?: string;
      healedTrienodeBytes?: string;
      healedTrienodes?: string;
      healingBytecode?: string;
      healingTrienodes?: string;
      syncedAccountBytes?: string;
      syncedAccounts?: string;
      syncedBytecodeBytes?: string;
      syncedBytecodes?: string;
      syncedStorage?: string;
      syncedStorageBytes?: string;
    };

type BlockHead = {
  number?: string;
  hash?: string;
  timestamp?: string;
  gasUsed?: string;
  gasLimit?: string;
  transactions?: unknown[];
};

type EndpointStatus = {
  syncing: SyncStatus | null;
  head: BlockHead | null;
  error?: string;
};

function hexToDecimal(hex?: string): string {
  if (!hex) return '?';
  try {
    return BigInt(hex).toString(10);
  } catch {
    return hex;
  }
}

function formatTimestamp(hex?: string): string {
  if (!hex) return '?';
  try {
    const ts = Number(BigInt(hex));
    const date = new Date(ts * 1000);
    return date.toLocaleString();
  } catch {
    return hex;
  }
}

function renderSyncStatus(sync: SyncStatus | null): React.ReactNode {
  if (sync === null) return <div className="mono">not fetched</div>;
  if (sync === false) return <div className="badge teal">fully synced</div>;
  return (
    <div className="mono mono-stack">
      <div className="badge rose">syncing</div>
      <div>Starting: {hexToDecimal(sync.startingBlock)}</div>
      <div>Current: {hexToDecimal(sync.currentBlock)}</div>
      <div>Highest: {hexToDecimal(sync.highestBlock)}</div>
      {sync.syncedAccounts && <div>Synced accounts: {hexToDecimal(sync.syncedAccounts)}</div>}
      {sync.syncedStorage && <div>Synced storage: {hexToDecimal(sync.syncedStorage)}</div>}
      {sync.syncedBytecodes && <div>Synced bytecodes: {hexToDecimal(sync.syncedBytecodes)}</div>}
      {sync.healedTrienodes && <div>Healed trie nodes: {hexToDecimal(sync.healedTrienodes)}</div>}
      {sync.healedBytecodes && <div>Healed bytecodes: {hexToDecimal(sync.healedBytecodes)}</div>}
    </div>
  );
}

function renderBlockHead(head: BlockHead | null): React.ReactNode {
  if (!head) return <div className="mono">not fetched</div>;
  const txCount = Array.isArray(head.transactions) ? head.transactions.length : '?';
  return (
    <div className="mono mono-stack">
      <div>Block: {hexToDecimal(head.number)}</div>
      <div>Hash: {head.hash ?? '?'}</div>
      <div>Time: {formatTimestamp(head.timestamp)}</div>
      <div>Gas: {hexToDecimal(head.gasUsed)} / {hexToDecimal(head.gasLimit)}</div>
      <div>Transactions: {txCount}</div>
    </div>
  );
}

export default function Status() {
  const [endpoints, setEndpoints] = useLocalStorage<EndpointValues>('ubt-checker:endpoints', defaultEndpoints);
  const [status, setStatus] = useState<'idle' | 'loading' | 'success' | 'error'>('idle');
  const [error, setError] = useState<string | undefined>(undefined);
  const [mptStatus, setMptStatus] = useState<EndpointStatus>({ syncing: null, head: null });
  const [ubtStatus, setUbtStatus] = useState<EndpointStatus>({ syncing: null, head: null });
  const [autoRefresh, setAutoRefresh] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const handleFetch = useCallback(async () => {
    try {
      setStatus('loading');
      setError(undefined);

      const mptClient = createRpcClient({ name: 'MPT', url: endpoints.mptUrl, apiKey: endpoints.apiKey });
      const ubtClient = createRpcClient({ name: 'UBT', url: endpoints.ubtUrl, apiKey: endpoints.apiKey });

      const [mptSync, mptHead, ubtSync, ubtHead] = await Promise.allSettled([
        mptClient.call<SyncStatus>('eth_syncing', []),
        mptClient.call<BlockHead>('eth_getBlockByNumber', ['latest', false]),
        ubtClient.call<SyncStatus>('eth_syncing', []),
        ubtClient.call<BlockHead>('eth_getBlockByNumber', ['latest', false]),
      ]);

      setMptStatus({
        syncing: mptSync.status === 'fulfilled' ? mptSync.value : null,
        head: mptHead.status === 'fulfilled' ? mptHead.value : null,
        error:
          mptSync.status === 'rejected'
            ? (mptSync.reason as Error).message
            : mptHead.status === 'rejected'
              ? (mptHead.reason as Error).message
              : undefined,
      });

      setUbtStatus({
        syncing: ubtSync.status === 'fulfilled' ? ubtSync.value : null,
        head: ubtHead.status === 'fulfilled' ? ubtHead.value : null,
        error:
          ubtSync.status === 'rejected'
            ? (ubtSync.reason as Error).message
            : ubtHead.status === 'rejected'
              ? (ubtHead.reason as Error).message
              : undefined,
      });

      setStatus('success');
    } catch (err) {
      setStatus('error');
      setError((err as Error).message);
    }
  }, [endpoints]);

  useEffect(() => {
    if (autoRefresh) {
      handleFetch();
      intervalRef.current = setInterval(handleFetch, 5000);
    } else if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    return () => {
      if (intervalRef.current) {
        clearInterval(intervalRef.current);
      }
    };
  }, [autoRefresh, handleFetch]);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <h1>Node Status</h1>
          <p>Check eth_syncing and latest block head for both endpoints.</p>
        </div>
        <span className="badge">eth_syncing</span>
      </div>

      <EndpointForm values={endpoints} onChange={setEndpoints} />

      <div className="card">
        <div className="button-row">
          <button type="button" onClick={handleFetch}>Fetch Status</button>
          <label className="toggle-label">
            <input
              type="checkbox"
              checked={autoRefresh}
              onChange={(e) => setAutoRefresh(e.target.checked)}
            />
            Auto-refresh (5s)
          </label>
        </div>
      </div>

      <ResultPanel title="Node Status" status={status} error={error}>
        <div className="result-grid">
          <div className="card">
            <h3>MPT Endpoint</h3>
            {mptStatus.error && <div className="badge rose">error: {mptStatus.error}</div>}
            <div className="diff">
              <div className="diff-row">
                <span>Sync</span>
                {renderSyncStatus(mptStatus.syncing)}
              </div>
              <div className="diff-row">
                <span>Head</span>
                {renderBlockHead(mptStatus.head)}
              </div>
            </div>
          </div>
          <div className="card">
            <h3>UBT Endpoint</h3>
            {ubtStatus.error && <div className="badge rose">error: {ubtStatus.error}</div>}
            <div className="diff">
              <div className="diff-row">
                <span>Sync</span>
                {renderSyncStatus(ubtStatus.syncing)}
              </div>
              <div className="diff-row">
                <span>Head</span>
                {renderBlockHead(ubtStatus.head)}
              </div>
            </div>
          </div>
        </div>
      </ResultPanel>
    </div>
  );
}
