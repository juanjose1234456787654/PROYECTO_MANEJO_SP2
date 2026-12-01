/**
 * ==============================================================================
 * MÓDULO: SERVICIO DE HOJAS DE RUTA Y DÍAS DE PARADA ANT (ACTIVIDAD 3)
 * Proyecto: EcuRutas - Sistema de Gestión de Transporte Interprovincial
 * Institución: Universidad Técnica de Ambato (UTA)
 * ==============================================================================
 * Marco Regulatorio:
 * - Ley Orgánica de Transporte Terrestre, Tránsito y Seguridad Vial (LOTTTSV).
 * - Reglamento de Títulos Habilitantes de la Agencia Nacional de Tránsito (ANT).
 *
 * Regla Operativa Fundamental (Restricción de Flota Sobrante):
 * Cuando una operadora/cooperativa posee más buses activos registrados que el número
 * de frecuencias autorizadas en su resolución (Nbuses > Nfrecuencias), la ANT prohíbe
 * la sobreoferta de unidades en vía pública. El sistema debe asignar equitativa y
 * rotativamente "Días de Parada" (descanso operativo preventivo) a la flota excedente.
 * ==============================================================================
 */

import type {
  BusRow,
  FrecuenciaRow,
  UsuarioRow,
  RegistroDiaParada,
  AsignacionBusFrecuencia,
  ControlFlotaANT,
  HojaRutaDiaria,
  ValidacionDeficitGrupo,
  AsignacionGrupoDia,
  ProgramacionDiaGrupo,
  HojaRutaGrupo,
} from '@/lib/types';

/**
 * Calcula el número de días desde una época estándar (UTC) para garantizar que
 * la rotación de la flota sea determinista y reproducible independientemente del huso horario.
 */
export function obtenerIndiceDiaEpoch(fechaStr: string): number {
  const cleanDate = fechaStr.split('T')[0];
  const timestamp = Date.parse(`${cleanDate}T12:00:00Z`);
  return Math.floor(timestamp / (1000 * 60 * 60 * 24));
}

/**
 * Calcula el diagnóstico de flota según la capacidad autorizada en la Resolución ANT.
 *
 * @param cooperativaId Identificador de la cooperativa.
 * @param buses Lista de buses activos pertenecientes a la cooperativa.
 * @param frecuencias Lista de frecuencias activas autorizadas por la ANT.
 * @param fecha Fecha de operación en formato YYYY-MM-DD.
 * @returns ControlFlotaANT con balance y requerimiento de días de parada.
 */
export function calcularControlFlota(
  cooperativaId: string,
  buses: BusRow[],
  frecuencias: FrecuenciaRow[],
  fecha: string
): ControlFlotaANT {
  const busesActivos = buses.filter((b) => b.activo !== false);
  const frecuenciasActivas = frecuencias.filter((f) => f.activa !== false);

  const totalBusesActivos = busesActivos.length;
  const totalFrecuenciasActivas = frecuenciasActivas.length;

  const excesoFlota = Math.max(0, totalBusesActivos - totalFrecuenciasActivas);
  const requiereDiasParada = excesoFlota > 0;
  const indiceRotacionDia = obtenerIndiceDiaEpoch(fecha);

  const porcentajeFlotaEnOperacion =
    totalBusesActivos > 0
      ? Number((((totalBusesActivos - excesoFlota) / totalBusesActivos) * 100).toFixed(1))
      : 0;

  const resolucionANTReferencial = frecuenciasActivas[0]?.resolucionANT || null;

  return {
    cooperativaId,
    fecha: fecha.split('T')[0],
    totalBusesActivos,
    totalFrecuenciasActivas,
    excesoFlota,
    requiereDiasParada,
    resolucionANTReferencial,
    indiceRotacionDia,
    porcentajeFlotaEnOperacion,
  };
}

