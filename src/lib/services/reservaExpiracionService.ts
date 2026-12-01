/**
 * ==============================================================================
 * SERVICIO DE BLOQUEO DE QR Y EXPIRACIÓN DE RESERVAS (RFC-009 / ISSUE #77)
 * Proyecto: EcuRutas - Universidad Técnica de Ambato
 * ==============================================================================
 */

/** Duración estándar del temporizador de reserva temporal de asiento (10 min). */
export const TIEMPO_RESERVA_SEGUNDOS = 600;

/** Estados en los que el pago está aprobado y el código QR puede mostrarse/descargarse. */
export const ESTADOS_CON_QR_HABILITADO = [
  'COMPLETADO',
  'CONFIRMADO',
  'PAGADO',
  'EMBARCADO',
] as const;

/** Estados de reserva temporal sin pago aprobado sujetos a expiración automática. */
export const ESTADOS_RESERVA_TEMPORAL = [
  'RESERVADO',
  'PENDIENTE_PAGO',
  'PENDIENTE',
] as const;

/** Estados inactivos que nunca ocupan asiento. */
export const ESTADOS_ASIENTO_LIBERADO = [
  'CANCELADO',
  'RECHAZADO',
  'EXPIRADO',
  'ANULADO',
] as const;

/**
 * Verifica estrictamente si un boleto tiene pago aprobado para generar,
 * visualizar o descargar su código QR (RFC-009).
 */
export function puedeGenerarOMostrarQr(estado: string | null | undefined): boolean {
  if (!estado) return false;
  const normalizado = estado.trim().toUpperCase();
  return (ESTADOS_CON_QR_HABILITADO as readonly string[]).includes(normalizado);
}

/**
 * Valida el acceso al código QR de un boleto y retorna un mensaje claro si está bloqueado.
 */
export function validarAccesoQrBoleto(boleto: {
  estado?: string | null;
}): { permitido: boolean; motivo?: string } {
  if (puedeGenerarOMostrarQr(boleto.estado)) {
    return { permitido: true };
  }
  const estado = (boleto.estado || '').trim().toUpperCase();
  if (estado === 'PENDIENTE_APROBACION') {
    return {
      permitido: false,
      motivo: 'El QR está bloqueado hasta que oficina apruebe tu comprobante de pago.',
    };
  }
  if (estado === 'EXPIRADO' || estado === 'CANCELADO' || estado === 'RECHAZADO') {
    return {
      permitido: false,
      motivo: `El boleto en estado ${estado} no tiene código QR válido.`,
    };
  }
  return {
    permitido: false,
    motivo: 'El QR se habilitará únicamente cuando el pago del boleto esté aprobado.',
  };
}

/**
 * Calcula los segundos restantes de una reserva temporal a partir de su timestamp de inicio.
 */
export function calcularSegundosRestantesReserva(
  inicioMs: number,
  ahoraMs: number = Date.now(),
  duracionSegundos: number = TIEMPO_RESERVA_SEGUNDOS
): number {
  const transcurridos = Math.floor((ahoraMs - inicioMs) / 1000);
  return Math.max(0, duracionSegundos - Math.max(0, transcurridos));
}

/**
 * Indica si el temporizador de una reserva temporal ya expiró.
 */
export function estaReservaExpirada(
  inicioMs: number,
  ahoraMs: number = Date.now(),
  duracionSegundos: number = TIEMPO_RESERVA_SEGUNDOS
): boolean {
  return calcularSegundosRestantesReserva(inicioMs, ahoraMs, duracionSegundos) <= 0;
}

/**
 * Formatea segundos restantes en formato MM:SS para mostrar en el temporizador de reserva.
 */
export function formatearTemporizadorMMSS(segundosRestantes: number): string {
  const safe = Math.max(0, Math.floor(segundosRestantes));
  const minutos = Math.floor(safe / 60);
  const segundos = safe % 60;
  return `${String(minutos).padStart(2, '0')}:${String(segundos).padStart(2, '0')}`;
}

/**
 * Extrae el timestamp de creación en milisegundos desde `createdAt` o desde
 * el prefijo de ID `bol-<epochMs>-...` generado por `dataService`.
 */
export function extraerTimestampCreacionMs(boleto: {
  id?: string | null;
  createdAt?: string | null;
}): number | null {
  if (boleto.createdAt) {
    const parsed = Date.parse(boleto.createdAt);
    if (!Number.isNaN(parsed)) return parsed;
  }
  if (boleto.id) {
    const match = /^bol-(\d{13})-/.exec(boleto.id);
    if (match) {
      const epochMs = Number(match[1]);
      if (Number.isFinite(epochMs)) return epochMs;
    }
  }
  return null;
}

/**
 * Determina si un registro de boleto en reserva temporal sin pago aprobado
 * ya superó el tiempo máximo permitido y debe liberar su asiento.
 */
export function esBoletoReservaExpirada(
  boleto: { id?: string | null; estado?: string | null; createdAt?: string | null },
  ahoraMs: number = Date.now(),
  duracionSegundos: number = TIEMPO_RESERVA_SEGUNDOS
): boolean {
  const estado = (boleto.estado || '').trim().toUpperCase();
  if (!(ESTADOS_RESERVA_TEMPORAL as readonly string[]).includes(estado)) {
    return false;
  }
  const inicioMs = extraerTimestampCreacionMs(boleto);
  if (inicioMs === null) return false;
  return estaReservaExpirada(inicioMs, ahoraMs, duracionSegundos);
}

/**
 * Retorna los números de asiento que realmente siguen ocupados, excluyendo
 * boletos cancelados/rechazados/expirados y reservas temporales vencidas.
 */
export function filtrarAsientosActivosSinExpirados<
  T extends { id?: string | null; asiento: number; estado?: string | null; createdAt?: string | null },
>(
  boletos: T[],
  ahoraMs: number = Date.now(),
  duracionSegundos: number = TIEMPO_RESERVA_SEGUNDOS
): number[] {
  const ocupados = new Set<number>();
  for (const boleto of boletos) {
    const estado = (boleto.estado || '').trim().toUpperCase();
    if ((ESTADOS_ASIENTO_LIBERADO as readonly string[]).includes(estado)) {
      continue;
    }
    if (esBoletoReservaExpirada(boleto, ahoraMs, duracionSegundos)) {
      continue;
    }
    ocupados.add(boleto.asiento);
  }
  return Array.from(ocupados).sort((a, b) => a - b);
}
