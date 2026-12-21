import { supabase } from '@/modules/zenda/lib/zendaClient';
import { getBillingCutoffContext } from '@/modules/zenda/lib/billingCutoff';
import { logAuditAction } from './auditoriaService';

/**
 * Obtener detalle de rutas / vendedores de una organización para desglose de facturación
 */
export async function getOrganizationRoutesBreakdown(organizacionId) {
  if (!organizacionId) return [];
  const { data, error } = await supabase
    .from('profiles')
    .select('id, nombre, apellido, email, telefono, rol, activo, created_at')
    .eq('organizacion_id', organizacionId)
    .neq('rol', 'admin')
    .order('created_at', { ascending: true });

  if (error) throw error;
  return data || [];
}

/**
 * Obtener facturas pendientes de aprobación (Bandeja de Validación)
 */
export async function getPendingApprovals() {
  // 1. Intentar primero con la RPC segura
  try {
    const { data, error } = await supabase.rpc('billing_get_pending_approvals');
    if (!error && data) {
      return { data, needsMigration: false, error: null };
    }
    // Si la tabla no existe en el motor
    if (error?.code === '42P01') {
      return { data: [], needsMigration: true, error };
    }
  } catch (err) {
    if (err?.code === '42P01') {
      return { data: [], needsMigration: true, error: err };
    }
  }

  // 2. Fallback mediante consulta relacional directa a billing_invoices
  try {
    const { data: invData, error: invError } = await supabase
      .from('billing_invoices')
      .select(`
        id,
        periodo_mes,
        periodo_anio,
        num_vendedores,
        precio_unitario,
        total,
        estado,
        comprobante_url,
        referencia_pago,
        fecha_confirmacion_cliente,
        organizacion_id
      `)
      .eq('estado', 'confirmado_cliente')
      .order('fecha_confirmacion_cliente', { ascending: true });

    if (invError) {
      if (invError.code === '42P01') {
        return { data: [], needsMigration: true, error: invError };
      }
      throw invError;
    }

    if (!invData || invData.length === 0) {
      return { data: [], needsMigration: false, error: null };
    }

    // Enriquecer con datos de organizaciones y administradores
    const orgIds = [...new Set(invData.map((i) => i.organizacion_id).filter(Boolean))];
    const { data: orgsData } = await supabase
      .from('organizaciones')
      .select('id, nombre, admin_id, telefono, email_contacto')
      .in('id', orgIds);

    const orgMap = new Map((orgsData || []).map((o) => [o.id, o]));
    const adminIds = [...new Set((orgsData || []).map((o) => o.admin_id).filter(Boolean))];

    let adminMap = new Map();
    if (adminIds.length > 0) {
      const { data: admins } = await supabase
        .from('profiles')
        .select('id, nombre, apellido')
        .in('id', adminIds);
      adminMap = new Map((admins || []).map((a) => [a.id, a]));
    }

    const enriched = invData.map((inv) => {
      const org = orgMap.get(inv.organizacion_id);
      const admin = org?.admin_id ? adminMap.get(org.admin_id) : null;
      return {
        invoice_id: inv.id,
        periodo_mes: inv.periodo_mes,
        periodo_anio: inv.periodo_anio,
        num_vendedores: inv.num_vendedores || 0,
        precio_unitario: inv.precio_unitario || 40000,
        total: inv.total || 0,
        estado: inv.estado,
        comprobante_url: inv.comprobante_url,
        referencia_pago: inv.referencia_pago,
        fecha_confirmacion_cliente: inv.fecha_confirmacion_cliente,
        organizacion_id: inv.organizacion_id,
        organizacion_nombre: org?.nombre || 'Organización desconocida',
        admin_nombre: admin ? `${admin.nombre || ''} ${admin.apellido || ''}`.trim() : 'Sin asignar',
        admin_email: org?.email_contacto || '—',
        admin_telefono: org?.telefono || '—',
      };
    });

    return { data: enriched, needsMigration: false, error: null };
  } catch (err) {
    if (err?.code === '42P01') {
      return { data: [], needsMigration: true, error: err };
    }
    console.error('Error en getPendingApprovals:', err);
    throw err;
  }
}

/**
 * Obtener estado global de facturación de todas las organizaciones
 */