/**
 * Algoritmo determinista y equitativo para identificar qué unidades deben descansar
 * en "Día de Parada" en la fecha especificada debido a la restricción de sobreoferta de la ANT.
 *
 * Algoritmo de Rotación Equitativa Cíclica:
 * - Se ordenan las unidades activas de forma ascendente por su número de disco.
 * - Con N buses y K = N - M unidades sobrantes:
 *   inicioParada = (diaEpoch * K) mod N.
 * - Los K buses seleccionados rotan uniformemente día tras día garantizando que
 *   todos los socios gocen de idéntico tiempo de descanso y días de operación al mes.
 *
 * @param busesActivos Lista ordenada de buses activos de la cooperativa.
 * @param totalFrecuencias Número de turnos autorizados en el día.
 * @param fecha Fecha de operación (YYYY-MM-DD).
 * @param cooperativaId ID de la cooperativa.
 * @returns Array de RegistroDiaParada para las unidades en descanso obligatorio.
 */
export function determinarBusesEnParada(
  busesActivos: BusRow[],
  totalFrecuencias: number,
  fecha: string,
  cooperativaId: string
): { busesEnParada: RegistroDiaParada[]; busesHabilitados: BusRow[] } {
  const N = busesActivos.length;
  const M = totalFrecuencias;
  const K = Math.max(0, N - M);

  // Si no hay exceso de flota, todos los buses están habilitados para operar
  if (K === 0 || N === 0) {
    return {
      busesEnParada: [],
      busesHabilitados: [...busesActivos],
    };
  }

  // Ordenamiento determinista por número de disco
  const busesOrdenados = [...busesActivos].sort((a, b) => a.numero - b.numero);
  const diaEpoch = Math.abs(obtenerIndiceDiaEpoch(fecha));

  // Índice inicial de parada cíclica
  const inicioParada = (diaEpoch * K) % N;

  const indicesParada = new Set<number>();
  for (let i = 0; i < K; i++) {
    indicesParada.add((inicioParada + i) % N);
  }

  const busesEnParada: RegistroDiaParada[] = [];
  const busesHabilitados: BusRow[] = [];

  busesOrdenados.forEach((bus, idx) => {
    if (indicesParada.has(idx)) {
      // Calcular fecha aproximada de reintegro (día siguiente)
      const fechaObj = new Date(`${fecha.split('T')[0]}T12:00:00Z`);
      fechaObj.setDate(fechaObj.getDate() + 1);
      const proximoTurnoEstimado = fechaObj.toISOString().split('T')[0];

      busesEnParada.push({
        busId: bus.id,
        numeroBus: bus.numero,
        placa: bus.placa,
        fecha: fecha.split('T')[0],
        motivo: 'exceso_flota',
        observacion: `Descanso preventivo obligatorio ANT por exceso de flota (${K} unidad(es) en rotación diaria).`,
        cooperativaId,
        proximoTurnoEstimado,
      });
    } else {
      busesHabilitados.push(bus);
    }
  });

  return { busesEnParada, busesHabilitados };
}

/**
 * Realiza la asignación operativa de unidades habilitadas a las frecuencias autorizadas.
 * Garantiza que ninguna unidad en "Día de Parada" sea programada en un turno de salida.
 *
 * @param cooperativaId ID de la cooperativa.
 * @param buses Lista total de buses de la cooperativa.
 * @param frecuencias Lista de frecuencias de salida autorizadas.
 * @param fecha Fecha de la operación.
 * @param choferes Choferes disponibles para asignar.
 */
