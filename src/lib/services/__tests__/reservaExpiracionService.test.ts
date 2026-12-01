import {
  TIEMPO_RESERVA_SEGUNDOS,
  puedeGenerarOMostrarQr,
  validarAccesoQrBoleto,
  calcularSegundosRestantesReserva,
  estaReservaExpirada,
  formatearTemporizadorMMSS,
  esBoletoReservaExpirada,
  filtrarAsientosActivosSinExpirados,
} from '../reservaExpiracionService';

export function ejecutarPruebasReservaYQr(): {
  exitosas: number;
  fallidas: number;
  detalles: string[];
} {
  let exitosas = 0;
  let fallidas = 0;
  const detalles: string[] = [];

  const assert = (nombre: string, condicion: boolean, detalleError?: string) => {
    if (condicion) {
      exitosas += 1;
      detalles.push(`PASS: ${nombre}`);
    } else {
      fallidas += 1;
      detalles.push(`FAIL: ${nombre}${detalleError ? ` -> ${detalleError}` : ''}`);
    }
  };

  // 1. Estados aprobados habilitan QR
  assert(
    'Habilita QR para COMPLETADO, CONFIRMADO, PAGADO y EMBARCADO',
    puedeGenerarOMostrarQr('COMPLETADO') &&
      puedeGenerarOMostrarQr('confirmado') &&
      puedeGenerarOMostrarQr('PAGADO') &&
      puedeGenerarOMostrarQr('EMBARCADO')
  );

  // 2. Bloqueo estricto sin pago aprobado
  assert(
    'Bloquea QR para PENDIENTE_APROBACION, RESERVADO, PENDIENTE_PAGO, EXPIRADO, CANCELADO, RECHAZADO y vacio',
    !puedeGenerarOMostrarQr('PENDIENTE_APROBACION') &&
      !puedeGenerarOMostrarQr('RESERVADO') &&
      !puedeGenerarOMostrarQr('PENDIENTE_PAGO') &&
      !puedeGenerarOMostrarQr('EXPIRADO') &&
      !puedeGenerarOMostrarQr('CANCELADO') &&
      !puedeGenerarOMostrarQr('RECHAZADO') &&
      !puedeGenerarOMostrarQr(null) &&
      !puedeGenerarOMostrarQr('')
  );

  // 3. Mensaje descriptivo de bloqueo para PENDIENTE_APROBACION
  const resPendiente = validarAccesoQrBoleto({ estado: 'PENDIENTE_APROBACION' });
  assert(
    'validarAccesoQrBoleto retorna motivo claro para PENDIENTE_APROBACION',
    resPendiente.permitido === false &&
      Boolean(resPendiente.motivo?.toLowerCase().includes('bloqueado'))
  );

  // 4. Cálculo y formato del temporizador de reserva
  const inicio = Date.parse('2026-11-30T10:00:00.000Z');
  const aLos4Min = Date.parse('2026-11-30T10:04:15.000Z');
  const restantes4Min = calcularSegundosRestantesReserva(inicio, aLos4Min, TIEMPO_RESERVA_SEGUNDOS);
  assert(
    'Calcula 345 segundos restantes tras 4m15s en reserva de 10m',
    restantes4Min === 345 &&
      formatearTemporizadorMMSS(restantes4Min) === '05:45' &&
      !estaReservaExpirada(inicio, aLos4Min, TIEMPO_RESERVA_SEGUNDOS)
  );

  // 5. Expiración exacta al cumplir el temporizador
  const aLos10Min = Date.parse('2026-11-30T10:10:00.000Z');
  assert(
    'Marca expirada exactamente al llegar a 00:00',
    calcularSegundosRestantesReserva(inicio, aLos10Min, TIEMPO_RESERVA_SEGUNDOS) === 0 &&
      formatearTemporizadorMMSS(0) === '00:00' &&
      estaReservaExpirada(inicio, aLos10Min, TIEMPO_RESERVA_SEGUNDOS)
  );

  // 6. Identificación de reservas temporales expiradas vs boletos aprobados (createdAt o ID bol-<epochMs>)
  const ahora = Date.parse('2026-11-30T10:15:00.000Z');
  const idHace15Min = `bol-${Date.parse('2026-11-30T10:00:00.000Z')}-123`;
  assert(
    'Detecta reserva temporal expirada por createdAt o por ID y nunca expira boletos COMPLETADO',
    esBoletoReservaExpirada(
      { estado: 'RESERVADO', createdAt: '2026-11-30T10:00:00.000Z' },
      ahora
    ) === true &&
      esBoletoReservaExpirada({ id: idHace15Min, estado: 'RESERVADO' }, ahora) === true &&
      esBoletoReservaExpirada(
        { estado: 'RESERVADO', createdAt: '2026-11-30T10:12:00.000Z' },
        ahora
      ) === false &&
      esBoletoReservaExpirada(
        { estado: 'COMPLETADO', createdAt: '2026-11-30T08:00:00.000Z' },
        ahora
      ) === false
  );

  // 7. Liberación automática inmediata de asientos expirados
  const asientosActivos = filtrarAsientosActivosSinExpirados(
    [
      { asiento: 1, estado: 'COMPLETADO', createdAt: '2026-11-30T08:00:00.000Z' },
      { asiento: 2, estado: 'RESERVADO', createdAt: '2026-11-30T10:00:00.000Z' }, // Expirado -> liberado
      { asiento: 3, estado: 'RESERVADO', createdAt: '2026-11-30T10:12:00.000Z' }, // Vigente -> ocupado
      { asiento: 4, estado: 'EXPIRADO', createdAt: '2026-11-30T09:00:00.000Z' }, // Liberado
      { asiento: 5, estado: 'CANCELADO', createdAt: '2026-11-30T09:00:00.000Z' }, // Liberado
      { asiento: 6, estado: 'PENDIENTE_APROBACION', createdAt: '2026-11-30T09:00:00.000Z' }, // Comprobante en revisión -> ocupado
    ],
    ahora
  );
  assert(
    'Libera asientos 2, 4 y 5 manteniendo ocupados 1, 3 y 6',
    asientosActivos.join(',') === '1,3,6',
    `Obtenido: ${asientosActivos.join(',')}`
  );

  return { exitosas, fallidas, detalles };
}