export async function getAllOrganizationsBillingStatus() {
  // 1. Intentar RPC
  try {
    const { data, error } = await supabase.rpc('billing_get_all_organizations_status');
    if (!error && data) {
      return { data, needsMigration: false, error: null };
    }
    if (error?.code === '42P01') {
      return { data: [], needsMigration: true, error };
    }
  } catch (err) {
    if (err?.code === '42P01') {
      return { data: [], needsMigration: true, error: err };
    }
  }

  // 2. Fallback construyendo el estado global desde tablas de dominio
  try {
    const { data: orgs, error: orgsError } = await supabase
      .from('organizaciones')
      .select('id, nombre, created_at, admin_id, telefono, email_contacto')
      .order('nombre', { ascending: true });

    if (orgsError) throw orgsError;

    // Obtener perfiles de administradores
    const adminIds = [...new Set((orgs || []).map((o) => o.admin_id).filter(Boolean))];
    let adminMap = new Map();
    if (adminIds.length > 0) {
      const { data: admins } = await supabase
        .from('profiles')
        .select('id, nombre, apellido')
        .in('id', adminIds);
      adminMap = new Map((admins || []).map((a) => [a.id, a]));
    }

    // Obtener conteo de vendedores activos por organización
    const { data: sellers } = await supabase
      .from('profiles')
      .select('id, organizacion_id, superior_id')
      .eq('rol', 'vendedor')
      .eq('activo', true);

    const routesCountMap = new Map();
    (sellers || []).forEach((s) => {
      const orgId = s.organizacion_id;
      if (orgId) {
        routesCountMap.set(orgId, (routesCountMap.get(orgId) || 0) + 1);
      }
    });

    // Intentar obtener últimas facturas de billing_invoices
    let invoicesMap = new Map();
    let hasBillingTable = true;
    try {
      const { data: invoices, error: invErr } = await supabase
        .from('billing_invoices')
        .select('*')
        .order('fecha_vencimiento', { ascending: false });

      if (invErr) {
        if (invErr.code === '42P01') {
          hasBillingTable = false;
        }
      } else if (invoices) {
        // Asignar la factura más reciente por organización
        invoices.forEach((inv) => {
          if (!invoicesMap.has(inv.organizacion_id)) {
            invoicesMap.set(inv.organizacion_id, inv);
          }
        });
      }
    } catch {
      hasBillingTable = false;
    }

    // 3. Obtener configuraciones de facturación para resolver tarifas personalizadas
    let billingConfigMap = new Map();
    let globalDefaultRate = 40000;
    try {
      const { data: globalCfg } = await supabase
        .from('billing_config_global')
        .select('*')
        .eq('id', 1)
        .maybeSingle();
      if (globalCfg?.precio_por_ruta_defecto) {
        globalDefaultRate = Number(globalCfg.precio_por_ruta_defecto);
      }

      const { data: configs } = await supabase
        .from('billing_config')
        .select('organizacion_id, tiene_precio_especial, precio_por_ruta');
      if (configs) {
        configs.forEach((c) => billingConfigMap.set(c.organizacion_id, c));
      }
    } catch (cfgErr) {
      console.warn('Aviso obteniendo configuraciones de facturación fallback:', cfgErr);
    }

    const today = new Date();
    const rows = (orgs || []).map((org) => {
      const admin = org.admin_id ? adminMap.get(org.admin_id) : null;
      const rutasActivas = routesCountMap.get(org.id) || 0;
      const lastInvoice = invoicesMap.get(org.id) || null;
      const orgCfg = billingConfigMap.get(org.id);

      const tienePrecioEspecial = Boolean(orgCfg?.tiene_precio_especial);
      const tarifaRuta = (tienePrecioEspecial && orgCfg?.precio_por_ruta && Number(orgCfg.precio_por_ruta) > 0)
        ? Number(orgCfg.precio_por_ruta)
        : globalDefaultRate;

      let billingStatus = 'al_dia';
      if (lastInvoice) {
        const vencDate = new Date(lastInvoice.fecha_vencimiento);
        const diffDays = Math.floor((today - vencDate) / (1000 * 60 * 60 * 24));

        if (lastInvoice.estado === 'pagado') {
          billingStatus = 'al_dia';
        } else if (lastInvoice.estado === 'confirmado_cliente') {
          billingStatus = 'en_revision';
        } else if (diffDays > 18) {
          billingStatus = 'suspendido';
        } else if (diffDays > 10) {
          billingStatus = 'mora_critica';
        } else if (diffDays > 0) {
          billingStatus = 'gracia_lectura';
        } else if (diffDays >= -10) {
          billingStatus = 'alerta_previa';
        } else {
          billingStatus = 'al_dia';
        }
      }

      return {
        organizacion_id: org.id,
        organizacion_nombre: org.nombre,
        fecha_registro: org.created_at,
        admin_nombre: admin ? `${admin.nombre || ''} ${admin.apellido || ''}`.trim() : 'Sin Administrador',
        admin_email: org.email_contacto || '—',
        admin_telefono: org.telefono || '—',
        rutas_activas: rutasActivas,
        tarifa_ruta: tarifaRuta,
        tiene_precio_especial: tienePrecioEspecial,
        factura_id: lastInvoice?.id || null,
        factura_total: lastInvoice?.total || rutasActivas * tarifaRuta,
        factura_estado: lastInvoice?.estado || 'sin_factura',
        comprobante_url: lastInvoice?.comprobante_url || null,
        fecha_corte: lastInvoice?.fecha_vencimiento || null,
        billing_status: billingStatus,
      };
    });

    return { data: rows, needsMigration: !hasBillingTable, error: null };
  } catch (err) {
    console.error('Error en getAllOrganizationsBillingStatus:', err);
    throw err;
  }
}