export function asignarFlotaDiariaYParadas(
  cooperativaId: string,
  buses: BusRow[],
  frecuencias: FrecuenciaRow[],
  fecha: string,
  choferes: UsuarioRow[] = []
): {
  controlFlota: ControlFlotaANT;
  asignaciones: AsignacionBusFrecuencia[];
  busesEnParada: RegistroDiaParada[];
} {
  const controlFlota = calcularControlFlota(cooperativaId, buses, frecuencias, fecha);
  const busesActivos = buses.filter((b) => b.activo !== false);
  const frecuenciasActivas = frecuencias.filter((f) => f.activa !== false);

  const { busesEnParada, busesHabilitados } = determinarBusesEnParada(
    busesActivos,
    frecuenciasActivas.length,
    fecha,
    cooperativaId
  );

  // Ordenar frecuencias cronológicamente por hora de salida
  const frecuenciasOrdenadas = [...frecuenciasActivas].sort((a, b) =>
    a.hora.localeCompare(b.hora)
  );

  const asignaciones: AsignacionBusFrecuencia[] = [];
  const choferesDisponibles = choferes.filter((c) => c.activo !== false);

  frecuenciasOrdenadas.forEach((frecuencia, index) => {
    // Asignación de bus rotativo entre los habilitados
    const busAsignado =
      busesHabilitados.length > 0
        ? busesHabilitados[index % busesHabilitados.length]
        : null;

    // Asignación de chofer si existe personal disponible
    const choferAsignado =
      choferesDisponibles.length > 0
        ? choferesDisponibles[index % choferesDisponibles.length]
        : null;

    asignaciones.push({
      frecuenciaId: frecuencia.id,
      origen: frecuencia.origen,
      destino: frecuencia.destino,
      hora: frecuencia.hora,
      resolucionANT: frecuencia.resolucionANT,
      busId: busAsignado ? busAsignado.id : '',
      numeroBus: busAsignado ? busAsignado.numero : 0,
      placa: busAsignado ? busAsignado.placa : 'SIN-ASIGNAR',
      capacidad: busAsignado ? busAsignado.capacidad : 0,
      choferId: choferAsignado ? choferAsignado.id : null,
      nombreChofer: choferAsignado ? choferAsignado.nombre : 'Por Asignar',
      estadoRuta: busAsignado ? 'programada' : 'cancelada',
      duracionEstimada: frecuencia.duracion,
    });
  });

  return {
    controlFlota,
    asignaciones,
    busesEnParada,
  };
}

/**
 * Genera el documento canónico de Hoja de Ruta Diaria con control ANT para una operadora en una fecha dada.
 */
export function generarHojaRutaDiaria(
  cooperativaId: string,
  fecha: string,
  buses: BusRow[],
  frecuencias: FrecuenciaRow[],
  choferes: UsuarioRow[] = []
): HojaRutaDiaria {
  const cleanDate = fecha.split('T')[0];
  const { controlFlota, asignaciones, busesEnParada } = asignarFlotaDiariaYParadas(
    cooperativaId,
    buses,
    frecuencias,
    cleanDate,
    choferes
  );

  return {
    id: `hr-${cooperativaId}-${cleanDate}`,
    cooperativaId,
    fecha: cleanDate,
    controlFlota,
    asignaciones,
    busesEnParada,
    generadoAt: new Date().toISOString(),
    generadoPor: 'Sistema EcuRutas - Módulo ANT',
  };
}

/**
 * Obtiene el estado operativo de un bus específico en una fecha según la Hoja de Ruta.
 */
export function obtenerEstadoBusEnFecha(
  busId: string,
  hojaRuta: HojaRutaDiaria
): {
  estado: 'operando' | 'en_parada' | 'no_asignado';
  detalleParada?: RegistroDiaParada;
  turnosAsignados: AsignacionBusFrecuencia[];
} {
  const parada = hojaRuta.busesEnParada.find((p) => p.busId === busId);
  if (parada) {
    return {
      estado: 'en_parada',
      detalleParada: parada,
      turnosAsignados: [],
    };
  }

  const turnos = hojaRuta.asignaciones.filter((a) => a.busId === busId);
  if (turnos.length > 0) {
    return {
      estado: 'operando',
      turnosAsignados: turnos,
    };
  }

  return {
    estado: 'no_asignado',
    turnosAsignados: [],
  };
}

/**
 * Validador de cumplimiento ANT: Verifica si un bus asignado a una salida
 * infringe la restricción de Día de Parada obligatorio.
 */
