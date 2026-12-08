'use client';

import React, { useState } from 'react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { getApiUrl } from '@/lib/utils';
import { useAuth } from '@/lib/auth/AuthProvider';
import { supabase } from '@/lib/supabase';
import { isUseSupabase } from '@/lib/adapters';

interface ConfirmParentPinModalProps {
  isOpen: boolean;
  actionTitle?: string;
  onSuccess: () => void;
  onCancel: () => void;
}

export function ConfirmParentPinModal({
  isOpen,
  actionTitle = 'Confirmación Parental Requerida',
  onSuccess,
  onCancel,
}: ConfirmParentPinModalProps) {
  const { session } = useAuth();
  const [pin, setPin] = useState(['', '', '', '']);
  const [error, setError] = useState<string | null>(null);
  const [resetMsg, setResetMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  // verify: pedir el PIN · create/confirm: primera vez, todavía no hay PIN guardado
  const [mode, setMode] = useState<'verify' | 'create' | 'confirm'>('verify');
  const [firstPin, setFirstPin] = useState('');

  if (!isOpen) return null;

  const clearPin = () => {
    setPin(['', '', '', '']);
    document.getElementById('confirm-pin-input-0')?.focus();
  };

  const handleChange = (index: number, value: string) => {
    if (!/^\d*$/.test(value)) return;
    const newPin = [...pin];
    newPin[index] = value.slice(-1);
    setPin(newPin);
    setError(null);
    setResetMsg(null);

    // Auto-focus next field
    if (value && index < 3) {
      const nextInput = document.getElementById(`confirm-pin-input-${index + 1}`);
      nextInput?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace' && !pin[index] && index > 0) {
      const prevInput = document.getElementById(`confirm-pin-input-${index - 1}`);
      prevInput?.focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const fullPin = pin.join('');
    if (fullPin.length !== 4) {
      setError('Introduce los 4 dígitos del PIN.');
      return;
    }

    setLoading(true);
    setError(null);
    setResetMsg(null);

    try {
      // Modo demo (StaticAdapter): no hay PIN real; se mantiene el flujo sin bloquear.
      if (!isUseSupabase()) {
        onSuccess();
        return;
      }

      if (mode === 'create') {
        setFirstPin(fullPin);
        setMode('confirm');
        clearPin();
        return;
      }

      if (mode === 'confirm') {
        if (fullPin !== firstPin) {
          setError('Los dos PIN no coinciden. Vuelve a elegir uno con calma.');
          setFirstPin('');
          setMode('create');
          clearPin();
          return;
        }
        const { error: setErr } = await supabase.rpc('set_parent_pin', { p_pin: fullPin });
        if (setErr) {
          setError('No se ha podido guardar el PIN. Inténtalo de nuevo en unos minutos.');
          clearPin();
          return;
        }
        onSuccess();
        return;
      }

      // Verificación en la base de datos (hash bcrypt y pausa tras 5 intentos).
      const { data, error: rpcError } = await supabase.rpc('verify_parent_pin', { p_pin: fullPin });
      if (rpcError || !data) {
        setError('No se ha podido comprobar el PIN. Revisa tu conexión e inténtalo de nuevo.');
        clearPin();
        return;
      }
      if (data.ok) {
        onSuccess();
        return;
      }
      if (data.code === 'no_pin') {
        setMode('create');
        setResetMsg('Todavía no tienes PIN parental. Elige ahora 4 números que recuerdes.');
        clearPin();
        return;
      }
      setError(data.error ?? 'El PIN no coincide. Puedes intentarlo de nuevo con calma.');
      clearPin();
    } catch {
      // Nunca se da el PIN por bueno si no se ha podido comprobar.
      setError('No se ha podido comprobar el PIN. Revisa tu conexión e inténtalo de nuevo.');
      clearPin();
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async () => {
    const targetEmail = session?.email || 'padre@mira.app';
    setLoading(true);
    setError(null);
    setResetMsg(null);

    try {
      if (isUseSupabase()) {
        const origin = typeof window !== 'undefined' ? window.location.origin : 'https://miratea.es';
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(targetEmail, {
          redirectTo: `${origin}/dashboard/family`,
        });

        if (resetErr) {
          setError(resetErr.message);
        } else {
          setResetMsg(`Hemos enviado un enlace de recuperación seguro (válido durante 15 minutos) a ${targetEmail}. Revisa tu bandeja de entrada.`);
        }
      } else {
        const res = await fetch(getApiUrl('/api/auth/reset-pin'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'request_reset', email: targetEmail }),
        }).catch(() => null);
        const data = await res?.json().catch(() => null);
        setResetMsg(data?.message || `[Modo Demo / Estático]: Solicitud procesada para ${targetEmail}.`);
      }
    } catch {
      setResetMsg(`[Modo Demo / Estático]: Solicitud procesada para ${targetEmail}.`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-900/50 backdrop-blur-sm p-4 animate-fade-in">
      <Card className="w-full max-w-sm border-bloom-200 bg-[#FAF9F7] shadow-2xl">
        <CardHeader className="text-center pb-2">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-bloom-100 text-bloom-600">
            <span className="text-2xl">🔒</span>
          </div>
          <CardTitle className="text-xl text-stone-800 font-serif">
            {mode === 'verify' ? actionTitle : 'Crea tu PIN parental'}
          </CardTitle>
          <p className="text-xs text-stone-500 mt-1">
            {mode === 'verify' && 'Introduce tu PIN parental de 4 dígitos para confirmar esta acción.'}
            {mode === 'create' && 'Elige 4 números. Te los pediremos antes de las acciones delicadas.'}
            {mode === 'confirm' && 'Escribe de nuevo los mismos 4 números para confirmarlo.'}
          </p>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex justify-center gap-2">
              {pin.map((digit, index) => (
                <input
                  key={index}
                  id={`confirm-pin-input-${index}`}
                  type="password"
                  inputMode="numeric"
                  maxLength={1}
                  value={digit}
                  onChange={(e) => handleChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  className="h-12 w-12 rounded-xl border border-stone-300 bg-white text-center text-xl font-bold text-stone-800 shadow-sm focus:border-bloom-400 focus:outline-none focus:ring-2 focus:ring-bloom-300"
                  autoFocus={index === 0}
                />
              ))}
            </div>

            {mode === 'verify' && (
            <div className="text-center">
              <button
                type="button"
                onClick={handleForgotPassword}
                className="text-[11px] font-semibold text-bloom-600 hover:text-bloom-700 underline underline-offset-2"
                disabled={loading}
              >
                ¿Olvidaste tu PIN? Recibir correo de recuperación
              </button>
            </div>
            )}

            {error && (
              <p className="text-center text-xs font-medium text-rose-700 bg-rose-50 p-2 rounded-lg border border-rose-100">
                {error}
              </p>
            )}

            {resetMsg && (
              <p className="text-center text-xs font-medium text-emerald-600 bg-emerald-50 p-2 rounded-lg border border-emerald-200">
                {resetMsg}
              </p>
            )}

            <div className="flex gap-2 pt-2">
              <Button
                type="button"
                variant="ghost"
                onClick={onCancel}
                className="flex-1 border-stone-300 text-stone-600 hover:bg-stone-100"
                disabled={loading}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                className="flex-1 bg-bloom-500 text-white hover:bg-bloom-600"
                disabled={loading || pin.join('').length !== 4}
              >
                {loading ? 'Comprobando...' : mode === 'create' ? 'Continuar' : mode === 'confirm' ? 'Guardar PIN' : 'Confirmar'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