/**
 * Obtener historial de facturas de una organización
 */
export async function getFacturasByOrganizacion(orgId) {
  try {
    const { data, error } = await supabase
      .from('billing_invoices')
      .select('*')
      .eq('organizacion_id', orgId)
      .order('fecha_vencimiento', { ascending: false });

    if (error) {
      if (error.code === '42P01') {
        return { data: [], needsMigration: true, error };
      }
      throw error;
    }

    return { data: data || [], needsMigration: false, error: null };
  } catch (err) {
    if (err?.code === '42P01') {
      return { data: [], needsMigration: true, error: err };
    }
    console.error('Error al obtener facturas de organización:', err);
    throw err;
  }
}

/**
 * Obtener configuración de facturación de una organización
 */
export async function getBillingConfig(orgId) {
  try {
    const { data, error } = await supabase
      .from('billing_config')
      .select('*')
      .eq('organizacion_id', orgId)
      .maybeSingle();

    if (error) {
      if (error.code === '42P01') {
        return { data: null, needsMigration: true, error };
      }
      throw error;
    }

    return { data, needsMigration: false, error: null };
  } catch (err) {
    if (err?.code === '42P01') {
      return { data: null, needsMigration: true, error: err };
    }
    console.error('Error al obtener billing_config:', err);
    throw err;
  }
}

/**
 * Actualizar o crear configuración de facturación para una organización
 */
export async function updateBillingConfig(orgId, configData) {
  const payload = {
    organizacion_id: orgId,
    ...configData,
    updated_at: new Date().toISOString(),
  };

  const { data, error } = await supabase
    .from('billing_config')
    .upsert(payload, { onConflict: 'organizacion_id' })
    .select()
    .single();

  if (error) throw error;

  await logAuditAction({
    organizacionId: orgId,
    modulo: 'facturacion',
    accion: 'configurar_parametros',
    datosPosteriores: configData,
    motivo: 'Actualización de configuración bancaria/facturación',
  });

  return data;
}

/**
 * Validar o Rechazar Comprobante de Pago desde Zenda Manager
 */
export async function validarPagoManager({
  invoiceId,
  esValido,
  notas = '',
  organizacionId = null,
  validadorNombre = 'Soporte Central',
}) {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  const validador = validadorNombre || user?.email || 'Zenda Manager';

  // 1. Intentar invocar la RPC oficial
  let rpcSuccess = false;
  let rpcResult = null;

  try {
    const { data, error } = await supabase.rpc('billing_validar_pago_manager', {
      p_invoice_id: invoiceId,
      p_aprobado: esValido,
      p_notas: notas,
      p_validador: validador,
      p_es_valido: esValido,
      p_validador_id: user?.id || validador,
    });

    if (!error) {
      rpcSuccess = true;
      rpcResult = data;
    } else {
      console.warn('Aviso RPC billing_validar_pago_manager:', error.message);
    }
  } catch (rpcErr) {
    console.warn('Error llamando RPC billing_validar_pago_manager:', rpcErr);
  }

  // 2. Si la RPC falló o no está instalada, actualizar directamente la tabla
  if (!rpcSuccess) {
    const nuevoEstado = esValido ? 'pagado' : 'pendiente';
    const { data: updateData, error: updateError } = await supabase
      .from('billing_invoices')
      .update({
        estado: nuevoEstado,
        fecha_validacion: new Date().toISOString(),
        validado_por: validador,
        notas_admin: notas,
        updated_at: new Date().toISOString(),
      })
      .eq('id', invoiceId)
      .select()
      .single();

    if (updateError) throw updateError;
    rpcResult = { success: true, invoice_id: invoiceId, nuevo_estado: nuevoEstado };
  }

  // 3. Registrar auditoría atómica
  await logAuditAction({
    organizacionId,
    modulo: 'facturacion',
    accion: esValido ? 'aprobar_pago_factura' : 'rechazar_pago_factura',
    registroId: invoiceId,
    datosPosteriores: {
      invoiceId,
      esValido,
      estadoResultante: esValido ? 'pagado' : 'pendiente',
      notas,
      validador,
    },
    motivo: notas || (esValido ? 'Aprobación y verificación de transferencia' : 'Comprobante rechazado'),
  });

  return rpcResult;
}