export function verificarConflictoBusEnParada(
  busId: string,
  hojaRuta: HojaRutaDiaria
): {
  hayConflicto: boolean;
  mensaje: string;
} {
  const enParada = hojaRuta.busesEnParada.some((p) => p.busId === busId);
  if (!enParada) {
    return {
      hayConflicto: false,
      mensaje: 'La unidad no registra restricción de parada preventiva.',
    };
  }

  const turnosAsignados = hojaRuta.asignaciones.filter((a) => a.busId === busId);
  if (turnosAsignados.length > 0) {
    return {
      hayConflicto: true,
      mensaje: `ALERTA ANT: La unidad con ID ${busId} tiene orden de Día de Parada obligatorio pero está asignada a ${turnosAsignados.length} turno(s).`,
    };
  }

  return {
    hayConflicto: false,
    mensaje: 'La unidad cumple correctamente su Día de Parada sin turnos asignados.',
  };
}

// ==============================================================================
// ECU-1: ROTACIÓN POR GRUPO DE BUSES, DÉFICIT Y EDICIÓN MANUAL (BORRADOR -> APROBADA)
// ==============================================================================

export const MIN_DIAS_PARADA_POR_CICLO = 2;

/**
 * Suma un número de días calendario a una fecha en formato YYYY-MM-DD (UTC).
 */
export function sumarDiasFecha(fechaStr: string, offsetDias: number): string {
  const base = new Date(`${fechaStr}T00:00:00Z`);
  if (Number.isNaN(base.getTime())) {
    throw new Error(`Fecha inválida: "${fechaStr}". Use formato YYYY-MM-DD.`);
  }
  base.setUTCDate(base.getUTCDate() + offsetDias);
  return base.toISOString().split('T')[0];
}

/**
 * Valida que un grupo de buses cuente con suficientes unidades habilitadas para
 * cubrir todas sus frecuencias activas garantizando al menos 2 días de parada por ciclo.
 */
export function validarDeficitGrupo(
  buses: BusRow[],
  frecuencias: FrecuenciaRow[]
): ValidacionDeficitGrupo {
  const busesHabilitados = buses.filter((b) => b.activo);
  const frecuenciasActivas = frecuencias.filter((f) => f.activa);
  const totalFrecuencias = frecuenciasActivas.length;
  const totalBusesHabilitados = busesHabilitados.length;

  if (totalFrecuencias === 0) {
    return {
      valido: false,
      totalFrecuencias: 0,
      totalBusesHabilitados,
      minimoRequerido: MIN_DIAS_PARADA_POR_CICLO,
      deficit: 0,
      diasParadaPorCiclo: 0,
      mensaje:
        'El grupo no tiene frecuencias activas asignadas. Asigne al menos una frecuencia antes de generar la hoja de ruta.',
    };
  }

  const minimoRequerido = totalFrecuencias + MIN_DIAS_PARADA_POR_CICLO;
  const deficit = Math.max(0, minimoRequerido - totalBusesHabilitados);
  const diasParadaPorCiclo = Math.max(0, totalBusesHabilitados - totalFrecuencias);

  if (deficit > 0) {
    return {
      valido: false,
      totalFrecuencias,
      totalBusesHabilitados,
      minimoRequerido,
      deficit,
      diasParadaPorCiclo,
      mensaje: `Déficit de flota: el grupo tiene ${totalFrecuencias} frecuencia(s) activa(s) y ${totalBusesHabilitados} bus(es) habilitado(s). Se requieren mínimo ${minimoRequerido} buses (al menos ${MIN_DIAS_PARADA_POR_CICLO} días de parada por ciclo). Faltan ${deficit} bus(es).`,
    };
  }

  return {
    valido: true,
    totalFrecuencias,
    totalBusesHabilitados,
    minimoRequerido,
    deficit: 0,
    diasParadaPorCiclo,
    mensaje: `Flota válida: ${totalBusesHabilitados} buses habilitados para ${totalFrecuencias} frecuencia(s) (${diasParadaPorCiclo} día(s) de parada por ciclo).`,
  };
}

export interface GenerarHojaRutaGrupoParams {
  grupoId: string;
  grupoNombre: string;
  cooperativaId: string;
  fechaInicio: string;
  dias?: number;
  buses: BusRow[];
  frecuencias: FrecuenciaRow[];
  choferes?: UsuarioRow[];
}

/**
 * Genera una Hoja de Ruta multi-día en estado BORRADOR para un grupo operativo.
 * La rotación circular garantiza que, en un ciclo de N_buses días, cada unidad
 * trabaje F días y descanse al menos 2 días consecutivos (N_buses >= F + 2).
 */
