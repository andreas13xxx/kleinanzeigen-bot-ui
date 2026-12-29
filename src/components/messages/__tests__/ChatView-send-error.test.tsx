import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const h = vi.hoisted(() => ({ post: vi.fn(), toast: vi.fn() }));

vi.mock('@/lib/api/client', async (orig) => {
  const actual = await orig<typeof import('@/lib/api/client')>();
  return {
    ...actual,
    api: {
      get: async (url: string) => {
        if (url.startsWith('/api/messages/c1')) return detail;
        return {};
      },
      post: h.post,
    },
  };
});
vi.mock('@/hooks/useMessages', async (orig) => ({
  ...(await orig<typeof import('@/hooks/useMessages')>()),
  useResponderStatus: () => ({ data: undefined }),
  useResponderControl: () => ({ mutate: vi.fn() }),
}));
vi.mock('@/components/ui', async (orig) => ({ ...(await orig<typeof import('@/components/ui')>()), useToast: () => ({ toast: h.toast }) }));
vi.mock('@/components/bot/BotBanner', () => ({ BotBanner: () => null }));
vi.mock('../ChatAdMenu', () => ({ ChatAdMenu: () => null }));

import { ChatView } from '../ChatView';
import { ApiError } from '@/lib/api/client';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const detail = { conversationId: 'c1', role: 'Seller', buyerName: 'Anna', sellerName: 'Ich', adTitle: 'Fahrrad', adPriceInEuroCent: 0, adStatus: 'ACTIVE', messages: [] };

let root: Root;
let host: HTMLElement;

Element.prototype.scrollIntoView = vi.fn();  // jsdom has none

async function sendHello() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
  await act(async () => { root.render(<QueryClientProvider client={client}><ChatView conversationId="c1" /></QueryClientProvider>); });
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  const ta = host.querySelector('textarea') as HTMLTextAreaElement;
  await act(async () => {
    Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(ta, 'Hallo');
    ta.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await act(async () => { ta.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true })); });
  await act(async () => { await vi.advanceTimersByTimeAsync(1); });
  return ta;
}

beforeEach(() => {
  vi.useFakeTimers();
  h.post.mockReset();
  h.toast.mockReset();
});
afterEach(async () => {
  await act(async () => { root.unmount(); });
  host.remove();
  vi.useRealTimers();
});

describe('ChatView when sending fails', () => {
  it('shows the reason in an error toast and restores the draft', async () => {
    h.post.mockRejectedValue(new ApiError(502, 'Gateway API Fehler: 400 Bad Request - Nachricht zu lang', { detail: 'Gateway API Fehler: 400 Bad Request - Nachricht zu lang', reason: 'Nachricht zu lang' }));
    const ta = await sendHello();
    expect(h.toast).toHaveBeenCalledWith('error', 'Nachricht zu lang');
    expect(ta.value).toBe('Hallo');
  });

  it('falls back to a short text when the server names no reason', async () => {
    h.post.mockRejectedValue(new ApiError(502, 'Gateway API Fehler: 500 Internal Server Error', { detail: 'Gateway API Fehler: 500 Internal Server Error' }));
    await sendHello();
    expect(h.toast).toHaveBeenCalledWith('error', 'Nachricht konnte nicht gesendet werden');
  });
});