/**
 * Generar Factura Mensual Manualmente para una Organización
 */
export async function generarFacturaManual({ orgId, fechaCorte = null }) {
  const { lastCutoff } = getBillingCutoffContext();
  const y = lastCutoff.getFullYear();
  const m = String(lastCutoff.getMonth() + 1).padStart(2, '0');
  const d = String(lastCutoff.getDate()).padStart(2, '0');
  const cutoff = fechaCorte || `${y}-${m}-${d}`;

  const { data, error } = await supabase.rpc('billing_generar_factura_mensual', {
    p_org_id: orgId,
    p_fecha_corte: cutoff,
  });

  if (error) throw error;

  await logAuditAction({
    organizacionId: orgId,
    modulo: 'facturacion',
    accion: 'generar_factura_manual',
    datosPosteriores: { orgId, fechaCorte: cutoff, factura: data },
    motivo: `Generación manual de factura para fecha de corte ${cutoff}`,
  });

  return data;
}

/**
 * Obtener URL firmada para previsualizar el comprobante desde Supabase Storage
 */
export async function getComprobanteSignedUrl(filePath) {
  if (!filePath) return null;
  if (filePath.startsWith('http://') || filePath.startsWith('https://')) {
    return filePath;
  }

  try {
    const { data, error } = await supabase.storage
      .from('Evidencias')
      .createSignedUrl(filePath, 3600); // 1 hora de validez

    if (!error && data?.signedUrl) {
      return data.signedUrl;
    }

    // Fallback: URL pública
    const { data: publicData } = supabase.storage.from('Evidencias').getPublicUrl(filePath);
    return publicData?.publicUrl || null;
  } catch (err) {
    console.warn('Error generando URL firmada para comprobante:', err);
    return null;
  }
}

/**
 * Obtener configuración global parametrizable de facturación (Precio por defecto, cuenta bancaria, cortes)
 */
export async function getGlobalBillingConfig() {
  // 1. Intentar RPC
  try {
    const { data, error } = await supabase.rpc('billing_get_global_config');
    if (!error && data) {
      return { data, needsMigration: false, error: null };
    }
    if (error?.code === '42P01') {
      return { data: null, needsMigration: true, error };
    }
  } catch (err) {
    if (err?.code === '42P01') {
      return { data: null, needsMigration: true, error: err };
    }
  }

  // 2. Fallback tabla directa billing_config_global
  try {
    const { data, error } = await supabase
      .from('billing_config_global')
      .select('*')
      .eq('id', 1)
      .maybeSingle();

    if (error) {
      if (error.code === '42P01') {
        return { data: null, needsMigration: true, error };
      }
      throw error;
    }

    return {
      data: data || {
        id: 1,
        precio_por_ruta_defecto: 40000,
        dia_facturacion: 28,
        dias_alerta_previo: 10,
        dias_gracia_lectura: 10,
        dias_bloqueo_total: 18,
        banco: 'Bancolombia',
        tipo_cuenta: 'Ahorros',
        numero_cuenta: '123-456789-00',
        titular_cuenta: 'REACTIVA S.A.S',
        nit_titular: '901.XXX.XXX-X',
      },
      needsMigration: false,
      error: null,
    };
  } catch (err) {
    console.error('Error al consultar configuración global de facturación:', err);
    throw err;
  }
}

/**
 * Actualizar parámetros globales de facturación (Solo Superadministradores)
 */