export function generarHojaRutaPorGrupo({
  grupoId,
  grupoNombre,
  cooperativaId,
  fechaInicio,
  dias,
  buses,
  frecuencias,
  choferes = [],
}: GenerarHojaRutaGrupoParams): {
  hoja: HojaRutaGrupo | null;
  validacion: ValidacionDeficitGrupo;
} {
  const busesHabilitados = buses
    .filter((b) => b.activo)
    .sort((a, b) => a.numero - b.numero);

  const frecuenciasActivas = frecuencias
    .filter((f) => f.activa)
    .sort((a, b) =>
      `${a.hora}-${a.origen}-${a.destino}`.localeCompare(`${b.hora}-${b.origen}-${b.destino}`)
    );

  const validacion = validarDeficitGrupo(busesHabilitados, frecuenciasActivas);
  if (!validacion.valido) {
    return { hoja: null, validacion };
  }

  const totalBuses = busesHabilitados.length;
  const totalFrecuencias = frecuenciasActivas.length;
  const diasAGenerar = Math.max(1, dias ?? totalBuses);
  const choferesCoop = choferes.filter(
    (c) => c.activo && c.cooperativaId === cooperativaId
  );

  const programacionDias: ProgramacionDiaGrupo[] = [];

  for (let d = 0; d < diasAGenerar; d++) {
    const fecha = sumarDiasFecha(fechaInicio, d);
    const offset = d % totalBuses;
    const busesOrdenDia = [
      ...busesHabilitados.slice(offset),
      ...busesHabilitados.slice(0, offset),
    ];

    const asignaciones: AsignacionGrupoDia[] = frecuenciasActivas.map((freq, idx) => {
      const bus = busesOrdenDia[idx];
      const chofer =
        choferesCoop.length > 0 ? choferesCoop[(d + idx) % choferesCoop.length] : null;
      return {
        frecuenciaId: freq.id,
        fecha,
        origen: freq.origen,
        destino: freq.destino,
        hora: freq.hora,
        precio: freq.precioBase,
        duracionEstimada: freq.duracion ?? null,
        busId: bus.id,
        numeroBus: bus.numero,
        placa: bus.placa,
        capacidad: bus.capacidad,
        choferId: chofer?.id ?? null,
        nombreChofer: chofer ? chofer.nombre.trim() : null,
        editadoManual: false,
      };
    });

    const busesEnParada = busesOrdenDia.slice(totalFrecuencias).map((bus) => ({
      busId: bus.id,
      numeroBus: bus.numero,
      placa: bus.placa,
    }));

    programacionDias.push({
      fecha,
      diaNumero: d + 1,
      asignaciones,
      busesEnParada,
    });
  }

  return {
    validacion,
    hoja: {
      id: `hrg-${grupoId}-${fechaInicio}-${Date.now()}`,
      grupoId,
      grupoNombre,
      cooperativaId,
      fechaInicio,
      diasGenerados: diasAGenerar,
      estado: 'BORRADOR',
      validacion,
      dias: programacionDias,
      generadoAt: new Date().toISOString(),
      aprobadoAt: null,
    },
  };
}

/**
 * Permite editar manualmente el bus asignado a una frecuencia en un día de una hoja
 * en estado BORRADOR (desde el ComboBox de la tabla). Si el nuevo bus ya tenía otra
 * frecuencia ese día, intercambia ambos buses para evitar doble asignación.
 */
