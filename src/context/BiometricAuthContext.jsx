import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import {
  isBiometricsAvailable,
  hasRegisteredBiometrics,
  hasConfiguredPin,
  setMasterPin,
  verifyMasterPin,
  verifyBiometrics,
  registerBiometrics,
} from '@/lib/biometrics';
import {
  encryptVault,
  decryptVault,
  hasExistingVault,
} from '@/lib/cryptoStorage';
import { DEFAULT_PROJECT_TEMPLATES } from '@/lib/projectRegistry';
import { toast } from 'sonner';

const BiometricAuthContext = createContext(null);

export function BiometricAuthProvider({ children }) {
  const [isLocked, setIsLocked] = useState(true);
  const [isConfigured, setIsConfigured] = useState(false);
  const [isBiometricSupported, setIsBiometricSupported] = useState(false);
  const [hasBiometrics, setHasBiometrics] = useState(false);
  const [sessionSecret, setSessionSecret] = useState(null);
  const [decryptedProjects, setDecryptedProjects] = useState([]);
  const [loading, setLoading] = useState(true);

  // Check device capabilities on mount
  useEffect(() => {
    async function checkCapabilities() {
      const bioAvailable = await isBiometricsAvailable();
      const bioRegistered = hasRegisteredBiometrics();
      const pinConfigured = hasConfiguredPin();
      const vaultExists = hasExistingVault();

      setIsBiometricSupported(bioAvailable);
      setHasBiometrics(bioRegistered);
      setIsConfigured(pinConfigured || vaultExists);
      setLoading(false);
    }
    checkCapabilities();
  }, []);

  // Lock session and wipe memory secret
  const lock = useCallback(() => {
    setIsLocked(true);
    setSessionSecret(null);
    setDecryptedProjects([]);
    toast.info('Sesión bloqueada por seguridad');
  }, []);

  // First-time setup: Sets Master PIN + optionally registers biometrics + seeds initial projects
  const setupInitialSecurity = async (pin, enableBiometrics = true) => {
    try {
      await setMasterPin(pin);
      let bioSuccess = false;
      if (enableBiometrics && isBiometricSupported) {
        try {
          await registerBiometrics();
          setHasBiometrics(true);
          bioSuccess = true;
        } catch (e) {
          console.warn('Registro biométrico omitido/fallido:', e);
        }
      }

      // Encrypt initial default seed projects with the PIN
      await encryptVault(DEFAULT_PROJECT_TEMPLATES, pin);
      setSessionSecret(pin);
      setDecryptedProjects(DEFAULT_PROJECT_TEMPLATES);
      setIsConfigured(true);
      setIsLocked(false);

      toast.success('Bóveda de Orbit Manager configurada con éxito', {
        description: bioSuccess ? 'Biometría y PIN activados' : 'PIN Maestro activado',
      });
      return true;
    } catch (err) {
      toast.error('Error configurando la bóveda:', { description: err.message });
      throw err;
    }
  };

  // Unlock with Master PIN
  const unlockWithPin = async (pin) => {
    try {
      const isValid = await verifyMasterPin(pin);
      if (!isValid) {
        toast.error('PIN incorrecto');
        return false;
      }

      const projects = await decryptVault(pin);
      setSessionSecret(pin);
      setDecryptedProjects(projects || DEFAULT_PROJECT_TEMPLATES);
      setIsLocked(false);
      toast.success('Bóveda desbloqueada');
      return true;
    } catch (err) {
      toast.error('Error al desencriptar bóveda', { description: err.message });
      return false;
    }
  };

  // Unlock with Biometrics
  const unlockWithBiometrics = async () => {
    try {
      const authenticated = await verifyBiometrics();
      if (!authenticated) {
        toast.error('Verificación biométrica fallida');
        return false;
      }

      // Biometrics verified: If we have an active pin, we use it, or fallback to prompt
      // For pure WebAuthn without server-side KMS, the PIN is the encryption key.
      return true;
    } catch (err) {
      console.error(err);
      toast.error('Error en biometría', { description: err.message });
      return false;
    }
  };

  // Save updated projects into encrypted storage
  const persistProjects = async (newProjectsList) => {
    if (!sessionSecret) {
      toast.error('No hay sesión activa para encriptar cambios');
      return false;
    }
    await encryptVault(newProjectsList, sessionSecret);
    setDecryptedProjects(newProjectsList);
    return true;
  };

  return (
    <BiometricAuthContext.Provider
      value={{
        isLocked,
        isConfigured,
        isBiometricSupported,
        hasBiometrics,
        decryptedProjects,
        loading,
        lock,
        setupInitialSecurity,
        unlockWithPin,
        unlockWithBiometrics,
        persistProjects,
      }}
    >
      {children}
    </BiometricAuthContext.Provider>
  );
}

export const useBiometricAuth = () => useContext(BiometricAuthContext);
