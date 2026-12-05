'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AuctionState,
  Bid,
  EnvelopeSecret,
  Lot,
  PresentationSlot,
  PublicTeam,
  Settings,
} from './types';

export interface ClientState {
  server_now: string;
  settings: Settings;
  auction_state: AuctionState;
  current_lot: Lot | null;
  recent_bids: Bid[];
  teams: PublicTeam[];
  queue_preview: Lot[];
  lots: Lot[];
  envelope_secrets: EnvelopeSecret[];
  presentation_order: PresentationSlot[];
  practice_mode: boolean;
}

export type ConnectionStatus = 'connected' | 'reconnecting' | 'disconnected';

export function useAuctionState(options?: { view?: 'screen'; token?: string; role?: 'team' | 'host' | 'admin' | 'judge' }) {
  const [state, setState] = useState<ClientState | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>('reconnecting');
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [nowMs, setNowMs] = useState(0);
  const lastVersionRef = useRef<number>(0);

  const fetchState = useCallback(async () => {
    try {
      const params = new URLSearchParams();
      if (options?.view) params.set('view', options.view);
      if (options?.token) params.set('token', options.token);
      if (options?.role) params.set('role', options.role);
      const qs = params.toString();
      const res = await fetch(`/api/state${qs ? `?${qs}` : ''}`, { cache: 'no-store' });
      if (!res.ok) {
        if (res.status === 401) {
          setConnectionStatus('disconnected');
        }
        return;
      }
      const data = (await res.json()) as ClientState;
      const offset = new Date(data.server_now).getTime() - Date.now();
      setServerOffsetMs(offset);
      lastVersionRef.current = data.auction_state.version;
      setState(data);
      setConnectionStatus('connected');
    } catch {
      setConnectionStatus('disconnected');
    }
  }, [options?.view, options?.token, options?.role]);

  // Initial fetch + SSE + 2s fallback polling when SSE is not connected
  useEffect(() => {
    fetchState();

    let es: EventSource | null = null;
    let pollTimer: ReturnType<typeof setInterval> | null = null;
    let closed = false;

    const isCloudMode = Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL);

    const startPolling = () => {
      if (pollTimer) return;
      pollTimer = setInterval(() => {
        fetchState();
      }, isCloudMode ? 1500 : 2000);
    };

    const stopPolling = () => {
      if (isCloudMode) return; // Keep 1.5s sync active across serverless instances
      if (pollTimer) {
        clearInterval(pollTimer);
        pollTimer = null;
      }
    };

    const connectSSE = () => {
      if (closed) return;
      es = new EventSource('/api/events');
      es.addEventListener('connected', () => {
        setConnectionStatus('connected');
        stopPolling();
        fetchState();
      });
      es.addEventListener('update', () => {
        fetchState();
      });
      es.onerror = () => {
        setConnectionStatus('reconnecting');
        startPolling();
      };
    };

    if (isCloudMode) {
      startPolling();
    } else {
      connectSSE();
    }

    const onOnline = () => {
      setConnectionStatus('reconnecting');
      fetchState();
    };
    const onOffline = () => {
      setConnectionStatus('disconnected');
      startPolling();
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    return () => {
      closed = true;
      es?.close();
      stopPolling();
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, [fetchState]);

  // 250ms local tick for smooth countdowns
  useEffect(() => {
    setNowMs(Date.now());
    const t = setInterval(() => {
      setNowMs(Date.now());
    }, 250);
    return () => clearInterval(t);
  }, []);

  const serverNowMs = nowMs + serverOffsetMs;

  return {
    state,
    connectionStatus,
    serverNowMs,
    refresh: fetchState,
  };
}