export function reemplazarBusEnHojaRuta(
  hoja: HojaRutaGrupo,
  diaFecha: string,
  frecuenciaId: string,
  nuevoBus: BusRow,
  todosBusesGrupo: BusRow[]
): HojaRutaGrupo {
  if (hoja.estado === 'APROBADA') {
    throw new Error('No se puede editar una hoja de ruta que ya fue aprobada.');
  }

  const busesHabilitados = todosBusesGrupo.filter((b) => b.activo);

  const nuevosDias = hoja.dias.map((dia) => {
    if (dia.fecha !== diaFecha) return dia;

    const targetIdx = dia.asignaciones.findIndex((a) => a.frecuenciaId === frecuenciaId);
    if (targetIdx === -1) return dia;

    const actual = dia.asignaciones[targetIdx];
    if (actual.busId === nuevoBus.id) return dia;

    const conflictoIdx = dia.asignaciones.findIndex(
      (a, idx) => idx !== targetIdx && a.busId === nuevoBus.id
    );

    const nuevasAsignaciones = dia.asignaciones.map((asig, idx) => {
      if (idx === targetIdx) {
        return {
          ...asig,
          busId: nuevoBus.id,
          numeroBus: nuevoBus.numero,
          placa: nuevoBus.placa,
          capacidad: nuevoBus.capacidad,
          editadoManual: true,
        };
      }
      if (conflictoIdx !== -1 && idx === conflictoIdx) {
        return {
          ...asig,
          busId: actual.busId,
          numeroBus: actual.numeroBus,
          placa: actual.placa,
          capacidad: actual.capacidad,
          editadoManual: true,
        };
      }
      return asig;
    });

    const idsAsignados = new Set(nuevasAsignaciones.map((a) => a.busId));
    const nuevosBusesEnParada = busesHabilitados
      .filter((b) => !idsAsignados.has(b.id))
      .map((b) => ({
        busId: b.id,
        numeroBus: b.numero,
        placa: b.placa,
      }));

    return {
      ...dia,
      asignaciones: nuevasAsignaciones,
      busesEnParada: nuevosBusesEnParada,
    };
  });

  return {
    ...hoja,
    dias: nuevosDias,
  };
}

export interface ColumnaDiaMatriz {
  diaNumero: number;
  fecha: string;
  fechaFormateada: string;
  diaSemana: string;
}

export type CeldaMatrizHojaRuta =
  | {
      tipo: 'TURNO';
      asignacion: AsignacionGrupoDia;
      resolucionANT: string | null;
    }
  | {
      tipo: 'PARADA';
    };

export interface FilaBusMatriz {
  busId: string;
  busNumero: number;
  placa: string;
  celdas: CeldaMatrizHojaRuta[];
}

export interface MatrizHojaRuta {
  columnasDias: ColumnaDiaMatriz[];
  filasBuses: FilaBusMatriz[];
}

const DIAS_SEMANA_ES = [
  'Domingo',
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
];

function formatearFechaColumnaMatriz(fechaIso: string): {
  fechaFormateada: string;
  diaSemana: string;
} {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaIso.trim());
  if (!match) {
    return { fechaFormateada: fechaIso, diaSemana: '' };
  }
  const [, anio, mes, dia] = match;
  const dateUtc = new Date(`${fechaIso}T00:00:00Z`);
  const diaSemana = Number.isNaN(dateUtc.getTime())
    ? ''
    : DIAS_SEMANA_ES[dateUtc.getUTCDay()] ?? '';
  return {
    fechaFormateada: `${dia}/${mes}/${anio}`,
    diaSemana,
  };
}

/**
 * Pivota una HojaRutaGrupo en una matriz Buses × Días que refleja la rotación
 * diagonal cíclica (escalera con retorno superior mediante módulo totalBuses)
 * y marca explícitamente cada celda sin salida como PARADA / DESCANSO ANT.
 */
