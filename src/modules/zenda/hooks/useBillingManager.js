import { useState, useCallback } from 'react';
import {
  getPendingApprovals as getPendingService,
  getAllOrganizationsBillingStatus as getOrganizationsService,
  getFacturasByOrganizacion as getFacturasService,
  validarPagoManager,
  generarFacturaManual as generarFacturaService,
  getComprobanteSignedUrl as getSignedUrlService,
  getBillingConfig as getBillingConfigService,
  updateBillingConfig as updateBillingConfigService,
  getGlobalBillingConfig as getGlobalBillingConfigService,
  updateGlobalBillingConfig as updateGlobalBillingConfigService,
} from '@/modules/zenda/services/billingManagerService';
import { useProjectAuth } from '@/context/ProjectAuthContext';
import { toast } from 'sonner';

export function useBillingManager() {
  const { supportProfile } = useProjectAuth();
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [needsMigration, setNeedsMigration] = useState(false);

  // Obtener comprobante con URL firmada o pública
  const getComprobanteSignedUrl = useCallback(async (filePath) => {
    return await getSignedUrlService(filePath);
  }, []);

  // Cargar aprobaciones pendientes
  const fetchPendingApprovals = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getPendingService();
      if (res.needsMigration) {
        setNeedsMigration(true);
      }
      return res;
    } catch (err) {
      toast.error('Error al cargar comprobantes pendientes', {
        description: err.message,
      });
      return { data: [], needsMigration: false, error: err };
    } finally {
      setLoading(false);
    }
  }, []);

  // Cargar estado de todas las organizaciones
  const fetchOrganizationsBilling = useCallback(async () => {
    setLoading(true);
    try {
      const res = await getOrganizationsService();
      if (res.needsMigration) {
        setNeedsMigration(true);
      }
      return res;
    } catch (err) {
      toast.error('Error al consultar estado de facturación', {
        description: err.message,
      });
      return { data: [], needsMigration: false, error: err };
    } finally {
      setLoading(false);
    }
  }, []);

  // Cargar facturas de una organización
  const fetchFacturasOrg = useCallback(async (orgId) => {
    try {
      return await getFacturasService(orgId);
    } catch (err) {
      toast.error('Error al cargar historial de facturas', {
        description: err.message,
      });
      return { data: [], error: err };
    }
  }, []);

  // Validar o Rechazar pago
  const validarPago = useCallback(
    async (invoiceId, esValido, notas = '', organizacionId = null) => {
      setActionLoading(true);
      try {
        const validadorNombre = supportProfile?.nombre
          ? `${supportProfile.nombre} (Soporte Central)`
          : 'Soporte Central';

        const result = await validarPagoManager({
          invoiceId,
          esValido,
          notas,
          organizacionId,
          validadorNombre,
        });

        toast.success(
          esValido ? '¡Pago aprobado exitosamente!' : 'Comprobante rechazado',
          {
            description: esValido
              ? 'La organización y sus rutas han quedado al día.'
              : 'Se notificará al administrador para que adjunte un nuevo soporte.',
          }
        );

        return result;
      } catch (err) {
        toast.error('Error al procesar validación de pago', {
          description: err.message,
        });
        throw err;
      } finally {
        setActionLoading(false);
      }
    },
    [supportProfile]
  );

  // Generar factura manual
  const generarFacturaManual = useCallback(async (orgId, fechaCorte = null) => {
    setActionLoading(true);
    try {
      const res = await generarFacturaService({ orgId, fechaCorte });
      toast.success('Factura generada exitosamente', {
        description: `Período ${res.periodo_mes}/${res.periodo_anio} por un total de $${Number(
          res.total
        ).toLocaleString('es-CO')} COP.`,
      });
      return res;
    } catch (err) {
      toast.error('Error al generar factura manual', {
        description: err.message,
      });
      throw err;
    } finally {
      setActionLoading(false);
    }
  }, []);

  return {
    loading,
    actionLoading,
    needsMigration,
    setNeedsMigration,
    getComprobanteSignedUrl,
    fetchPendingApprovals,
    fetchOrganizationsBilling,
    fetchFacturasOrg,
    validarPago,
    generarFacturaManual,
    getBillingConfig: getBillingConfigService,
    updateBillingConfig: updateBillingConfigService,
    getGlobalBillingConfig: getGlobalBillingConfigService,
    updateGlobalBillingConfig: updateGlobalBillingConfigService,
  };
}
