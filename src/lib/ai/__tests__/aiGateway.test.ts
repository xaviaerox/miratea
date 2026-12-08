import { describe, it, expect, vi, beforeEach } from 'vitest';

const invoke = vi.fn();
let useSupabase = false;

vi.mock('@/lib/supabase', () => ({ supabase: { functions: { invoke: (...args: unknown[]) => invoke(...args) } } }));
vi.mock('@/lib/adapters', () => ({ isUseSupabase: () => useSupabase }));

import { callAi } from '@/lib/ai/aiGateway';

describe('aiGateway — callAi', () => {
  beforeEach(() => {
    invoke.mockReset();
    vi.unstubAllGlobals();
  });

  it('en modo Supabase usa la Edge Function y no llama a /api', async () => {
    useSupabase = true;
    invoke.mockResolvedValue({ data: { text: 'hola', source: 'ai' }, error: null });
    const fetchSpy = vi.fn();
    vi.stubGlobal('fetch', fetchSpy);

    const res = await callAi('companion-chat', { message: 'hola' });

    expect(invoke).toHaveBeenCalledWith('companion-chat', { body: { message: 'hola' } });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(res?.text).toBe('hola');
  });

  it('si la Edge Function falla, prueba la ruta /api equivalente', async () => {
    useSupabase = true;
    invoke.mockResolvedValue({ data: null, error: new Error('down') });
    const fetchSpy = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ text: '{"microtasks":[]}' }) });
    vi.stubGlobal('fetch', fetchSpy);

    const res = await callAi('decompose', { prompt: 'meta' });

    expect(fetchSpy).toHaveBeenCalledWith('/api/decompose', expect.objectContaining({ method: 'POST' }));
    expect(res?.text).toBe('{"microtasks":[]}');
  });

  it('devuelve null si nada responde, para que la pantalla use su respaldo', async () => {
    useSupabase = false;
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')));

    expect(await callAi('decompose', { prompt: 'meta' })).toBeNull();
    expect(invoke).not.toHaveBeenCalled();
  });
});