export function construirMatrizHojaRuta(
  hoja: HojaRutaGrupo,
  busesGrupo: BusRow[],
  frecuenciasGrupo: FrecuenciaRow[]
): MatrizHojaRuta {
  const resolucionPorFrecuencia = new Map<string, string | null>(
    frecuenciasGrupo.map((f) => [f.id, f.resolucionANT ?? null])
  );

  const mapaBuses = new Map<string, { busId: string; busNumero: number; placa: string }>();

  for (const b of busesGrupo) {
    if (b.activo) {
      mapaBuses.set(b.id, { busId: b.id, busNumero: b.numero, placa: b.placa });
    }
  }

  for (const dia of hoja.dias) {
    for (const asig of dia.asignaciones) {
      if (!mapaBuses.has(asig.busId)) {
        mapaBuses.set(asig.busId, {
          busId: asig.busId,
          busNumero: asig.numeroBus,
          placa: asig.placa,
        });
      }
    }
    for (const parada of dia.busesEnParada) {
      if (!mapaBuses.has(parada.busId)) {
        mapaBuses.set(parada.busId, {
          busId: parada.busId,
          busNumero: parada.numeroBus,
          placa: parada.placa,
        });
      }
    }
  }

  const busesOrdenados = Array.from(mapaBuses.values()).sort(
    (a, b) => a.busNumero - b.busNumero
  );

  const columnasDias: ColumnaDiaMatriz[] = hoja.dias.map((dia) => {
    const { fechaFormateada, diaSemana } = formatearFechaColumnaMatriz(dia.fecha);
    return {
      diaNumero: dia.diaNumero,
      fecha: dia.fecha,
      fechaFormateada,
      diaSemana,
    };
  });

  const filasBuses: FilaBusMatriz[] = busesOrdenados.map((bus) => {
    const celdas: CeldaMatrizHojaRuta[] = hoja.dias.map((dia) => {
      const asignacion = dia.asignaciones.find((a) => a.busId === bus.busId);
      if (asignacion) {
        return {
          tipo: 'TURNO',
          asignacion,
          resolucionANT: resolucionPorFrecuencia.get(asignacion.frecuenciaId) ?? null,
        };
      }
      return { tipo: 'PARADA' };
    });

    return {
      busId: bus.busId,
      busNumero: bus.busNumero,
      placa: bus.placa,
      celdas,
    };
  });

  return {
    columnasDias,
    filasBuses,
  };
}

export interface ActualizarCeldaMatrizParams {
  hoja: HojaRutaGrupo;
  diaFecha: string;
  busId: string;
  accion: 'PARADA' | 'ASIGNAR_FRECUENCIA' | 'CAMBIAR_BUS';
  frecuencia?: FrecuenciaRow;
  nuevoBus?: BusRow;
  todosBusesGrupo: BusRow[];
}

/**
 * Edita una celda individual (bus × día) en una HojaRutaGrupo:
 * - PARADA: deja al bus en descanso reglamentario ese día.
 * - ASIGNAR_FRECUENCIA: asigna o mueve una frecuencia a ese bus en ese día.
 * - CAMBIAR_BUS: intercambia el bus asignado a la frecuencia actual de la celda.
 */
export function actualizarCeldaMatrizHojaRuta({
  hoja,
  diaFecha,
  busId,
  accion,
  frecuencia,
  nuevoBus,
  todosBusesGrupo,
}: ActualizarCeldaMatrizParams): HojaRutaGrupo {
  const busesHabilitados = todosBusesGrupo.filter((b) => b.activo);

  if (accion === 'CAMBIAR_BUS' && nuevoBus) {
    const diaObjetivo = hoja.dias.find((d) => d.fecha === diaFecha);
    const asigActual = diaObjetivo?.asignaciones.find((a) => a.busId === busId);
    if (asigActual) {
      // Permitir intercambio manteniendo compatibilidad incluso si luego se re-guarda
      const hojaTemporal: HojaRutaGrupo = { ...hoja, estado: 'BORRADOR' };
      const actualizada = reemplazarBusEnHojaRuta(
        hojaTemporal,
        diaFecha,
        asigActual.frecuenciaId,
        nuevoBus,
        busesHabilitados
      );
      return { ...actualizada, estado: hoja.estado };
    }
    return hoja;
  }

  const busObj = busesHabilitados.find((b) => b.id === busId);

  const nuevosDias = hoja.dias.map((dia) => {
    if (dia.fecha !== diaFecha) return dia;

    let nuevasAsignaciones = [...dia.asignaciones];

    if (accion === 'PARADA') {
      nuevasAsignaciones = nuevasAsignaciones.filter((a) => a.busId !== busId);
    } else if (accion === 'ASIGNAR_FRECUENCIA' && frecuencia && busObj) {
      // Quitar cualquier asignación previa de este bus o de esta misma frecuencia en el mismo día
      const existente = nuevasAsignaciones.find((a) => a.frecuenciaId === frecuencia.id);
      nuevasAsignaciones = nuevasAsignaciones.filter(
        (a) => a.busId !== busId && a.frecuenciaId !== frecuencia.id
      );

      nuevasAsignaciones.push({
        frecuenciaId: frecuencia.id,
        fecha: dia.fecha,
        origen: frecuencia.origen,
        destino: frecuencia.destino,
        hora: frecuencia.hora,
        precio: frecuencia.precioBase,
        duracionEstimada: frecuencia.duracion ?? null,
        busId: busObj.id,
        numeroBus: busObj.numero,
        placa: busObj.placa,
        capacidad: busObj.capacidad,
        choferId: existente?.choferId ?? null,
        nombreChofer: existente?.nombreChofer ?? null,
        editadoManual: true,
      });

      nuevasAsignaciones.sort((a, b) =>
        `${a.hora}-${a.origen}-${a.destino}`.localeCompare(`${b.hora}-${b.origen}-${b.destino}`)
      );
    }

    const busesAsignadosIds = new Set(nuevasAsignaciones.map((a) => a.busId));
    const nuevosBusesEnParada = busesHabilitados
      .filter((b) => !busesAsignadosIds.has(b.id))
      .map((b) => ({ busId: b.id, numeroBus: b.numero, placa: b.placa }));

    return {
      ...dia,
      asignaciones: nuevasAsignaciones,
      busesEnParada: nuevosBusesEnParada,
    };
  });

  return {
    ...hoja,
    dias: nuevosDias,
  };
}