export async function updateGlobalBillingConfig(params) {
  const {
    precioPorRuta,
    diaFacturacion = 28,
    diasAlertaPrevio = 10,
    diasGraciaLectura = 10,
    diasBloqueoTotal = 18,
    banco = 'Bancolombia',
    tipoCuenta = 'Ahorros',
    numeroCuenta = '123-456789-00',
    titularCuenta = 'REACTIVA S.A.S',
    nitTitular = '901.XXX.XXX-X',
  } = params;

  // 1. Intentar RPC oficial
  let rpcSuccess = false;
  let result = null;

  try {
    const { data, error } = await supabase.rpc('billing_update_global_config', {
      p_precio_por_ruta: Number(precioPorRuta),
      p_dia_facturacion: parseInt(diaFacturacion, 10),
      p_dias_alerta_previo: parseInt(diasAlertaPrevio, 10),
      p_dias_gracia_lectura: parseInt(diasGraciaLectura, 10),
      p_dias_bloqueo_total: parseInt(diasBloqueoTotal, 10),
      p_banco: banco,
      p_tipo_cuenta: tipoCuenta,
      p_numero_cuenta: numeroCuenta,
      p_titular_cuenta: titularCuenta,
      p_nit_titular: nitTitular,
    });

    if (!error && data) {
      rpcSuccess = true;
      result = data;
    }
  } catch (err) {
    console.warn('Aviso al llamar RPC billing_update_global_config:', err);
  }

  // 2. Fallback tabla directa si la RPC falla
  if (!rpcSuccess) {
    const payload = {
      id: 1,
      precio_por_ruta_defecto: Number(precioPorRuta),
      dia_facturacion: parseInt(diaFacturacion, 10),
      dias_alerta_previo: parseInt(diasAlertaPrevio, 10),
      dias_gracia_lectura: parseInt(diasGraciaLectura, 10),
      dias_bloqueo_total: parseInt(diasBloqueoTotal, 10),
      banco,
      tipo_cuenta: tipoCuenta,
      numero_cuenta: numeroCuenta,
      titular_cuenta: titularCuenta,
      nit_titular: nitTitular,
      updated_at: new Date().toISOString(),
    };

    const { data, error } = await supabase
      .from('billing_config_global')
      .upsert(payload, { onConflict: 'id' })
      .select()
      .single();

    if (error) throw error;
    result = data;
  }

  // 3. Registrar auditoría
  await logAuditAction({
    modulo: 'facturacion',
    accion: 'configurar_parametros_globales',
    datosPosteriores: result,
    motivo: `Actualización de tarifa global a ${Number(precioPorRuta).toLocaleString('es-CO')} COP/ruta y parámetros de cobro`,
  });

  return result;
}

/**
 * Listar todas las cuentas bancarias parametrizadas (activas e inactivas)
 */
export async function getBillingBankAccounts() {
  const { data, error } = await supabase
    .from('billing_bank_accounts')
    .select('*')
    .order('orden', { ascending: true })
    .order('created_at', { ascending: true });

  if (error) {
    if (error.code === '42P01') {
      return { data: [], needsMigration: true };
    }
    throw error;
  }
  return { data: data || [], needsMigration: false };
}

/**
 * Crear una nueva cuenta bancaria para recaudo de suscripciones
 */
export async function createBillingBankAccount(account) {
  const payload = {
    banco: String(account.banco || '').trim(),
    tipo_cuenta: String(account.tipo_cuenta || 'Ahorros').trim(),
    numero_cuenta: String(account.numero_cuenta || '').trim(),
    titular_cuenta: String(account.titular_cuenta || '').trim(),
    nit_titular: String(account.nit_titular || '').trim(),
    moneda: String(account.moneda || 'COP').trim().toUpperCase(),
    activo: account.activo !== undefined ? Boolean(account.activo) : true,
    orden: parseInt(account.orden, 10) || 0,
  };
  const { data, error } = await supabase
    .from('billing_bank_accounts')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

/**
 * Actualizar una cuenta bancaria existente
 */
export async function updateBillingBankAccount(id, account) {
  const payload = {
    updated_at: new Date().toISOString(),
  };
  if (account.banco !== undefined) payload.banco = String(account.banco).trim();
  if (account.tipo_cuenta !== undefined) payload.tipo_cuenta = String(account.tipo_cuenta).trim();
  if (account.numero_cuenta !== undefined) payload.numero_cuenta = String(account.numero_cuenta).trim();
  if (account.titular_cuenta !== undefined) payload.titular_cuenta = String(account.titular_cuenta).trim();
  if (account.nit_titular !== undefined) payload.nit_titular = String(account.nit_titular).trim();
  if (account.moneda !== undefined) payload.moneda = String(account.moneda).trim().toUpperCase();
  if (account.activo !== undefined) payload.activo = Boolean(account.activo);
  if (account.orden !== undefined) payload.orden = parseInt(account.orden, 10) || 0;

  const { data, error } = await supabase
    .from('billing_bank_accounts')
    .update(payload)
    .eq('id', id)
    .select()
    .single();
  if (error) throw error;
  return data;
}

/**
 * Eliminar una cuenta bancaria parametrizada
 */
export async function deleteBillingBankAccount(id) {
  const { error } = await supabase
    .from('billing_bank_accounts')
    .delete()
    .eq('id', id);
  if (error) throw error;
  return true;
}
