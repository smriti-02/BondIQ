import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { api, ApiError } from '../src/api/client';
import { AuthProvider, useAuth } from '../src/contexts/AuthContext';
import { ThemeProvider } from '../src/contexts/ThemeContext';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let activeContainer: HTMLElement | null = null;
let activeRoot: Root | null = null;

function flushPromises(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 15));
}

function AuthProbe() {
  const { isInitializing, isAuthenticated, user } = useAuth();
  return (
    <div
      data-testid="auth-probe"
      data-init={String(isInitializing)}
      data-auth={String(isAuthenticated)}
      data-email={user?.email ?? ''}
    />
  );
}

afterEach(async () => {
  if (activeRoot) {
    await act(async () => {
      activeRoot?.unmount();
    });
    activeRoot = null;
  }
  if (activeContainer) {
    activeContainer.remove();
    activeContainer = null;
  }
  vi.restoreAllMocks();
});

describe('Frontend auth refresh & React StrictMode initialization', () => {
  it('api.refresh() normalizes HTTP 204 responses to null and includes credentials', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response(null, { status: 204 }));
    vi.stubGlobal('fetch', fetchMock);

    const result = await api.refresh();
    expect(result).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('/api/auth/refresh');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('include');
  });

  it('AuthProvider handles null refresh as logged-out and deduplicates React StrictMode double-effect', async () => {
    let resolveRefresh!: (val: null) => void;
    const refreshSpy = vi.spyOn(api, 'refresh').mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveRefresh = resolve;
        })
    );

    activeContainer = document.createElement('div');
    document.body.appendChild(activeContainer);
    activeRoot = createRoot(activeContainer);

    await act(async () => {
      activeRoot!.render(
        <React.StrictMode>
          <ThemeProvider>
            <AuthProvider>
              <AuthProbe />
            </AuthProvider>
          </ThemeProvider>
        </React.StrictMode>
      );
    });

    // StrictMode replays effects twice, but shared init promise invokes api.refresh only once
    expect(refreshSpy).toHaveBeenCalledTimes(1);

    const probeBefore = activeContainer.querySelector('[data-testid="auth-probe"]')!;
    expect(probeBefore.getAttribute('data-init')).toBe('true');

    await act(async () => {
      resolveRefresh(null);
      await flushPromises();
    });

    const probeAfter = activeContainer.querySelector('[data-testid="auth-probe"]')!;
    expect(probeAfter.getAttribute('data-init')).toBe('false');
    expect(probeAfter.getAttribute('data-auth')).toBe('false');
    expect(probeAfter.getAttribute('data-email')).toBe('');
  });

  it('AuthProvider restores session under React StrictMode with a single refresh call', async () => {
    const refreshSpy = vi.spyOn(api, 'refresh').mockResolvedValue({
      accessToken: 'fresh-jwt-token',
      user: {
        id: 'u-1',
        fullName: 'Wrappit Analyst',
        email: 'analyst@wrappit.app',
        role: 'USER',
        themePreference: 'light',
        createdAt: '2026-01-01T00:00:00.000Z',
      },
    });

    activeContainer = document.createElement('div');
    document.body.appendChild(activeContainer);
    activeRoot = createRoot(activeContainer);

    await act(async () => {
      activeRoot!.render(
        <React.StrictMode>
          <ThemeProvider>
            <AuthProvider>
              <AuthProbe />
            </AuthProvider>
          </ThemeProvider>
        </React.StrictMode>
      );
      await flushPromises();
    });

    expect(refreshSpy).toHaveBeenCalledTimes(1);
    const probe = activeContainer.querySelector('[data-testid="auth-probe"]')!;
    expect(probe.getAttribute('data-init')).toBe('false');
    expect(probe.getAttribute('data-auth')).toBe('true');
    expect(probe.getAttribute('data-email')).toBe('analyst@wrappit.app');
  });

  it('does not loop on 401 when refresh returns null', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 })) // initial AuthProvider mount refresh
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 'UNAUTHORIZED', message: 'Expired' } }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      ) // protected request
      .mockResolvedValueOnce(new Response(null, { status: 204 })); // unauthorized handler refresh
    vi.stubGlobal('fetch', fetchMock);

    activeContainer = document.createElement('div');
    document.body.appendChild(activeContainer);
    activeRoot = createRoot(activeContainer);

    await act(async () => {
      activeRoot!.render(
        <ThemeProvider>
          <AuthProvider>
            <AuthProbe />
          </AuthProvider>
        </ThemeProvider>
      );
      await flushPromises();
    });

    await act(async () => {
      await expect(api.listBonds()).rejects.toBeInstanceOf(ApiError);
      await flushPromises();
    });
    // 1 initial refresh + 1 protected /bonds + 1 retry refresh (no infinite loop)
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });

  it('retries a 401 protected request once when refresh succeeds', async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(null, { status: 204 })) // initial mount
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { code: 'TOKEN_EXPIRED', message: 'Expired' } }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        })
      ) // initial protected request fails 401
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            accessToken: 'rotated-jwt',
            user: {
              id: 'u-2',
              fullName: 'Retry Analyst',
              email: 'retry@wrappit.app',
              role: 'USER',
              themePreference: 'light',
              createdAt: '2026-01-01T00:00:00.000Z',
            },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } }
        )
      ) // refresh succeeds
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ bonds: [] }), {
          status: 200,
          headers: { 'Content-Type': 'application/json' },
        })
      ); // retried protected request succeeds
    vi.stubGlobal('fetch', fetchMock);

    activeContainer = document.createElement('div');
    document.body.appendChild(activeContainer);
    activeRoot = createRoot(activeContainer);

    await act(async () => {
      activeRoot!.render(
        <ThemeProvider>
          <AuthProvider>
            <AuthProbe />
          </AuthProvider>
        </ThemeProvider>
      );
      await flushPromises();
    });

    let result: Awaited<ReturnType<typeof api.listBonds>> | undefined;
    await act(async () => {
      result = await api.listBonds();
      await flushPromises();
    });

    expect(result?.bonds).toEqual([]);
    expect(fetchMock).toHaveBeenCalledTimes(4);
    const retryHeaders = (fetchMock.mock.calls[3]?.[1] as RequestInit)?.headers as Record<
      string,
      string
    >;
    expect(retryHeaders['Authorization']).toBe('Bearer rotated-jwt');
  });
});