/**
 * Valida tras ediciones manuales si cada bus activo mantiene al menos
 * MIN_DIAS_PARADA_POR_CICLO (2) días de parada cuando se programa un ciclo completo.
 */
export function validarDescansoCicloHoja(
  hoja: HojaRutaGrupo,
  busesGrupo: BusRow[]
): { ok: boolean; alertas: string[] } {
  const busesActivos = busesGrupo.filter((b) => b.activo);
  if (busesActivos.length === 0 || hoja.dias.length < busesActivos.length) {
    return { ok: true, alertas: [] };
  }

  const alertas: string[] = [];
  for (const bus of busesActivos) {
    const diasEnParada = hoja.dias.filter(
      (d) => !d.asignaciones.some((a) => a.busId === bus.id)
    ).length;
    if (diasEnParada < MIN_DIAS_PARADA_POR_CICLO) {
      alertas.push(
        `Disco #${bus.numero} (${bus.placa}) tiene solo ${diasEnParada} día(s) de parada en el ciclo (mínimo reglamentario ANT: ${MIN_DIAS_PARADA_POR_CICLO}).`
      );
    }
  }

  return { ok: alertas.length === 0, alertas };
}

/**
 * Permite modificar manualmente origen, destino, hora y fecha de una asignación
 * en estado BORRADOR antes de aprobar la hoja de ruta.
 */
export function editarDetallesAsignacionHojaRuta(
  hoja: HojaRutaGrupo,
  diaFecha: string,
  frecuenciaId: string,
  cambios: {
    origen?: string;
    destino?: string;
    hora?: string;
    fecha?: string;
  }
): HojaRutaGrupo {
  if (hoja.estado === 'APROBADA') {
    throw new Error('No se puede editar una hoja de ruta que ya fue aprobada.');
  }

  return {
    ...hoja,
    dias: hoja.dias.map((dia) => {
      if (dia.fecha !== diaFecha) return dia;
      return {
        ...dia,
        asignaciones: dia.asignaciones.map((asig) => {
          if (asig.frecuenciaId !== frecuenciaId) return asig;
          return {
            ...asig,
            origen: cambios.origen !== undefined ? cambios.origen : asig.origen,
            destino: cambios.destino !== undefined ? cambios.destino : asig.destino,
            hora: cambios.hora !== undefined ? cambios.hora : asig.hora,
            fecha: cambios.fecha !== undefined ? cambios.fecha : (asig.fecha ?? dia.fecha),
            editadoManual: true,
          };
        }),
      };
    }),
  };
}
