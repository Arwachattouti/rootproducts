import { afterEach, describe, expect, it, vi } from 'vitest';
import { readHeaders, writeHeaders } from './csrf';

afterEach(() => { vi.unstubAllGlobals(); localStorage.clear(); });

describe('en-têtes administrateur', () => {
  it('préserve le jeton bearer des anciennes sessions pour les lectures sans appeler le jeton CSRF', () => {
    localStorage.setItem('token', 'ancien-jeton');
    const fetchMock = vi.fn();
    vi.stubGlobal('fetch', fetchMock);
    expect(readHeaders().Authorization).toBe('Bearer ancien-jeton');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('demande le jeton même quand le cookie de session HttpOnly est invisible', async () => {
    const fetchMock = vi.fn(async () => new Response(JSON.stringify({ csrfToken: 'jeton-test' }), { status: 200, headers: { 'Content-Type': 'application/json' } }));
    vi.stubGlobal('fetch', fetchMock);
    expect(document.cookie).not.toContain('jwt=');
    const headers = await writeHeaders();
    expect(fetchMock).toHaveBeenCalledWith('/api/csrf-token', { credentials: 'include' });
    expect(headers['x-csrf-token']).toBe('jeton-test');
  });

  it('ne lance pas l’écriture si le jeton ne peut pas être préparé', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => new Response('{}', { status: 503 })));
    await expect(writeHeaders()).rejects.toThrow('Impossible de préparer la requête');
  });
});
