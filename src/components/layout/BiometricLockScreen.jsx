import React, { useState, useEffect } from 'react';
import { useBiometricAuth } from '@/context/BiometricAuthContext';
import { Fingerprint, Lock, KeyRound, ShieldCheck, ArrowRight, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export function BiometricLockScreen() {
  const {
    isConfigured,
    isBiometricSupported,
    hasBiometrics,
    setupInitialSecurity,
    unlockWithPin,
    unlockWithBiometrics,
  } = useBiometricAuth();

  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [enableBio, setEnableBio] = useState(true);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Auto-prompt biometrics if already configured and supported
  useEffect(() => {
    if (isConfigured && hasBiometrics) {
      handleBiometricUnlock();
    }
  }, [isConfigured, hasBiometrics]);

  const handleBiometricUnlock = async () => {
    setLoading(true);
    setErrorMsg('');
    try {
      const ok = await unlockWithBiometrics();
      if (!ok) {
        setErrorMsg('Autenticación biométrica no completada. Usa tu PIN.');
      }
    } catch (err) {
      setErrorMsg(err.message || 'Error biométrico');
    } finally {
      setLoading(false);
    }
  };

  const handlePinUnlock = async (e) => {
    e.preventDefault();
    if (!pin || pin.length < 4) {
      setErrorMsg('Ingresa un PIN de al menos 4 dígitos');
      return;
    }
    setLoading(true);
    setErrorMsg('');
    const ok = await unlockWithPin(pin);
    if (!ok) {
      setErrorMsg('PIN incorrecto. Intenta nuevamente.');
    }
    setLoading(false);
  };

  const handleSetup = async (e) => {
    e.preventDefault();
    if (pin.length < 4) {
      setErrorMsg('El PIN debe tener al menos 4 dígitos');
      return;
    }
    if (pin !== confirmPin) {
      setErrorMsg('Los PIN ingresados no coinciden');
      return;
    }

    setLoading(true);
    setErrorMsg('');
    try {
      await setupInitialSecurity(pin, enableBio);
    } catch (err) {
      setErrorMsg(err.message || 'Error al configurar bóveda');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950 text-slate-100 selection:bg-indigo-500">
      {/* Background ambient glow */}
      <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-96 h-96 bg-indigo-600/15 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute bottom-1/4 left-1/3 w-64 h-64 bg-cyan-600/10 rounded-full blur-3xl pointer-events-none" />

      <div className="relative w-full max-w-sm rounded-3xl border border-slate-800/90 bg-slate-900/80 backdrop-blur-xl p-6 sm:p-8 shadow-2xl text-center space-y-6">
        {/* Orbit Brand Header */}
        <div className="flex flex-col items-center space-y-2">
          <div className="relative flex items-center justify-center h-16 w-16 rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-600 text-white shadow-lg shadow-indigo-500/30">
            <Fingerprint className="h-9 w-9 animate-pulse" />
            <div className="absolute -top-1 -right-1 h-3.5 w-3.5 rounded-full bg-cyan-400 border-2 border-slate-900" />
          </div>
          <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight text-white mt-1">
            Orbit Manager
          </h1>
          <p className="text-xs text-slate-400 max-w-xs">
            {isConfigured
              ? 'Bóveda Cifrada en Dispositivo — Desbloquea para continuar'
              : 'Configuración de Seguridad Inicial — Tus llaves estarán cifradas'}
          </p>
        </div>

        {errorMsg && (
          <div className="p-3 bg-red-500/10 border border-red-500/25 rounded-xl text-xs text-red-400 font-medium">
            {errorMsg}
          </div>
        )}

        {isConfigured ? (
          // UNLOCK SCREEN
          <div className="space-y-4">
            {isBiometricSupported && (
              <Button
                type="button"
                variant="primary"
                size="lg"
                className="w-full flex items-center justify-center gap-2.5 font-semibold"
                onClick={handleBiometricUnlock}
                loading={loading}
              >
                <Fingerprint className="h-5 w-5" />
                Desbloquear con Biometría
              </Button>
            )}

            <div className="relative flex items-center justify-center py-2">
              <div className="border-t border-slate-800 w-full" />
              <span className="bg-slate-900 px-3 text-[11px] text-slate-500 uppercase tracking-widest font-mono">
                o ingresa tu PIN
              </span>
            </div>

            <form onSubmit={handlePinUnlock} className="space-y-3">
              <Input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={8}
                placeholder="Ingresa tu PIN Maestro"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="text-center tracking-widest text-lg font-mono"
                autoFocus={!hasBiometrics}
              />
              <Button
                type="submit"
                variant="default"
                className="w-full"
                loading={loading}
              >
                Desbloquear Bóveda
              </Button>
            </form>
          </div>
        ) : (
          // FIRST TIME ONBOARDING SETUP
          <form onSubmit={handleSetup} className="space-y-4 text-left">
            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                Crea tu PIN Maestro
              </label>
              <Input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={8}
                placeholder="Ej. 123456"
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                className="text-center tracking-widest text-lg font-mono"
                required
              />
              <span className="text-[11px] text-slate-500 mt-1 block">
                Este PIN se usará para derivar la clave AES-256 en tu navegador.
              </span>
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-300 block mb-1.5">
                Confirma tu PIN
              </label>
              <Input
                type="password"
                inputMode="numeric"
                pattern="[0-9]*"
                maxLength={8}
                placeholder="Repite tu PIN"
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                className="text-center tracking-widest text-lg font-mono"
                required
              />
            </div>

            {isBiometricSupported && (
              <label className="flex items-center gap-3 p-3 rounded-xl bg-slate-800/60 border border-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={enableBio}
                  onChange={(e) => setEnableBio(e.target.checked)}
                  className="rounded text-indigo-600 focus:ring-indigo-500 h-4 w-4 bg-slate-900 border-slate-700"
                />
                <div className="text-xs">
                  <span className="font-semibold text-white block">Activar Biometría</span>
                  <span className="text-slate-400 text-[11px]">
                    Touch ID / Face ID / Huella para accesos rápidos.
                  </span>
                </div>
              </label>
            )}

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full mt-2 font-semibold"
              loading={loading}
            >
              Configurar y Comenzar
              <ArrowRight className="h-4 w-4 ml-2" />
            </Button>
          </form>
        )}

        {/* Security Assurance Footer */}
        <div className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
          <span>Zero-Knowledge: Las llaves nunca salen de tu dispositivo</span>
        </div>
      </div>
    </div>
  );
}
