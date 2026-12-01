import { createClient } from '@/lib/supabase/client';
import type { Database } from '@/types/database.types';
import {
  construirSecuenciaParadas,
  validarOrdenParadas,
  calcularTarifaTramo as calcularTarifaTramoPuro,
  filtrarAsientosOcupadosEnTramo,
} from '@/lib/services/tramosService';
import {
  validarCedulaDetallada,
  calcularTarifaFinal,
} from '@/lib/services/cedulaService';
import {
  calcularControlFlota,
  determinarBusesEnParada,
  asignarFlotaDiariaYParadas,
  generarHojaRutaDiaria,
  obtenerEstadoBusEnFecha,
  verificarConflictoBusEnParada,
} from '@/lib/services/hojasRutaService';
import {
  DEFAULT_PLANES_MEMBRESIA,
  obtenerFechaHoyISO,
  calcularFechaVencimiento,
  resolverEstadoSuscripcion,
  validarActivacionPlanPorSuperAdmin,
  puedeDestacarRuta,
  construirResumenSuscripcion,
  ordenarResultadosConDestacadas,
} from '@/lib/services/planesDestacadosService';
import {
  puedeGenerarOMostrarQr,
  esBoletoReservaExpirada,
  TIEMPO_RESERVA_SEGUNDOS,
} from '@/lib/services/reservaExpiracionService';
import {
  mapearErrorPostgresBus,
  derivarAsientosVIPNumeros,
  validarNombrePlantilla,
} from '@/lib/services/flotaValidacionService';
import { PLANTILLAS_POR_DEFECTO } from '@/data/plantillasPorDefecto';
import type {
  Result,
  CooperativaRow,
  BusRow,
  FrecuenciaRow,
  ParadaFrecuenciaRow,
  RutaRow,
  BoletoRow,
  BitacoraViajeRow,
  BitacoraViajeInsert,
  ConfiguracionAppRow,
  UsuarioRow,
  PlantillaBusRow,
  VerificacionUsoOperativoResult,
  ParadaRuta,
  ValidacionTramoResult,
  CalculoTarifaTramo,
  ConsultaDisponibilidadTramoResult,
  BeneficiarioDescuento,
  DatosPasajeroValidacion,
  ResultadoValidacionCedula,
  DesgloseTarifaFinal,
  RegistroDiaParada,
  AsignacionBusFrecuencia,
  ControlFlotaANT,
  HojaRutaDiaria,
  PlanMembresiaRow,
  SuscripcionCooperativaRow,
  RutaDestacadaRow,
  ResumenSuscripcionCoop,
  RolUsuario,
  GrupoBusRow,
  HojaRutaGrupo,
} from '@/lib/types';

export type {
  Result,
  CooperativaRow,
  BusRow,
  FrecuenciaRow,
  ParadaFrecuenciaRow,
  RutaRow,
  BoletoRow,
  BitacoraViajeRow,
  BitacoraViajeInsert,
  ConfiguracionAppRow,
  UsuarioRow,
  ParadaRuta,
  ValidacionTramoResult,
  CalculoTarifaTramo,
  ConsultaDisponibilidadTramoResult,
  BeneficiarioDescuento,
  DatosPasajeroValidacion,
  ResultadoValidacionCedula,
  DesgloseTarifaFinal,
  RegistroDiaParada,
  AsignacionBusFrecuencia,
  ControlFlotaANT,
  HojaRutaDiaria,
  PlanMembresiaRow,
  SuscripcionCooperativaRow,
  RutaDestacadaRow,
  ResumenSuscripcionCoop,
};

export {
  calcularControlFlota,
  determinarBusesEnParada,
  asignarFlotaDiariaYParadas,
  generarHojaRutaDiaria,
  obtenerEstadoBusEnFecha,
  verificarConflictoBusEnParada,
  ordenarResultadosConDestacadas,
};

const DEFAULT_CONFIG_APP: ConfiguracionAppRow = {
  id: 'conf-001',
  nombreApp: 'EcuRutas - Sistema Interprovincial',
  logoUrl: null,
  colorPrimaria: '#b91c1c',
  colorSecundaria: '#dc2626',
  redesSociales: {
    facebook: 'https://facebook.com/ecurutas',
    twitter: 'https://twitter.com/ecurutas',
    instagram: 'https://instagram.com/ecurutas',
  },
  soporteEmail: 'soporte@ecurutas.uta.edu.ec',
  soporteTelefono: '+593 3 282 1234',
  updatedAt: new Date().toISOString(),
};

const DEFAULT_COOPERATIVAS: CooperativaRow[] = [
  {
    id: 'coop-001',
    nombre: 'Cooperativa de Transportes Baños',
    ruc: '1890001234001',
    telefono: '032740123',
    direccion: 'Av. Amazonas y Terminal Terrestre, Baños',
    logoUrl: null,
    colorPrimaria: null,
    colorSecundaria: null,
    activo: true,
  },
  {
    id: 'coop-002',
    nombre: 'Flota Pelileo C.A.',
    ruc: '1890004567001',
    telefono: '032871045',
    direccion: 'Calle Confraternidad y García Moreno, Pelileo',
    logoUrl: null,
    colorPrimaria: null,
    colorSecundaria: null,
    activo: true,
  },
  {
    id: 'coop-003',
    nombre: 'CITA Express Interprovincial',
    ruc: '1890009876001',
    telefono: '032520890',
    direccion: 'Terminal Terrestre Ingahurco, Ambato',
    logoUrl: null,
    colorPrimaria: null,
    colorSecundaria: null,
    activo: true,
  },
  {
    id: 'coop-004',
    nombre: 'Cooperativa Ambato Express',
    ruc: '1890003322001',
    telefono: '032821234',
    direccion: 'Av. Las Américas y González Suárez, Ambato',
    logoUrl: null,
    colorPrimaria: null,
    colorSecundaria: null,
    activo: true,
  },
];

const DEFAULT_BUSES: BusRow[] = [
  {
    id: 'bus-001',
    cooperativaId: 'coop-001',
    grupoBusId: null,
    numero: 14,
    placa: 'TAA-1420',
    chasis: 'Hino AK8JRSA',
    carroceria: 'Varycca Doble Piso',
    marca: 'Hino',
    fotoUrl: null,
    capacidad: 40,
    asientosVIP: 8,
    asientosVIPNumeros: [1, 2, 3, 4, 5, 6, 7, 8],
    diasParada: [1],
    activo: true,
  },
  {
    id: 'bus-002',
    cooperativaId: 'coop-001',
    grupoBusId: null,
    numero: 28,
    placa: 'TAA-2890',
    chasis: 'Mercedes-Benz OF-1721',
    carroceria: 'Marcopolo Paradiso G7',
    marca: 'Mercedes-Benz',
    fotoUrl: null,
    capacidad: 40,
    asientosVIP: 8,
    asientosVIPNumeros: [1, 2, 3, 4, 5, 6, 7, 8],
    diasParada: [3],
    activo: true,
  },
  {
    id: 'bus-003',
    cooperativaId: 'coop-002',
    grupoBusId: null,
    numero: 5,
    placa: 'TBA-1005',
    chasis: 'Scania K360',
    carroceria: 'Carrocerías Picosa',
    marca: 'Scania',
    fotoUrl: null,
    capacidad: 36,
    asientosVIP: 0,
    asientosVIPNumeros: [],
    diasParada: [2],
    activo: true,
  },
  {
    id: 'bus-004',
    cooperativaId: 'coop-003',
    grupoBusId: null,
    numero: 42,
    placa: 'TBA-4299',
    chasis: 'Yutong ZK6122H9',
    carroceria: 'Yutong Bus',
    marca: 'Yutong',
    fotoUrl: null,
    capacidad: 44,
    asientosVIP: 10,
    asientosVIPNumeros: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10],
    diasParada: [4],
    activo: true,
  },
  {
    id: 'bus-005',
    cooperativaId: 'coop-004',
    grupoBusId: null,
    numero: 10,
    placa: 'TAA-5520',
    chasis: 'Hino RN8J',
    carroceria: 'Cepeda Interprovincial',
    marca: 'Hino',
    fotoUrl: null,
    capacidad: 42,
    asientosVIP: 6,
    asientosVIPNumeros: [1, 2, 3, 4, 5, 6],
    diasParada: [5],
    activo: true,
  },
];

const DEFAULT_FRECUENCIAS: FrecuenciaRow[] = [
  {
    id: 'frec-001',
    cooperativaId: 'coop-001',
    grupoFrecuenciaId: null,
    resolucionANT: 'ANT-2024-EXP-0891',
    origen: 'Ambato',
    destino: 'Quito',
    hora: '06:00',
    tipoViaje: 'Directo',
    activa: true,
    duracion: '2h 30m',
    precioBase: 5.0,
    preciosPorTramo: { Ambato: 0, Salcedo: 1.0, Latacunga: 1.5, Machachi: 3.5, Quito: 5.0 },
  },
  {
    id: 'frec-002',
    cooperativaId: 'coop-001',
    grupoFrecuenciaId: null,
    resolucionANT: 'ANT-2024-EXP-0892',
    origen: 'Ambato',
    destino: 'Quito',
    hora: '08:30',
    tipoViaje: 'Con paradas intermedias',
    activa: true,
    duracion: '3h 15m',
    precioBase: 5.0,
    preciosPorTramo: { Ambato: 0, Salcedo: 1.0, Latacunga: 1.5, Machachi: 3.5, Quito: 5.0 },
  },
  {
    id: 'frec-003',
    cooperativaId: 'coop-002',
    grupoFrecuenciaId: null,
    resolucionANT: 'ANT-2024-EXP-0893',
    origen: 'Pelileo',
    destino: 'Baños',
    hora: '10:00',
    tipoViaje: 'Directo',
    activa: true,
    duracion: '45m',
    precioBase: 2.5,
    preciosPorTramo: null,
  },
  {
    id: 'frec-004',
    cooperativaId: 'coop-003',
    grupoFrecuenciaId: null,
    resolucionANT: 'ANT-2024-EXP-0894',
    origen: 'Ambato',
    destino: 'Guayaquil',
    hora: '09:00',
    tipoViaje: 'Con paradas intermedias',
    activa: true,
    duracion: '6h 00m',
    precioBase: 10.0,
    preciosPorTramo: { Ambato: 0, Riobamba: 2.5, Pallatanga: 5.0, Bucay: 7.5, Guayaquil: 10.0 },
  },
  {
    id: 'frec-005',
    cooperativaId: 'coop-004',
    grupoFrecuenciaId: null,
    resolucionANT: 'ANT-2024-EXP-0895',
    origen: 'Ambato',
    destino: 'Cuenca',
    hora: '13:00',
    tipoViaje: 'Con paradas intermedias',
    activa: true,
    duracion: '7h 30m',
    precioBase: 12.0,
    preciosPorTramo: null,
  },
];

const DEFAULT_PARADAS: ParadaFrecuenciaRow[] = [
  { id: 'par-001', frecuenciaId: 'frec-002', ciudad: 'Salcedo', orden: 1 },
  { id: 'par-002', frecuenciaId: 'frec-002', ciudad: 'Latacunga', orden: 2 },
  { id: 'par-003', frecuenciaId: 'frec-002', ciudad: 'Machachi', orden: 3 },
  { id: 'par-004', frecuenciaId: 'frec-004', ciudad: 'Riobamba', orden: 1 },
  { id: 'par-005', frecuenciaId: 'frec-004', ciudad: 'Pallatanga', orden: 2 },
  { id: 'par-006', frecuenciaId: 'frec-004', ciudad: 'Bucay', orden: 3 },
];

const DEFAULT_RUTAS: RutaRow[] = [
  {
    id: 'ruta-001',
    frecuenciaId: 'frec-001',
    fecha: new Date().toISOString().split('T')[0],
    busId: 'bus-001',
    estado: 'programada',
    inicio: null,
    completada: false,
    precio: 5.0,
    choferId: null,
  },
  {
    id: 'ruta-002',
    frecuenciaId: 'frec-002',
    fecha: new Date().toISOString().split('T')[0],
    busId: 'bus-002',
    estado: 'programada',
    inicio: null,
    completada: false,
    precio: 5.0,
    choferId: null,
  },
  {
    id: 'ruta-003',
    frecuenciaId: 'frec-003',
    fecha: new Date().toISOString().split('T')[0],
    busId: 'bus-003',
    estado: 'programada',
    inicio: null,
    completada: false,
    precio: 2.5,
    choferId: null,
  },
  {
    id: 'ruta-004',
    frecuenciaId: 'frec-004',
    fecha: new Date().toISOString().split('T')[0],
    busId: 'bus-004',
    estado: 'programada',
    inicio: null,
    completada: false,
    precio: 10.0,
    choferId: null,
  },
  {
    id: 'ruta-005',
    frecuenciaId: 'frec-005',
    fecha: new Date().toISOString().split('T')[0],
    busId: 'bus-005',
    estado: 'programada',
    inicio: null,
    completada: false,
    precio: 12.0,
    choferId: null,
  },
];


function formatError(err: unknown): string {
  if (err instanceof Error) return err.message;
  if (typeof err === 'object' && err !== null && 'message' in err) {
    return String((err as { message: unknown }).message);
  }
  return String(err);
}

function parsearNumerosAsiento(value: unknown): number[] | null {
  if (Array.isArray(value)) {
    const numeros = value.map(Number).filter((numero) => Number.isInteger(numero) && numero > 0);
    return numeros.length > 0 ? numeros : null;
  }
  if (typeof value !== 'string' || value.trim() === '') return null;

  const texto = value.trim();
  try {
    const parsed: unknown = JSON.parse(texto);
    if (Array.isArray(parsed)) return parsearNumerosAsiento(parsed);
  } catch {
    // También aceptamos listas guardadas como "1,2" o "{1,2}".
  }

  const numeros = texto
    .replace(/^\{|\}$/g, '')
    .split(/[;,\s]+/)
    .map(Number)
    .filter((numero) => Number.isInteger(numero) && numero > 0);
  return numeros.length > 0 ? numeros : null;
}

function normalizarBus(row: BusRow): BusRow {
  const raw = row as BusRow & { asientosVIPNumeros: unknown };
  return { ...row, asientosVIPNumeros: parsearNumerosAsiento(raw.asientosVIPNumeros) };
}

/**
 * Servicio centralizado de acceso a datos conectado directamente a Supabase (PostgreSQL)
 * con tipado estricto y patrón uniforme Result<T>.
 */
/**
 * Normaliza una duración ingresada como minutos enteros (`450`) o texto
 * (`7h 30m`, `7h`, `45m`, `45 min`, `07:30`) a un entero positivo en minutos
 * compatible con la columna `INTEGER` `Frecuencia.duracion` en Supabase.
 */
export function parsearDuracionAMinutos(
  valor: string | number | null | undefined
): { minutos: number | null; error?: string } {
  if (valor === null || valor === undefined) {
    return { minutos: null };
  }

  if (typeof valor === 'number') {
    if (!Number.isFinite(valor) || !Number.isInteger(valor) || valor <= 0) {
      return {
        minutos: null,
        error:
          'Formato de duración inválido. Usa minutos enteros mayores a 0 (ej. 450) o expresiones como 7h 30m, 7h, 45m o 07:30.',
      };
    }
    return { minutos: valor };
  }

  const limpio = valor.trim().toLowerCase();
  if (!limpio) {
    return { minutos: null };
  }

  // 1. Minutos enteros directos: "450"
  if (/^\d+$/.test(limpio)) {
    const mins = Number.parseInt(limpio, 10);
    if (mins <= 0) {
      return {
        minutos: null,
        error: 'La duración estimada debe ser mayor a 0 minutos.',
      };
    }
    return { minutos: mins };
  }

  // 2. Formato reloj HH:MM: "07:30", "2:15"
  const matchReloj = limpio.match(/^(\d{1,2}):(\d{1,2})$/);
  if (matchReloj) {
    const horas = Number.parseInt(matchReloj[1], 10);
    const mins = Number.parseInt(matchReloj[2], 10);
    if (mins >= 60) {
      return {
        minutos: null,
        error: 'Formato HH:MM inválido: los minutos deben estar entre 00 y 59 (ej. 07:30).',
      };
    }
    const total = horas * 60 + mins;
    if (total <= 0) {
      return {
        minutos: null,
        error: 'La duración estimada debe ser mayor a 0 minutos.',
      };
    }
    return { minutos: total };
  }

  // 3. Expresiones tipo "7h 30m", "7h30m", "7h", "45m", "45 min", "2 horas 30 minutos"
  const matchHumano = limpio.match(
    /^(?:(\d+)\s*(?:h|hr|hrs|hora|horas))?\s*(?:(\d+)\s*(?:m|min|mins|minuto|minutos))?$/
  );
  if (matchHumano && (matchHumano[1] !== undefined || matchHumano[2] !== undefined)) {
    const horas = matchHumano[1] ? Number.parseInt(matchHumano[1], 10) : 0;
    const mins = matchHumano[2] ? Number.parseInt(matchHumano[2], 10) : 0;
    const total = horas * 60 + mins;
    if (total <= 0) {
      return {
        minutos: null,
        error: 'La duración estimada debe ser mayor a 0 minutos.',
      };
    }
    return { minutos: total };
  }

  return {
    minutos: null,
    error:
      'Formato de duración inválido. Usa minutos enteros (ej. 450) o expresiones como 7h 30m, 7h, 45m o 07:30.',
  };
}

export const dataService = {
  // ==========================================
  // CONFIGURACIÓN APP ("ConfiguracionApp")
  // ==========================================
  async fetchConfig(): Promise<Result<ConfiguracionAppRow>> {
    const supabase = createClient();
    try {
      const { data, error } = await supabase
        .from('ConfiguracionApp')
        .select('*')
        .limit(1)
        .maybeSingle();

      if (error) return { data: null, error: error.message };
      if (!data) return { data: DEFAULT_CONFIG_APP, error: null };
      const rawConfig = data as ConfiguracionAppRow;
      const legacyBlues = ['#1e3a8a', '#2563eb', '#1d4ed8', '#3b82f6', '#1e40af', '#0f172a'];
      const normalizedPrimary =
        !rawConfig.colorPrimaria || legacyBlues.includes(rawConfig.colorPrimaria.toLowerCase())
          ? '#b91c1c'
          : rawConfig.colorPrimaria;
      const normalizedSecondary =
        !rawConfig.colorSecundaria || legacyBlues.includes(rawConfig.colorSecundaria.toLowerCase())
          ? '#dc2626'
          : rawConfig.colorSecundaria;
      return {
        data: {
          ...rawConfig,
          colorPrimaria: normalizedPrimary,
          colorSecundaria: normalizedSecondary,
        },
        error: null,
      };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async getConfig(): Promise<ConfiguracionAppRow> {
    const res = await this.fetchConfig();
    return res.data ?? DEFAULT_CONFIG_APP;
  },

  async saveConfig(changes: Partial<ConfiguracionAppRow>): Promise<Result<ConfiguracionAppRow>> {
    const supabase = createClient();
    try {
      const current = await this.getConfig();
      const updated: ConfiguracionAppRow = {
        ...current,
        ...changes,
        updatedAt: new Date().toISOString(),
      };
      const { data, error } = await supabase
        .from('ConfiguracionApp')
        .upsert(updated)
        .select()
        .single();

      if (error) return { data: null, error: error.message };
      return { data: (data as ConfiguracionAppRow) ?? updated, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async updateConfig(changes: Partial<ConfiguracionAppRow>): Promise<ConfiguracionAppRow> {
    const res = await this.saveConfig(changes);
    if (res.data) return res.data;
    const current = await this.getConfig();
    return { ...current, ...changes, updatedAt: new Date().toISOString() };
  },

  // ==========================================
  // COOPERATIVAS ("Cooperativa")
  // ==========================================
  async fetchCooperativas(cooperativaId?: string): Promise<Result<CooperativaRow[]>> {
    const supabase = createClient();
    try {
      let query = supabase.from('Cooperativa').select('*').order('nombre', { ascending: true });
      if (cooperativaId) query = query.eq('id', cooperativaId);
      const { data, error } = await query;

      if (error) return { data: null, error: error.message };
      return { data: (data ?? []) as CooperativaRow[], error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async getCooperativas(cooperativaId?: string): Promise<CooperativaRow[]> {
    const res = await this.fetchCooperativas(cooperativaId);
    const cooperativas = res.data && res.data.length > 0 ? res.data : DEFAULT_COOPERATIVAS;
    return cooperativaId ? cooperativas.filter((coop) => coop.id === cooperativaId) : cooperativas;
  },

  async insertCooperativa(coop: Omit<CooperativaRow, 'id'>): Promise<Result<CooperativaRow>> {
    const supabase = createClient();
    const newCoop: CooperativaRow = {
      ...coop,
      id: `coop-${Date.now()}`,
    };
    try {
      const { data, error } = await supabase
        .from('Cooperativa')
        .insert(newCoop)
        .select()
        .single();

      if (error) return { data: null, error: error.message };
      return { data: data as CooperativaRow, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async createCooperativa(coop: Omit<CooperativaRow, 'id'>): Promise<CooperativaRow> {
    const res = await this.insertCooperativa(coop);
    if (res.data) return res.data;
    throw new Error(res.error ?? 'No se pudo crear la cooperativa en Supabase');
  },

  async patchCooperativa(id: string, changes: Partial<CooperativaRow>): Promise<Result<CooperativaRow>> {
    const supabase = createClient();
    try {
      const { data, error } = await supabase
        .from('Cooperativa')
        .update(changes)
        .eq('id', id)
        .select()
        .single();

      if (error) return { data: null, error: error.message };
      return { data: data as CooperativaRow, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async updateCooperativa(id: string, changes: Partial<CooperativaRow>): Promise<void> {
    await this.patchCooperativa(id, changes);
  },

  // ==========================================
  // BUSES ("Bus")
  // ==========================================
  async fetchBuses(cooperativaId?: string): Promise<Result<BusRow[]>> {
    const supabase = createClient();
    try {
      let query = supabase.from('Bus').select('*').order('numero', { ascending: true });
      if (cooperativaId) {
        query = query.eq('cooperativaId', cooperativaId);
      }
      const { data, error } = await query;
      if (error) return { data: null, error: error.message };
      return { data: ((data ?? []) as BusRow[]).map(normalizarBus), error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async getBuses(cooperativaId?: string): Promise<BusRow[]> {
    const res = await this.fetchBuses(cooperativaId);
    const list = res.data && res.data.length > 0 ? res.data : DEFAULT_BUSES;
    return cooperativaId ? list.filter((b) => b.cooperativaId === cooperativaId) : list;
  },

  async insertBus(bus: Omit<BusRow, 'id'>): Promise<Result<BusRow>> {
    const supabase = createClient();
    const newBus: BusRow = {
      ...bus,
      id: `bus-${Date.now()}`,
    };

    // Si viene con distribución de asientos, sincronizar automáticamente capacidad y asientos VIP
    if (newBus.distribucionAsientos) {
      const derivado = derivarAsientosVIPNumeros(newBus.distribucionAsientos);
      newBus.asientosVIPNumeros = derivado.asientosVIPNumeros;
      newBus.asientosVIP = derivado.asientosVipCount;
      newBus.capacidad = derivado.capacidadTotal;
    }

    try {
      const { data, error } = await supabase
        .from('Bus')
        .insert(newBus as unknown as Database['public']['Tables']['Bus']['Insert'])
        .select()
        .single();
      if (error) {
        return { data: null, error: mapearErrorPostgresBus(error) };
      }
      return { data: normalizarBus(data as BusRow), error: null };
    } catch (err: unknown) {
      return { data: null, error: mapearErrorPostgresBus(err) };
    }
  },

  async createBus(bus: Omit<BusRow, 'id'>): Promise<BusRow> {
    const res = await this.insertBus(bus);
    if (res.data) return res.data;
    throw new Error(res.error ?? 'No se pudo registrar la unidad en Supabase.');
  },

  async patchBus(id: string, changes: Partial<BusRow>): Promise<Result<BusRow>> {
    const supabase = createClient();

    // Si se actualiza la distribución de asientos, mantener derivados sincronizados
    const payload = { ...changes };
    if (payload.distribucionAsientos) {
      const derivado = derivarAsientosVIPNumeros(payload.distribucionAsientos);
      payload.asientosVIPNumeros = derivado.asientosVIPNumeros;
      payload.asientosVIP = derivado.asientosVipCount;
      payload.capacidad = derivado.capacidadTotal;
    }

    try {
      const { data, error } = await supabase
        .from('Bus')
        .update(payload as unknown as Database['public']['Tables']['Bus']['Update'])
        .eq('id', id)
        .select()
        .single();

      if (error) {
        return { data: null, error: mapearErrorPostgresBus(error) };
      }
      return { data: normalizarBus(data as BusRow), error: null };
    } catch (err: unknown) {
      return { data: null, error: mapearErrorPostgresBus(err) };
    }
  },

  async updateBus(id: string, changes: Partial<BusRow>): Promise<BusRow> {
    const res = await this.patchBus(id, changes);
    if (res.data) return res.data;
    throw new Error(res.error ?? 'No se pudo actualizar la unidad.');
  },

  /**
   * Cambia el estado activo de una unidad (poner en taller / habilitar).
   */
  async toggleBusStatus(busId: string, activo: boolean): Promise<Result<BusRow>> {
    return this.patchBus(busId, { activo });
  },

  // ==========================================
  // VERIFICACIÓN DE HOJAS DE RUTA (TICKET ECU-3 / #67)
  // ==========================================
  /**
   * Verifica si una unidad está asignada a viajes programados o en curso a partir de hoy.
   */
  async verificarBusEnHojasRuta(busId: string): Promise<VerificacionUsoOperativoResult> {
    const supabase = createClient();
    try {
      // TODO (Dev 1 / ECU-1): Cuando el PR de HojaRutaGrupo (#XX) sea integrado en develop,
      // consultar también la tabla HojaRutaGrupoBus donde estado IN ('BORRADOR', 'APROBADA')
      // para bloquear la desactivación de buses comprometidos en grupos operativos.
      const hoy = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('Ruta')
        .select('id, fecha, estado, frecuenciaId')
        .eq('busId', busId)
        .gte('fecha', hoy)
        .in('estado', ['programada', 'en_curso']);

      if (error || !data) {
        return { enUso: false, rutasActivas: 0, detalleRutas: [] };
      }

      const detalleRutas = (data as Array<{ id: string; fecha: string; estado: string; frecuenciaId: string }>).map((r) => ({
        id: r.id,
        fecha: r.fecha,
        origenDestino: `Frecuencia: ${r.frecuenciaId}`,
        estado: r.estado,
      }));

      const enUso = detalleRutas.length > 0;
      return {
        enUso,
        rutasActivas: detalleRutas.length,
        detalleRutas,
        mensaje: enUso
          ? `La unidad está asignada a ${detalleRutas.length} viaje(s) activo(s) o programado(s). Si la pone en taller o deshabilita, esas rutas quedarán sin bus asignado.`
          : undefined,
      };
    } catch {
      return { enUso: false, rutasActivas: 0, detalleRutas: [] };
    }
  },

  /**
   * Verifica si una frecuencia tiene salidas programadas o en curso a partir de hoy antes de deshabilitarla.
   */
  async verificarFrecuenciaEnHojasRuta(frecuenciaId: string): Promise<VerificacionUsoOperativoResult> {
    const supabase = createClient();
    try {
      const hoy = new Date().toISOString().split('T')[0];
      const { data, error } = await supabase
        .from('Ruta')
        .select('id, fecha, estado, busId')
        .eq('frecuenciaId', frecuenciaId)
        .gte('fecha', hoy)
        .in('estado', ['programada', 'en_curso']);

      if (error || !data) {
        return { enUso: false, rutasActivas: 0, detalleRutas: [] };
      }

      const detalleRutas = (data as Array<{ id: string; fecha: string; estado: string; busId: string }>).map((r) => ({
        id: r.id,
        fecha: r.fecha,
        origenDestino: `Salida con bus ${r.busId || 'sin asignar'}`,
        estado: r.estado,
      }));

      const enUso = detalleRutas.length > 0;
      return {
        enUso,
        rutasActivas: detalleRutas.length,
        detalleRutas,
        mensaje: enUso
          ? `La frecuencia posee ${detalleRutas.length} despacho(s) programado(s) o en curso a partir de hoy.`
          : undefined,
      };
    } catch {
      return { enUso: false, rutasActivas: 0, detalleRutas: [] };
    }
  },

  /**
   * Activa o deshabilita una frecuencia en el sistema.
   */
  async toggleFrecuenciaActiva(frecuenciaId: string, activa: boolean): Promise<Result<FrecuenciaRow>> {
    const supabase = createClient();
    try {
      const { data, error } = await supabase
        .from('Frecuencia')
        .update({ activa } as Database['public']['Tables']['Frecuencia']['Update'])
        .eq('id', frecuenciaId)
        .select()
        .single();

      if (error) {
        return { data: null, error: mapearErrorPostgresBus(error) };
      }
      return { data: data as FrecuenciaRow, error: null };
    } catch (err: unknown) {
      return { data: null, error: mapearErrorPostgresBus(err) };
    }
  },

  // ==========================================
  // GESTIÓN DE PLANTILLAS DE ASIENTOS (TICKET ECU-3 / #67)
  // ==========================================
  async fetchPlantillasBus(cooperativaId?: string | null): Promise<Result<PlantillaBusRow[]>> {
    const supabase = createClient();
    try {
      let query = supabase.from('PlantillaBus').select('*').eq('activo', true);
      if (cooperativaId) {
        query = query.or(`esGlobal.eq.true,cooperativaId.is.null,cooperativaId.eq.${cooperativaId}`);
      }
      const { data, error } = await query.order('nombre', { ascending: true });
      if (error) {
        console.warn('Advertencia al consultar PlantillaBus en Supabase:', error.message);
        return { data: PLANTILLAS_POR_DEFECTO, error: null };
      }
      if (!data || data.length === 0) {
        return { data: PLANTILLAS_POR_DEFECTO, error: null };
      }
      return { data: data as unknown as PlantillaBusRow[], error: null };
    } catch (err: unknown) {
      console.warn('Excepción al consultar PlantillaBus:', err);
      return { data: PLANTILLAS_POR_DEFECTO, error: null };
    }
  },

  async getPlantillasBus(cooperativaId?: string | null): Promise<PlantillaBusRow[]> {
    const res = await this.fetchPlantillasBus(cooperativaId);
    return res.data && res.data.length > 0 ? res.data : PLANTILLAS_POR_DEFECTO;
  },

  async createPlantillaBus(
    plantilla: Omit<PlantillaBusRow, 'id' | 'createdAt'> & { id?: string }
  ): Promise<Result<PlantillaBusRow>> {
    // 1. Validar nombre propio (no vacío y no por defecto)
    const validacionNombre = validarNombrePlantilla(plantilla.nombre);
    if (!validacionNombre.ok) {
      return { data: null, error: validacionNombre.error || 'Nombre de plantilla inválido.' };
    }
    const nombreNormalizado = validacionNombre.nombreNormalizado!;

    // 2. Derivar y validar capacidad del croquis
    if (!plantilla.configuracionJson || !plantilla.configuracionJson.plantas) {
      return { data: null, error: 'La plantilla debe incluir la distribución espacial de asientos.' };
    }
    const derivado = derivarAsientosVIPNumeros(plantilla.configuracionJson);
    if (derivado.capacidadTotal <= 0) {
      return { data: null, error: 'La plantilla debe contener al menos 1 asiento de pasajero.' };
    }

    const supabase = createClient();

    // 3. Validar si ya existe una plantilla con el mismo nombre en esa cooperativa o global
    try {
      let queryCheck = supabase
        .from('PlantillaBus')
        .select('id, nombre')
        .ilike('nombre', nombreNormalizado)
        .eq('activo', true);

      if (plantilla.cooperativaId) {
        queryCheck = queryCheck.or(`cooperativaId.eq.${plantilla.cooperativaId},esGlobal.eq.true`);
      }

      const { data: existentes, error: checkError } = await queryCheck;
      if (!checkError && existentes && existentes.length > 0) {
        return {
          data: null,
          error: `Ya existe una plantilla activa con el nombre "${nombreNormalizado}" para esta cooperativa.`,
        };
      }
    } catch (checkErr) {
      console.warn('Advertencia en verificación de nombre de plantilla:', checkErr);
    }

    // 4. Preparar entidad persistente con id real, esGlobal=false por defecto y capacidad derivada
    const idReal =
      plantilla.id ||
      (typeof crypto !== 'undefined' && crypto.randomUUID
        ? `plantilla-${crypto.randomUUID()}`
        : `plantilla-${Date.now()}`);

    const newPlantilla: PlantillaBusRow = {
      ...plantilla,
      id: idReal,
      nombre: nombreNormalizado,
      capacidadTotal: derivado.capacidadTotal,
      esGlobal: plantilla.esGlobal ?? false,
      cooperativaId: plantilla.cooperativaId || null,
      activo: plantilla.activo ?? true,
      configuracionJson: {
        ...plantilla.configuracionJson,
        plantillaNombre: nombreNormalizado,
        capacidadTotal: derivado.capacidadTotal,
        asientosVipCount: derivado.asientosVipCount,
        asientosNormalCount: derivado.asientosNormalCount,
        asientosVipNumeros: derivado.asientosVIPNumeros,
      },
      createdAt: new Date().toISOString(),
    };

    try {
      const { data, error } = await supabase
        .from('PlantillaBus')
        .insert(newPlantilla as unknown as Database['public']['Tables']['PlantillaBus']['Insert'])
        .select()
        .single();
      if (error) return { data: null, error: mapearErrorPostgresBus(error) };
      return { data: (data as unknown as PlantillaBusRow) || newPlantilla, error: null };
    } catch (err: unknown) {
      return { data: null, error: mapearErrorPostgresBus(err) };
    }
  },

  async updatePlantillaBus(
    id: string,
    changes: Partial<PlantillaBusRow>
  ): Promise<Result<PlantillaBusRow>> {
    // Si se incluye actualización de nombre, validarlo
    let nombreNormalizado = changes.nombre;
    if (changes.nombre !== undefined) {
      const validacionNombre = validarNombrePlantilla(changes.nombre);
      if (!validacionNombre.ok) {
        return { data: null, error: validacionNombre.error || 'Nombre de plantilla inválido.' };
      }
      nombreNormalizado = validacionNombre.nombreNormalizado;
    }

    // Si se incluye configuración de croquis, derivar capacidad
    let capacidadDerivada = changes.capacidadTotal;
    let configFinal = changes.configuracionJson;
    if (changes.configuracionJson) {
      const derivado = derivarAsientosVIPNumeros(changes.configuracionJson);
      capacidadDerivada = derivado.capacidadTotal;
      configFinal = {
        ...changes.configuracionJson,
        capacidadTotal: derivado.capacidadTotal,
        asientosVipCount: derivado.asientosVipCount,
        asientosNormalCount: derivado.asientosNormalCount,
        asientosVipNumeros: derivado.asientosVIPNumeros,
      };
    }

    const payload: Partial<PlantillaBusRow> = {
      ...changes,
      ...(nombreNormalizado ? { nombre: nombreNormalizado } : {}),
      ...(capacidadDerivada ? { capacidadTotal: capacidadDerivada } : {}),
      ...(configFinal ? { configuracionJson: configFinal } : {}),
    };

    const supabase = createClient();

    // Validar nombre duplicado si cambió el nombre
    if (nombreNormalizado) {
      try {
        const { data: existentes } = await supabase
          .from('PlantillaBus')
          .select('id, nombre')
          .ilike('nombre', nombreNormalizado)
          .neq('id', id)
          .eq('activo', true);

        if (existentes && existentes.length > 0) {
          return {
            data: null,
            error: `Ya existe otra plantilla activa con el nombre "${nombreNormalizado}".`,
          };
        }
      } catch (checkErr) {
        console.warn('Advertencia en verificación de nombre de plantilla al editar:', checkErr);
      }
    }

    try {
      const { data, error } = await supabase
        .from('PlantillaBus')
        .update(payload as unknown as Database['public']['Tables']['PlantillaBus']['Update'])
        .eq('id', id)
        .select()
        .single();
      if (error) return { data: null, error: mapearErrorPostgresBus(error) };
      return { data: data as unknown as PlantillaBusRow, error: null };
    } catch (err: unknown) {
      return { data: null, error: mapearErrorPostgresBus(err) };
    }
  },

  async togglePlantillaActiva(id: string, activo: boolean): Promise<Result<PlantillaBusRow>> {
    return this.updatePlantillaBus(id, { activo });
  },

  // ==========================================
  // FRECUENCIAS ("Frecuencia") Y PARADAS ("ParadaFrecuencia")
  // ==========================================
  async fetchFrecuencias(filtros?: {
    origen?: string;
    destino?: string;
    cooperativaId?: string;
    soloActivas?: boolean;
  }): Promise<Result<FrecuenciaRow[]>> {
    const supabase = createClient();
    try {
      let query = supabase.from('Frecuencia').select('*').order('hora', { ascending: true });
      if (filtros?.origen) query = query.ilike('origen', `%${filtros.origen}%`);
      if (filtros?.destino) query = query.ilike('destino', `%${filtros.destino}%`);
      if (filtros?.cooperativaId) query = query.eq('cooperativaId', filtros.cooperativaId);
      if (filtros?.soloActivas) query = query.eq('activa', true);

      const { data, error } = await query;
      if (error) return { data: null, error: error.message };
      return { data: (data ?? []) as FrecuenciaRow[], error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async getFrecuencias(filtros?: {
    origen?: string;
    destino?: string;
    cooperativaId?: string;
  }): Promise<FrecuenciaRow[]> {
    const res = await this.fetchFrecuencias(filtros);
    if (res.data && res.data.length > 0) return res.data;
    let list = DEFAULT_FRECUENCIAS;
    if (filtros?.cooperativaId) list = list.filter((f) => f.cooperativaId === filtros.cooperativaId);
    if (filtros?.origen) list = list.filter((f) => f.origen.toLowerCase().includes(filtros.origen!.toLowerCase()));
    if (filtros?.destino) list = list.filter((f) => f.destino.toLowerCase().includes(filtros.destino!.toLowerCase()));
    return list;
  },

  async fetchFrecuenciaById(id: string): Promise<Result<FrecuenciaRow>> {
    const supabase = createClient();
    try {
      const { data, error } = await supabase
        .from('Frecuencia')
        .select('*')
        .eq('id', id)
        .single();
      if (error) {
        const fallback = DEFAULT_FRECUENCIAS.find((f) => f.id === id);
        if (fallback) return { data: fallback, error: null };
        return { data: null, error: error.message };
      }
      return { data: data as FrecuenciaRow, error: null };
    } catch (err: unknown) {
      const fallback = DEFAULT_FRECUENCIAS.find((f) => f.id === id);
      if (fallback) return { data: fallback, error: null };
      return { data: null, error: formatError(err) };
    }
  },

  async getFrecuenciaById(id: string): Promise<FrecuenciaRow | null> {
    const res = await this.fetchFrecuenciaById(id);
    return res.data;
  },

  async insertFrecuencia(frec: Omit<FrecuenciaRow, 'id'>): Promise<Result<FrecuenciaRow>> {
    const supabase = createClient();
    const origenLimpio = frec.origen.trim();
    const destinoLimpio = frec.destino.trim();
    if (!origenLimpio || !destinoLimpio) {
      return { data: null, error: 'El origen y el destino de la frecuencia son obligatorios.' };
    }
    if (origenLimpio.toLowerCase() === destinoLimpio.toLowerCase()) {
      return { data: null, error: 'El origen y el destino no pueden ser la misma ciudad.' };
    }
    if (!Number.isFinite(frec.precioBase) || frec.precioBase <= 0) {
      return { data: null, error: 'La tarifa base debe ser un monto mayor a $0.00.' };
    }

    const duracionNormalizada = parsearDuracionAMinutos(frec.duracion);
    if (duracionNormalizada.error) {
      return { data: null, error: duracionNormalizada.error };
    }

    const newFrec: FrecuenciaRow = {
      ...frec,
      origen: origenLimpio,
      destino: destinoLimpio,
      // La columna `Frecuencia.duracion` en Supabase es INTEGER (minutos)
      duracion: duracionNormalizada.minutos as unknown as string | null,
      id: `frec-${Date.now()}`,
    };
    try {
      // Si se asigna a un GrupoBus al crear, asegurar primero su espejo en GrupoFrecuencia (FK)
      if (newFrec.grupoFrecuenciaId) {
        const espejo = await this.asegurarGrupoFrecuenciaEspejo(newFrec.grupoFrecuenciaId);
        if (espejo.error) {
          return { data: null, error: espejo.error };
        }
      }

      const { data, error } = await supabase
        .from('Frecuencia')
        .insert(newFrec)
        .select()
        .single();

      if (error) return { data: null, error: formatError(error) };
      return { data: data as FrecuenciaRow, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async createFrecuencia(frec: Omit<FrecuenciaRow, 'id'>): Promise<FrecuenciaRow> {
    const res = await this.insertFrecuencia(frec);
    if (res.data) return res.data;
    throw new Error(res.error ?? 'No se pudo crear la frecuencia en Supabase');
  },

  async fetchParadas(frecuenciaId?: string | string[]): Promise<Result<ParadaFrecuenciaRow[]>> {
    const supabase = createClient();
    try {
      if (Array.isArray(frecuenciaId) && frecuenciaId.length === 0) return { data: [], error: null };
      let query = supabase
        .from('ParadaFrecuencia')
        .select('*')
        .order('orden', { ascending: true });

      if (Array.isArray(frecuenciaId)) query = query.in('frecuenciaId', frecuenciaId);
      else if (frecuenciaId) query = query.eq('frecuenciaId', frecuenciaId);
      const { data, error } = await query;
      if (error) return { data: null, error: error.message };
      return { data: (data ?? []) as ParadaFrecuenciaRow[], error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async getParadas(frecuenciaId?: string | string[]): Promise<ParadaFrecuenciaRow[]> {
    const res = await this.fetchParadas(frecuenciaId);
    const list = res.data && res.data.length > 0 ? res.data : DEFAULT_PARADAS;
    if (Array.isArray(frecuenciaId)) return list.filter((p) => frecuenciaId.includes(p.frecuenciaId));
    return frecuenciaId ? list.filter((p) => p.frecuenciaId === frecuenciaId) : list;
  },

  async insertParadaFrecuencia(
    parada: Omit<ParadaFrecuenciaRow, 'id'>
  ): Promise<Result<ParadaFrecuenciaRow>> {
    const supabase = createClient();
    const newParada = {
      ...parada,
      id: `parada-${Date.now()}`,
    };
    try {
      const { data, error } = await supabase
        .from('ParadaFrecuencia')
        .insert(newParada as Database['public']['Tables']['ParadaFrecuencia']['Insert'])
        .select()
        .single();
      if (error) return { data: null, error: mapearErrorPostgresBus(error) };
      return { data: data as ParadaFrecuenciaRow, error: null };
    } catch (err: unknown) {
      return { data: null, error: mapearErrorPostgresBus(err) };
    }
  },

  async deleteParadaFrecuencia(paradaId: string): Promise<Result<boolean>> {
    const supabase = createClient();
    try {
      const { error } = await supabase
        .from('ParadaFrecuencia')
        .delete()
        .eq('id', paradaId);
      if (error) return { data: null, error: mapearErrorPostgresBus(error) };
      return { data: true, error: null };
    } catch (err: unknown) {
      return { data: null, error: mapearErrorPostgresBus(err) };
    }
  },

  async reordenarParadasFrecuencia(
    ordenes: Array<{ id: string; orden: number }>
  ): Promise<Result<boolean>> {
    const supabase = createClient();
    try {
      for (const item of ordenes) {
        await supabase
          .from('ParadaFrecuencia')
          .update({ orden: item.orden } as Database['public']['Tables']['ParadaFrecuencia']['Update'])
          .eq('id', item.id);
      }
      return { data: true, error: null };
    } catch (err: unknown) {
      return { data: null, error: mapearErrorPostgresBus(err) };
    }
  },

  // ============================================================================
  // INTEGRACIÓN ASÍNCRONA: PARADAS INTERMEDIAS Y TRAMOS (ISSUE #14)
  // ============================================================================

  /**
   * Obtiene la secuencia completa y unificada de paradas (origen, intermedias y destino)
   * para una frecuencia desde la base de datos Supabase.
   */
  async fetchParadasCompletas(frecuenciaId: string): Promise<Result<ParadaRuta[]>> {
    try {
      const [frecRes, paradasRes] = await Promise.all([
        this.fetchFrecuenciaById(frecuenciaId),
        this.fetchParadas(frecuenciaId),
      ]);

      if (frecRes.error) return { data: null, error: frecRes.error };
      if (!frecRes.data) return { data: null, error: 'Frecuencia no encontrada en Supabase' };
      if (paradasRes.error) return { data: null, error: paradasRes.error };

      const secuencia = construirSecuenciaParadas(frecRes.data, paradasRes.data ?? []);
      return { data: secuencia, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async getParadasCompletas(frecuenciaId: string): Promise<ParadaRuta[]> {
    const res = await this.fetchParadasCompletas(frecuenciaId);
    return res.data ?? [];
  },

  /**
   * Valida asíncronamente que el origen preceda estrictamente al destino
   * en el itinerario de la frecuencia seleccionada.
   */
  async validarTramo(
    frecuenciaId: string,
    origenIdentificador: string,
    destinoIdentificador: string
  ): Promise<Result<ValidacionTramoResult>> {
    try {
      const paradasRes = await this.fetchParadasCompletas(frecuenciaId);
      if (paradasRes.error || !paradasRes.data) {
        return { data: null, error: paradasRes.error ?? 'No se pudo cargar el itinerario de paradas' };
      }

      const validacion = validarOrdenParadas(
        origenIdentificador,
        destinoIdentificador,
        paradasRes.data
      );
      return { data: validacion, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  /**
   * Calcula asíncronamente la tarifa proporcional de un tramo consultando
   * las tarifas oficiales de la frecuencia en Supabase.
   */
  async calcularTarifaTramo(
    frecuenciaId: string,
    origenIdentificador: string,
    destinoIdentificador: string
  ): Promise<Result<CalculoTarifaTramo>> {
    try {
      const [frecRes, paradasRes] = await Promise.all([
        this.fetchFrecuenciaById(frecuenciaId),
        this.fetchParadasCompletas(frecuenciaId),
      ]);

      if (frecRes.error || !frecRes.data) {
        return { data: null, error: frecRes.error ?? 'Frecuencia no encontrada' };
      }
      if (paradasRes.error || !paradasRes.data) {
        return { data: null, error: paradasRes.error ?? 'Paradas no encontradas' };
      }

      const calculo = calcularTarifaTramoPuro(
        frecRes.data,
        origenIdentificador,
        destinoIdentificador,
        paradasRes.data
      );
      return { data: calculo, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  // ============================================================================
  // INTEGRACIÓN ASÍNCRONA: VALIDACIÓN DE CÉDULA Y DESCUENTOS ANT (ISSUE #15)
  // ============================================================================

  /**
   * Valida asíncronamente una cédula ecuatoriana según el algoritmo Módulo 10 del Registro Civil.
   */
  async validarCedula(cedula: string): Promise<Result<ResultadoValidacionCedula>> {
    try {
      const resultado = validarCedulaDetallada(cedula);
      return { data: resultado, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  /**
   * Calcula asíncronamente el desglose de tarifa y aplicación de descuento de ley (50%)
   * para un pasajero según su fecha de nacimiento o condición de discapacidad.
   */
  async calcularTarifaPasajero(
    precioBase: number,
    datosPasajero: Partial<DatosPasajeroValidacion>,
    esVip?: boolean
  ): Promise<Result<DesgloseTarifaFinal>> {
    try {
      const desglose = calcularTarifaFinal(
        precioBase,
        datosPasajero.fechaNacimiento,
        datosPasajero.esDiscapacitado,
        datosPasajero.porcentajeDiscapacidad,
        esVip
      );
      return { data: desglose, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  /**
   * Realiza una validación combinada de identidad y cálculo tarifario antes de emitir un boleto.
   */
  async validarPasajeroYTarifa(
    precioBase: number,
    datosPasajero: DatosPasajeroValidacion,
    esVip?: boolean
  ): Promise<Result<{ cedulaInfo: ResultadoValidacionCedula; tarifaInfo: DesgloseTarifaFinal }>> {
    try {
      const cedulaInfo = validarCedulaDetallada(datosPasajero.cedula);
      if (!cedulaInfo.valida) {
        return { data: null, error: `Cédula de identidad inválida: ${cedulaInfo.mensaje}` };
      }

      const tarifaInfo = calcularTarifaFinal(
        precioBase,
        datosPasajero.fechaNacimiento,
        datosPasajero.esDiscapacitado,
        datosPasajero.porcentajeDiscapacidad,
        esVip
      );

      return { data: { cedulaInfo, tarifaInfo }, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  // ============================================================================
  // INTEGRACIÓN ASÍNCRONA: HOJAS DE RUTA Y DÍAS DE PARADA ANT (ACTIVIDAD 3)
  // ============================================================================

  /**
   * Obtiene el diagnóstico y control de flota para una cooperativa en una fecha dada.
   * Evalúa si existe exceso de buses respecto a frecuencias y requiere Días de Parada.
   */
  async fetchControlFlota(cooperativaId: string, fecha?: string): Promise<Result<ControlFlotaANT>> {
    try {
      const fechaOperacion = fecha || new Date().toISOString().split('T')[0];
      const [busesRes, frecRes] = await Promise.all([
        this.fetchBuses(cooperativaId),
        this.fetchFrecuencias({ cooperativaId, soloActivas: true }),
      ]);

      if (busesRes.error) return { data: null, error: busesRes.error };
      if (frecRes.error) return { data: null, error: frecRes.error };

      const control = calcularControlFlota(
        cooperativaId,
        busesRes.data ?? [],
        frecRes.data ?? [],
        fechaOperacion
      );
      return { data: control, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  /**
   * Genera y retorna asíncronamente la Hoja de Ruta Diaria con control de flota y
   * asignación de unidades / días de parada según la normativa de la ANT.
   */
  async fetchHojaRutaDiaria(
    cooperativaId: string,
    fecha?: string
  ): Promise<Result<HojaRutaDiaria>> {
    try {
      const fechaOperacion = fecha || new Date().toISOString().split('T')[0];
      const [busesRes, frecRes, usuariosRes] = await Promise.all([
        this.fetchBuses(cooperativaId),
        this.fetchFrecuencias({ cooperativaId, soloActivas: true }),
        this.fetchUsuarios(),
      ]);

      if (busesRes.error) return { data: null, error: busesRes.error };
      if (frecRes.error) return { data: null, error: frecRes.error };

      const choferes = (usuariosRes.data ?? []).filter(
        (u) => u.cooperativaId === cooperativaId && u.rol === 'chofer'
      );

      const hojaRuta = generarHojaRutaDiaria(
        cooperativaId,
        fechaOperacion,
        busesRes.data ?? [],
        frecRes.data ?? [],
        choferes
      );

      return { data: hojaRuta, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  /**
   * Retorna la Hoja de Ruta Diaria directamente (método de conveniencia).
   */
  async getHojaRutaDiaria(cooperativaId: string, fecha?: string): Promise<HojaRutaDiaria | null> {
    const res = await this.fetchHojaRutaDiaria(cooperativaId, fecha);
    return res.data;
  },

  /**
   * Sincroniza las asignaciones de la Hoja de Ruta Diaria con la tabla `Ruta` en Supabase.
   * Crea o actualiza las rutas programadas del día, garantizando que los buses
   * en Día de Parada queden estrictamente excluidos de la asignación en vía pública.
   */
  async sincronizarRutasConHojaDiaria(
    hojaRuta: HojaRutaDiaria
  ): Promise<Result<{ creadas: number; omitidas: number }>> {
    const supabase = createClient();
    try {
      const { fecha, asignaciones, busesEnParada } = hojaRuta;
      const busesEnParadaIds = new Set(busesEnParada.map((p) => p.busId));

      const { data: rutasExistentes, error: errorConsulta } = await supabase
        .from('Ruta')
        .select('id, frecuenciaId, busId')
        .eq('fecha', fecha);

      if (errorConsulta) {
        return { data: null, error: errorConsulta.message };
      }

      const rutasYaCreadas = new Set(
        (rutasExistentes ?? []).map((r) => `${r.frecuenciaId}_${r.busId}`)
      );

      let creadas = 0;
      let omitidas = 0;

      for (const asignacion of asignaciones) {
        if (!asignacion.busId || busesEnParadaIds.has(asignacion.busId)) {
          omitidas++;
          continue;
        }

        const clave = `${asignacion.frecuenciaId}_${asignacion.busId}`;
        if (rutasYaCreadas.has(clave)) {
          omitidas++;
          continue;
        }

        const nuevaRuta: Omit<RutaRow, 'id'> = {
          frecuenciaId: asignacion.frecuenciaId,
          fecha,
          busId: asignacion.busId,
          estado: 'programada',
          inicio: null,
          completada: false,
          precio: null,
          choferId: asignacion.choferId || null,
        };

        const resInsert = await this.insertRuta(nuevaRuta);
        if (resInsert.data) {
          creadas++;
        }
      }

      return { data: { creadas, omitidas }, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  /**
   * Valida si un bus específico está habilitado para circular en una fecha o si debe
   * permanecer en reposo por Día de Parada según la rotación obligatoria de la ANT.
   */
  async verificarDisponibilidadBusParaFecha(
    busId: string,
    cooperativaId: string,
    fecha: string
  ): Promise<Result<{ habilitado: boolean; motivo?: string; turnoEstimado?: string }>> {
    try {
      const hojaRes = await this.fetchHojaRutaDiaria(cooperativaId, fecha);
      if (hojaRes.error || !hojaRes.data) {
        return { data: null, error: hojaRes.error ?? 'No se pudo obtener la hoja de ruta' };
      }

      const estado = obtenerEstadoBusEnFecha(busId, hojaRes.data);
      if (estado.estado === 'en_parada') {
        return {
          data: {
            habilitado: false,
            motivo: estado.detalleParada?.observacion || 'Descanso preventivo obligatorio ANT',
            turnoEstimado: estado.detalleParada?.proximoTurnoEstimado,
          },
          error: null,
        };
      }

      return {
        data: {
          habilitado: true,
        },
        error: null,
      };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  // ==========================================
  // RUTAS ("Ruta") Y ASIENTOS OCUPADOS POR TRAMO
  // ==========================================
  async fetchRutas(filtros?: {
    fecha?: string;
    frecuenciaId?: string;
    frecuenciaIds?: string[];
    choferId?: string;
  }): Promise<Result<RutaRow[]>> {
    const supabase = createClient();
    try {
      if (filtros?.frecuenciaIds?.length === 0) return { data: [], error: null };
      let query = supabase.from('Ruta').select('*').order('fecha', { ascending: false });
      if (filtros?.fecha) query = query.eq('fecha', filtros.fecha);
      if (filtros?.frecuenciaId) query = query.eq('frecuenciaId', filtros.frecuenciaId);
      else if (filtros?.frecuenciaIds) query = query.in('frecuenciaId', filtros.frecuenciaIds);
      if (filtros?.choferId) query = query.eq('choferId', filtros.choferId);
      const { data, error } = await query;
      if (error) return { data: null, error: error.message };
      return { data: (data ?? []) as RutaRow[], error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async getRutas(filtros?: {
    fecha?: string;
    frecuenciaId?: string;
    frecuenciaIds?: string[];
    choferId?: string;
  }): Promise<RutaRow[]> {
    const res = await this.fetchRutas(filtros);
    if (res.data && res.data.length > 0) return res.data;
    let list = DEFAULT_RUTAS;
    if (filtros?.frecuenciaId) list = list.filter((r) => r.frecuenciaId === filtros.frecuenciaId);
    else if (filtros?.frecuenciaIds) list = list.filter((r) => filtros.frecuenciaIds!.includes(r.frecuenciaId));
    if (filtros?.fecha) list = list.filter((r) => r.fecha === filtros.fecha);
    if (filtros?.choferId) list = list.filter((r) => r.choferId === filtros.choferId);
    return list;
  },

  async insertRuta(ruta: Omit<RutaRow, 'id'>): Promise<Result<RutaRow>> {
    const supabase = createClient();
    const newRuta: RutaRow = {
      ...ruta,
      id: `ruta-${Date.now()}`,
    };
    try {
      const { data, error } = await supabase.from('Ruta').insert(newRuta).select().single();
      if (error) return { data: null, error: error.message };
      return { data: data as RutaRow, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async createRuta(ruta: Omit<RutaRow, 'id'>): Promise<RutaRow> {
    const res = await this.insertRuta(ruta);
    if (res.data) return res.data;
    throw new Error(res.error ?? 'No se pudo crear la ruta en Supabase');
  },

  async fetchAsientosOcupados(rutaId: string): Promise<Result<number[]>> {
    const supabase = createClient();
    try {
      const { data, error } = await supabase
        .rpc('consultar_ocupacion_ruta', { id_ruta: rutaId });

      if (error) return { data: null, error: error.message };
      const asientos = [...new Set((data ?? []).map(({ asiento }) => asiento))];
      return { data: asientos, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  /**
   * Consulta en Supabase qué asientos están ocupados en una ruta específicamente
   * durante el tramo [origen, destino], evitando bloqueos falsos en otros segmentos
   * de la misma frecuencia.
   */
  async fetchAsientosOcupadosEnTramo(
    rutaId: string,
    origenIdentificador?: string | null,
    destinoIdentificador?: string | null
  ): Promise<Result<number[]>> {
    const supabase = createClient();
    try {
      // Si no se especifican paradas intermedias, se asume la ruta completa
      if (!origenIdentificador || !destinoIdentificador) {
        return await this.fetchAsientosOcupados(rutaId);
      }

      // Obtener la ruta para conocer su frecuenciaId
      const { data: ruta, error: rutaError } = await supabase
        .from('Ruta')
        .select('*')
        .eq('id', rutaId)
        .single();

      if (rutaError || !ruta) {
        return { data: null, error: rutaError ? rutaError.message : 'Ruta no encontrada' };
      }

      const [ocupacionRes, paradasRes] = await Promise.all([
        supabase.rpc('consultar_ocupacion_ruta', { id_ruta: rutaId }),
        this.fetchParadasCompletas(ruta.frecuenciaId),
      ]);

      if (ocupacionRes.error) return { data: null, error: ocupacionRes.error.message };
      if (paradasRes.error || !paradasRes.data) {
        return { data: null, error: paradasRes.error ?? 'Error cargando paradas de la frecuencia' };
      }

      const secuencia = paradasRes.data;
      const validacion = validarOrdenParadas(
        origenIdentificador,
        destinoIdentificador,
        secuencia
      );

      if (!validacion.valido || validacion.ordenOrigen === undefined || validacion.ordenDestino === undefined) {
        return { data: null, error: validacion.mensaje };
      }

      const ocupados = filtrarAsientosOcupadosEnTramo(
        ocupacionRes.data ?? [],
        secuencia,
        validacion.ordenOrigen,
        validacion.ordenDestino
      );

      return { data: ocupados, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async getAsientosOcupadosEnTramo(
    rutaId: string,
    origenIdentificador?: string | null,
    destinoIdentificador?: string | null
  ): Promise<number[]> {
    const res = await this.fetchAsientosOcupadosEnTramo(
      rutaId,
      origenIdentificador,
      destinoIdentificador
    );
    return res.data ?? [];
  },

  /**
   * Consulta integral de disponibilidad de asientos para un tramo con respecto
   * a la capacidad física del bus asignado a la ruta.
   */
  async fetchDisponibilidadTramo(
    rutaId: string,
    origenIdentificador: string,
    destinoIdentificador: string
  ): Promise<Result<ConsultaDisponibilidadTramoResult>> {
    const supabase = createClient();
    try {
      const { data: ruta, error: rutaError } = await supabase
        .from('Ruta')
        .select('*')
        .eq('id', rutaId)
        .single();

      if (rutaError || !ruta) {
        return { data: null, error: rutaError ? rutaError.message : 'Ruta no encontrada' };
      }

      let capacidad = 40;
      if (ruta.busId) {
        const { data: bus } = await supabase
          .from('Bus')
          .select('capacidad')
          .eq('id', ruta.busId)
          .single();
        if (bus?.capacidad) capacidad = bus.capacidad;
      }

      const ocupadosRes = await this.fetchAsientosOcupadosEnTramo(
        rutaId,
        origenIdentificador,
        destinoIdentificador
      );

      if (ocupadosRes.error) return { data: null, error: ocupadosRes.error };

      const ocupados = ocupadosRes.data ?? [];
      const disponibles = Array.from({ length: capacidad }, (_, i) => i + 1).filter(
        (num) => !ocupados.includes(num)
      );

      return {
        data: {
          rutaId,
          frecuenciaId: ruta.frecuenciaId,
          origenParadaId: origenIdentificador,
          destinoParadaId: destinoIdentificador,
          asientosTotales: capacidad,
          asientosOcupados: ocupados,
          asientosDisponibles: disponibles,
        },
        error: null,
      };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  // ==========================================
  // BOLETOS ("Boleto")
  // ==========================================
  async fetchBoletos(filtros?: {
    pasajeroId?: string;
    rutaId?: string;
    rutaIds?: string[];
    estado?: string;
  }): Promise<Result<BoletoRow[]>> {
    const supabase = createClient();
    try {
      if (filtros?.rutaIds?.length === 0) return { data: [], error: null };
      let query = supabase.from('Boleto').select('*');
      if (filtros?.pasajeroId) query = query.eq('pasajeroId', filtros.pasajeroId);
      if (filtros?.rutaId) query = query.eq('rutaId', filtros.rutaId);
      else if (filtros?.rutaIds) query = query.in('rutaId', filtros.rutaIds);
      if (filtros?.estado) query = query.eq('estado', filtros.estado);

      const { data, error } = await query;
      if (error) return { data: null, error: error.message };
      return { data: (data ?? []) as unknown as BoletoRow[], error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async getBoletos(filtros?: {
    pasajeroId?: string;
    rutaId?: string;
    rutaIds?: string[];
    estado?: string;
  }): Promise<BoletoRow[]> {
    const res = await this.fetchBoletos(filtros);
    return res.data ?? [];
  },

  async insertBoleto(boletoData: Omit<BoletoRow, 'id' | 'codigoQr'>): Promise<Result<BoletoRow>> {
    const supabase = createClient();
    const id = `bol-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const codigoQr = puedeGenerarOMostrarQr(boletoData.estado)
      ? `ECU-${id.toUpperCase()}-S${boletoData.asiento}`
      : null;
    const newBoleto: BoletoRow = {
      ...boletoData,
      id,
      codigoQr,
    };

    try {
      const { data, error } = await supabase.from('Boleto').insert(newBoleto).select().single();
      if (error) return { data: null, error: error.message };
      return { data: data as BoletoRow, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async createBoleto(boletoData: Omit<BoletoRow, 'id' | 'codigoQr'>): Promise<BoletoRow> {
    const res = await this.insertBoleto(boletoData);
    if (res.data) return res.data;
    throw new Error(res.error ?? 'No se pudo emitir el boleto en Supabase');
  },

  /**
   * Libera automáticamente reservas temporales sin pago aprobado cuyo temporizador
   * ya expiró, cambiando su estado a EXPIRADO para desbloquear el asiento (RFC-009).
   */
  async liberarReservasExpiradas(
    rutaId?: string,
    duracionSegundos: number = TIEMPO_RESERVA_SEGUNDOS
  ): Promise<{ liberados: number; asientosLiberados: number[] }> {
    try {
      const supabase = createClient();
      let query = supabase
        .from('Boleto')
        .select('id, asiento, estado')
        .in('estado', ['RESERVADO', 'PENDIENTE_PAGO', 'PENDIENTE']);
      if (rutaId) {
        query = query.eq('rutaId', rutaId);
      }

      const { data, error } = await query;
      if (error || !data || data.length === 0) {
        return { liberados: 0, asientosLiberados: [] };
      }

      const ahoraMs = Date.now();
      const expirados = data.filter((b) => esBoletoReservaExpirada(b, ahoraMs, duracionSegundos));

      if (expirados.length === 0) {
        return { liberados: 0, asientosLiberados: [] };
      }

      const ids = expirados.map((b) => b.id);
      const { error: updateErr } = await supabase
        .from('Boleto')
        .update({ estado: 'EXPIRADO', codigoQr: null })
        .in('id', ids);

      if (updateErr) {
        return { liberados: 0, asientosLiberados: [] };
      }

      return {
        liberados: expirados.length,
        asientosLiberados: expirados.map((b) => b.asiento),
      };
    } catch {
      return { liberados: 0, asientosLiberados: [] };
    }
  },

  async createBoletos(boletoData: Array<Omit<BoletoRow, 'id' | 'codigoQr'>>): Promise<BoletoRow[]> {
    if (boletoData.length === 0) return [];
    const supabase = createClient();
    const boletos = boletoData.map((boleto) => {
      const id = `bol-${Date.now()}-${Math.floor(Math.random() * 1_000_000)}`;
      const codigoQr = puedeGenerarOMostrarQr(boleto.estado)
        ? `ECU-${id.toUpperCase()}-S${boleto.asiento}`
        : null;
      return { ...boleto, id, codigoQr };
    });
    const { data, error } = await supabase.from('Boleto').insert(boletos).select();
    if (error) throw new Error(error.message);
    return (data ?? []) as BoletoRow[];
  },

  async patchBoletoEstado(
    id: string,
    nuevoEstado: string,
    extra?: Partial<BoletoRow>
  ): Promise<Result<BoletoRow>> {
    const supabase = createClient();
    const updatePayload = { estado: nuevoEstado, ...extra };
    try {
      const { data, error } = await supabase
        .from('Boleto')
        .update(updatePayload)
        .eq('id', id)
        .select()
        .single();

      if (error) return { data: null, error: error.message };
      return { data: data as BoletoRow, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async updateBoletoEstado(
    id: string,
    nuevoEstado: string,
    extra?: Partial<BoletoRow>
  ): Promise<void> {
    await this.patchBoletoEstado(id, nuevoEstado, extra);
  },

  async validarBoletoQR(tokenQr: string): Promise<{
    exito: boolean;
    mensaje: string;
    statusType?: string;
    boleto?: BoletoRow;
  }> {
    const cleanToken = tokenQr.trim();
    if (!cleanToken) {
      return { exito: false, statusType: 'INVALIDO', mensaje: 'Token QR vacío o inválido.' };
    }

    try {
      const response = await fetch('/api/boletos/verificar-qr', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token: cleanToken }),
      });

      const data = await response.json();

      if (!response.ok || !data.success) {
        const boletoDevuelto = data.boleto
          ? ({
              id: data.boleto.id,
              rutaId: data.boleto.rutaId || '',
              pasajeroId: data.boleto.pasajeroId || '',
              asiento: Number(data.boleto.asiento) || 1,
              estado: data.boleto.estado || 'pendiente',
              abordadoAt: data.boleto.abordadoAt || null,
              pasajeroNombre: data.boleto.pasajeroNombre || 'Pasajero',
              pasajeroCedula: data.boleto.pasajeroCedula || 'N/A',
              codigoQr: data.boleto.codigoQr || cleanToken,
            } as unknown as BoletoRow)
          : undefined;
        return {
          exito: false,
          statusType: typeof data.statusType === 'string' ? data.statusType : undefined,
          mensaje: data.message || 'BOLETO INVÁLIDO',
          boleto: boletoDevuelto,
        };
      }

      // Construir el objeto adaptado a BoletoRow usando casteo seguro
      const boletoActualizado = {
        id: data.boleto.id,
        rutaId: data.boleto.rutaId || '',
        pasajeroId: data.boleto.pasajeroId || '',
        asiento: Number(data.boleto.asiento) || 1,
        estado: 'EMBARCADO',
        abordadoAt: data.boleto.abordadoAt || new Date().toISOString(),
        pasajeroNombre: data.boleto.pasajeroNombre || 'Pasajero',
        pasajeroCedula: data.boleto.pasajeroCedula || 'N/A',
        codigoQr: data.boleto.codigoQr || cleanToken,
      } as unknown as BoletoRow;

      return {
        exito: true,
        statusType: 'ACCESO_PERMITIDO',
        mensaje: data.message || 'ACCESO PERMITIDO – EMBARCADO',
        boleto: boletoActualizado,
      };
    } catch (err: unknown) {
      return {
        exito: false,
        statusType: 'INVALIDO',
        mensaje: `Error de conexión en la validación: ${formatError(err)}`,
      };
    }
  },

  // ==========================================
  // CONTROL DE VIAJE Y BITÁCORA DEL CHOFER (RFC-006)
  // ==========================================

  /**
   * Registra un evento en la tabla BitacoraViaje de Supabase,
   * con almacenamiento local de respaldo para soporte offline o contingencia.
   */
  async registrarEventoBitacora(
    eventoData: Omit<BitacoraViajeInsert, 'id' | 'createdAt'>
  ): Promise<Result<BitacoraViajeRow>> {
    const id = `bit-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
    const fechaHora = eventoData.fechaHora || new Date().toISOString();
    const nuevoEvento: BitacoraViajeRow = {
      id,
      rutaId: eventoData.rutaId,
      choferId: eventoData.choferId ?? null,
      tipoEvento: eventoData.tipoEvento,
      descripcion: eventoData.descripcion ?? null,
      paradaId: eventoData.paradaId ?? null,
      boletoId: eventoData.boletoId ?? null,
      fechaHora,
      latitud: eventoData.latitud ?? null,
      longitud: eventoData.longitud ?? null,
      metadata: (eventoData.metadata as unknown as Database['public']['Tables']['BitacoraViaje']['Row']['metadata']) ?? null,
      createdAt: new Date().toISOString(),
    };

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('BitacoraViaje')
        .insert(nuevoEvento as Database['public']['Tables']['BitacoraViaje']['Insert'])
        .select()
        .single();

      if (!error && data) {
        return { data: data as unknown as BitacoraViajeRow, error: null };
      }
    } catch (dbErr) {
      console.warn('BitacoraViaje: Fallback a almacenamiento local por:', dbErr);
    }

    // Respaldo en localStorage en navegador
    if (typeof window !== 'undefined') {
      try {
        const key = `ecurutas_bitacora_${eventoData.rutaId}`;
        const prev = JSON.parse(window.localStorage.getItem(key) || '[]') as BitacoraViajeRow[];
        prev.push(nuevoEvento);
        window.localStorage.setItem(key, JSON.stringify(prev));
      } catch (storageErr) {
        console.warn('No se pudo guardar evento en localStorage:', storageErr);
      }
    }

    return { data: nuevoEvento, error: null };
  },

  /**
   * Obtiene todos los eventos de la bitácora asociados a una ruta específica.
   */
  async getBitacoraViaje(rutaId: string): Promise<BitacoraViajeRow[]> {
    const supabase = createClient();
    try {
      const { data, error } = await supabase
        .from('BitacoraViaje')
        .select('*')
        .eq('rutaId', rutaId)
        .order('fechaHora', { ascending: true });

      if (!error && data && data.length > 0) {
        return data as unknown as BitacoraViajeRow[];
      }
    } catch (err) {
      console.warn('Error al consultar BitacoraViaje en Supabase:', err);
    }

    if (typeof window !== 'undefined') {
      try {
        const key = `ecurutas_bitacora_${rutaId}`;
        return JSON.parse(window.localStorage.getItem(key) || '[]') as BitacoraViajeRow[];
      } catch {
        return [];
      }
    }

    return [];
  },

  /**
   * Inicia el viaje para la ruta indicada:
   * 1. Actualiza el estado de la ruta a 'en_curso' y setea `inicio`.
   * 2. Registra el evento 'INICIO_VIAJE' en BitacoraViaje.
   */
  async iniciarViaje(
    rutaId: string,
    choferId?: string,
    observaciones?: string
  ): Promise<Result<RutaRow>> {
    const supabase = createClient();
    const timestampInicio = new Date().toISOString();

    try {
      const { data, error } = await supabase
        .from('Ruta')
        .update({
          estado: 'en_curso',
          inicio: timestampInicio,
          ...(choferId ? { choferId } : {}),
        } as Database['public']['Tables']['Ruta']['Update'])
        .eq('id', rutaId)
        .select()
        .single();

      if (error) {
        return { data: null, error: `Error al iniciar viaje: ${error.message}` };
      }

      // Registrar evento en bitácora
      await this.registrarEventoBitacora({
        rutaId,
        choferId: choferId || null,
        tipoEvento: 'INICIO_VIAJE',
        descripcion: observaciones || 'Inicio de viaje registrado por el chofer',
        fechaHora: timestampInicio,
      });

      return { data: data as RutaRow, error: null };
    } catch (err) {
      return { data: null, error: formatError(err) };
    }
  },

  /**
   * Finaliza el viaje para la ruta indicada:
   * 1. Actualiza el estado de la ruta a 'completada', completada = true, y setea `fin`.
   * 2. Registra el evento 'FIN_VIAJE' en BitacoraViaje.
   */
  async finalizarViaje(
    rutaId: string,
    choferId?: string,
    observaciones?: string
  ): Promise<Result<RutaRow>> {
    const supabase = createClient();
    const timestampFin = new Date().toISOString();

    try {
      const { data, error } = await supabase
        .from('Ruta')
        .update({
          estado: 'completada',
          completada: true,
          fin: timestampFin,
          ...(choferId ? { choferId } : {}),
        } as Database['public']['Tables']['Ruta']['Update'])
        .eq('id', rutaId)
        .select()
        .single();

      if (error) {
        return { data: null, error: `Error al finalizar viaje: ${error.message}` };
      }

      // Registrar evento en bitácora
      await this.registrarEventoBitacora({
        rutaId,
        choferId: choferId || null,
        tipoEvento: 'FIN_VIAJE',
        descripcion: observaciones || 'Fin de viaje registrado por el chofer',
        fechaHora: timestampFin,
      });

      return { data: data as RutaRow, error: null };
    } catch (err) {
      return { data: null, error: formatError(err) };
    }
  },

  /**
   * Emite un boleto en modalidad "Venta a Bordo":
   * 1. Verifica disponibilidad del asiento en la ruta.
   * 2. Inserta el boleto con `vendidoPor: 'a_bordo'`, `vendidoPorChoferId: choferId`,
   *    `estado: 'EMBARCADO'` y `abordadoAt: timestamp`.
   * 3. Registra el evento 'VENTA_A_BORDO' en la BitacoraViaje.
   */
  async venderBoletoABordo(params: {
    rutaId: string;
    asiento: number;
    pasajeroNombre: string;
    pasajeroCedula: string;
    precio: number;
    tipoPasajero?: string;
    choferId?: string;
    paradaOrigenId?: string;
    paradaDestinoId?: string;
  }): Promise<Result<BoletoRow>> {
    const supabase = createClient();

    // 1. Verificar si el asiento ya se encuentra ocupado
    try {
      const asientosOcupadosRes = await this.fetchAsientosOcupados(params.rutaId);
      const asientosOcupados = asientosOcupadosRes.data || [];
      if (asientosOcupados.includes(params.asiento)) {
        return {
          data: null,
          error: `El asiento ${params.asiento} ya se encuentra ocupado en este viaje.`,
        };
      }
    } catch (checkErr) {
      console.warn('Verificación preventiva de asiento en venta a bordo:', checkErr);
    }

    const timestampVenta = new Date().toISOString();
    const idBoleto = `bol-abordo-${Date.now()}-${params.asiento}`;
    const codigoQr = `ECU-ABORDO-${params.rutaId.slice(-4)}-S${params.asiento}-${Date.now().toString(36).toUpperCase()}`;

    const nuevoBoleto: BoletoRow = {
      id: idBoleto,
      rutaId: params.rutaId,
      pasajeroId: null,
      asiento: params.asiento,
      precio: params.precio,
      descuento: null,
      tipoPasajero: params.tipoPasajero || 'general',
      metodoPago: 'efectivo',
      comprobanteUrl: null,
      estado: 'EMBARCADO',
      vendidoPor: 'a_bordo',
      vendidoPorChoferId: params.choferId || null,
      paradaOrigenId: params.paradaOrigenId || null,
      paradaDestinoId: params.paradaDestinoId || null,
      pasajeroNombre: params.pasajeroNombre.trim(),
      pasajeroCedula: params.pasajeroCedula.trim(),
      codigoQr,
      abordadoAt: timestampVenta,
    };

    try {
      const { data, error } = await supabase
        .from('Boleto')
        .insert(nuevoBoleto as Database['public']['Tables']['Boleto']['Insert'])
        .select()
        .single();

      if (error) {
        return { data: null, error: `Error al emitir boleto a bordo: ${error.message}` };
      }

      // Registrar en Bitácora de Viaje
      await this.registrarEventoBitacora({
        rutaId: params.rutaId,
        choferId: params.choferId || null,
        tipoEvento: 'VENTA_A_BORDO',
        descripcion: `Venta a bordo: Asiento ${params.asiento} para ${params.pasajeroNombre} (${params.pasajeroCedula}) - $${params.precio.toFixed(2)}`,
        boletoId: idBoleto,
        fechaHora: timestampVenta,
        metadata: {
          asiento: params.asiento,
          pasajeroNombre: params.pasajeroNombre,
          pasajeroCedula: params.pasajeroCedula,
          precio: params.precio,
        },
      });

      return { data: (data as BoletoRow) || nuevoBoleto, error: null };
    } catch (err) {
      return { data: null, error: formatError(err) };
    }
  },

  // ==========================================
  // USUARIOS ("Usuario")
  // ==========================================
  async fetchUsuarios(cooperativaId?: string): Promise<Result<UsuarioRow[]>> {
    const supabase = createClient();
    try {
      let query = supabase.from('Usuario').select('*').order('nombre', { ascending: true });
      if (cooperativaId) query = query.eq('cooperativaId', cooperativaId);
      const { data, error } = await query;

      if (error) return { data: null, error: error.message };
      return { data: (data ?? []) as UsuarioRow[], error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async getUsuarios(cooperativaId?: string): Promise<UsuarioRow[]> {
    const res = await this.fetchUsuarios(cooperativaId);
    const usuarios = res.data ?? [];
    return cooperativaId ? usuarios.filter((usuario) => usuario.cooperativaId === cooperativaId) : usuarios;
  },

  async insertUsuario(usuario: Partial<UsuarioRow> & { id: string; email: string; nombre: string }): Promise<Result<UsuarioRow>> {
    const supabase = createClient();
    const row: UsuarioRow = {
      id: usuario.id,
      email: usuario.email,
      nombre: usuario.nombre,
      cedula: usuario.cedula ?? null,
      rol: usuario.rol ?? 'usuario',
      cooperativaId: usuario.cooperativaId ?? null,
      activo: usuario.activo ?? true,
    };
    try {
      const { data, error } = await supabase
        .from('Usuario')
        .upsert(row)
        .select()
        .single();

      if (error) return { data: null, error: error.message };
      return { data: data as UsuarioRow, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async createUsuario(usuario: Partial<UsuarioRow> & { id: string; email: string; nombre: string }): Promise<UsuarioRow> {
    const res = await this.insertUsuario(usuario);
    if (res.data) return res.data;
    throw new Error(res.error ?? 'No se pudo registrar el usuario en Supabase');
  },

  async patchUsuario(id: string, changes: Partial<UsuarioRow>): Promise<Result<UsuarioRow>> {
    const supabase = createClient();
    try {
      const { data, error } = await supabase
        .from('Usuario')
        .update(changes)
        .eq('id', id)
        .select()
        .single();

      if (error) return { data: null, error: error.message };
      return { data: data as UsuarioRow, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async updateUsuario(id: string, changes: Partial<UsuarioRow>): Promise<void> {
    await this.patchUsuario(id, changes);
  },

  // ==========================================
  // ECU-1: GRUPOS DE BUSES Y APROBACIÓN DE HOJAS DE RUTA
  // ==========================================
  async getGruposBus(): Promise<GrupoBusRow[]> {
    const supabase = createClient();
    try {
      const { data, error } = await supabase
        .from('GrupoBus')
        .select('*')
        .order('nombre', { ascending: true });
      if (error || !data) return [];
      return data as GrupoBusRow[];
    } catch {
      return [];
    }
  },

  async createGrupoBus(input: {
    nombre: string;
    descripcion?: string | null;
  }): Promise<Result<GrupoBusRow>> {
    const supabase = createClient();
    const nombreLimpio = input.nombre.trim();
    if (!nombreLimpio) {
      return { data: null, error: 'El nombre del grupo es obligatorio.' };
    }

    const nuevoGrupo: GrupoBusRow = {
      id: `grp-${Date.now()}`,
      nombre: nombreLimpio,
      descripcion: input.descripcion?.trim() || null,
    };

    try {
      const { data, error } = await supabase
        .from('GrupoBus')
        .insert(nuevoGrupo)
        .select()
        .single();
      if (error) return { data: null, error: formatError(error) };

      // Espejar en GrupoFrecuencia con el mismo ID para mantener integridad referencial en Frecuencia.grupoFrecuenciaId
      await supabase.from('GrupoFrecuencia').upsert(nuevoGrupo);
      return { data: data as GrupoBusRow, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async updateGrupoBus(
    id: string,
    changes: { nombre?: string; descripcion?: string | null }
  ): Promise<Result<GrupoBusRow>> {
    const supabase = createClient();
    try {
      const payload: { nombre?: string; descripcion?: string | null } = {};
      if (changes.nombre !== undefined) {
        const nombreLimpio = changes.nombre.trim();
        if (!nombreLimpio) {
          return { data: null, error: 'El nombre del grupo no puede estar vacío.' };
        }
        payload.nombre = nombreLimpio;
      }
      if (changes.descripcion !== undefined) {
        payload.descripcion = changes.descripcion?.trim() || null;
      }

      const { data, error } = await supabase
        .from('GrupoBus')
        .update(payload)
        .eq('id', id)
        .select()
        .single();
      if (error) return { data: null, error: formatError(error) };

      await supabase.from('GrupoFrecuencia').update(payload).eq('id', id);
      return { data: data as GrupoBusRow, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async deleteGrupoBus(id: string): Promise<Result<null>> {
    const supabase = createClient();
    try {
      await supabase.from('Bus').update({ grupoBusId: null }).eq('grupoBusId', id);
      await supabase.from('Frecuencia').update({ grupoFrecuenciaId: null }).eq('grupoFrecuenciaId', id);
      const { error } = await supabase.from('GrupoBus').delete().eq('id', id);
      if (error) return { data: null, error: formatError(error) };
      await supabase.from('GrupoFrecuencia').delete().eq('id', id);
      return { data: null, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  /**
   * Garantiza que un ID de GrupoBus exista también en GrupoFrecuencia para
   * satisfacer la clave foránea Frecuencia.grupoFrecuenciaId -> GrupoFrecuencia.id.
   */
  async asegurarGrupoFrecuenciaEspejo(grupoId: string): Promise<Result<null>> {
    const supabase = createClient();
    try {
      const { data: existente } = await supabase
        .from('GrupoFrecuencia')
        .select('id')
        .eq('id', grupoId)
        .maybeSingle();

      if (existente?.id) {
        return { data: null, error: null };
      }

      const { data: grupoBus, error: errBus } = await supabase
        .from('GrupoBus')
        .select('id, nombre, descripcion')
        .eq('id', grupoId)
        .maybeSingle();

      if (errBus || !grupoBus) {
        return {
          data: null,
          error:
            errBus?.message ||
            'El grupo seleccionado no existe en GrupoBus para sincronizar con GrupoFrecuencia.',
        };
      }

      const { error: errUpsert } = await supabase
        .from('GrupoFrecuencia')
        .upsert(
          {
            id: grupoBus.id,
            nombre: grupoBus.nombre,
            descripcion: grupoBus.descripcion,
          },
          { onConflict: 'id' }
        );

      if (errUpsert) {
        return {
          data: null,
          error: `No se pudo sincronizar el grupo en GrupoFrecuencia: ${formatError(errUpsert)}`,
        };
      }

      return { data: null, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async asignarBusAGrupo(busId: string, grupoId: string | null): Promise<Result<BusRow>> {
    return this.patchBus(busId, { grupoBusId: grupoId });
  },

  async asignarFrecuenciaAGrupo(
    frecuenciaId: string,
    grupoId: string | null
  ): Promise<Result<FrecuenciaRow>> {
    const supabase = createClient();
    try {
      if (grupoId) {
        const espejo = await this.asegurarGrupoFrecuenciaEspejo(grupoId);
        if (espejo.error) {
          return { data: null, error: espejo.error };
        }
      }

      const { data, error } = await supabase
        .from('Frecuencia')
        .update({ grupoFrecuenciaId: grupoId })
        .eq('id', frecuenciaId)
        .select()
        .single();
      if (error) return { data: null, error: formatError(error) };
      return { data: data as FrecuenciaRow, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  /**
   * Aprueba una Hoja de Ruta por Grupo (BORRADOR -> APROBADA) y publica
   * sus rutas diarias en la tabla `Ruta` para habilitarlas a la venta.
   * Garantiza como máximo una frecuencia por día por ruta.
   */
  async aprobarHojaRutaGrupo(
    hoja: HojaRutaGrupo
  ): Promise<Result<{ hojaAprobada: HojaRutaGrupo; rutasPublicadas: number; rutasOmitidas: number }>> {
    if (hoja.estado === 'APROBADA') {
      return {
        data: { hojaAprobada: hoja, rutasPublicadas: 0, rutasOmitidas: 0 },
        error: null,
      };
    }

    const supabase = createClient();
    try {
      const fechas = Array.from(
        new Set(
          hoja.dias.flatMap((d) => [
            d.fecha,
            ...d.asignaciones.map((a) => a.fecha || d.fecha),
          ])
        )
      );
      const { data: existentes, error: errorConsulta } = await supabase
        .from('Ruta')
        .select('id, frecuenciaId, fecha')
        .in('fecha', fechas);

      if (errorConsulta) {
        return { data: null, error: formatError(errorConsulta) };
      }

      const clavesExistentes = new Set(
        (existentes ?? []).map((r) => `${r.frecuenciaId}_${r.fecha}`)
      );

      let rutasPublicadas = 0;
      let rutasOmitidas = 0;

      for (const dia of hoja.dias) {
        for (const asig of dia.asignaciones) {
          const fechaFinal = asig.fecha || dia.fecha;
          const clave = `${asig.frecuenciaId}_${fechaFinal}`;
          if (clavesExistentes.has(clave)) {
            rutasOmitidas++;
            continue;
          }

          const resInsert = await this.insertRuta({
            frecuenciaId: asig.frecuenciaId,
            fecha: fechaFinal,
            busId: asig.busId,
            estado: 'programada',
            inicio: null,
            completada: false,
            precio: asig.precio ?? null,
            choferId: asig.choferId ?? null,
          });

          if (resInsert.data) {
            clavesExistentes.add(clave);
            rutasPublicadas++;
          } else {
            rutasOmitidas++;
          }
        }
      }

      const hojaAprobada: HojaRutaGrupo = {
        ...hoja,
        estado: 'APROBADA',
        aprobadoAt: new Date().toISOString(),
      };

      // Persistir también el estado APROBADA en public."HojaRuta"
      await this.guardarHojaRuta(hojaAprobada);

      return {
        data: { hojaAprobada, rutasPublicadas, rutasOmitidas },
        error: null,
      };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  // ==========================================
  // PERSISTENCIA DE HOJAS DE RUTA (public."HojaRuta")
  // ==========================================
  async guardarHojaRuta(hoja: HojaRutaGrupo): Promise<Result<HojaRutaGrupo>> {
    const supabase = createClient();
    const ahora = new Date().toISOString();
    const registro = {
      id: hoja.id,
      cooperativaId: hoja.cooperativaId,
      grupoBusId: hoja.grupoId,
      grupoNombre: hoja.grupoNombre,
      fechaInicio: hoja.fechaInicio,
      diasProgramados: hoja.diasGenerados,
      estado: hoja.estado,
      programacionJson: hoja as unknown as Database['public']['Tables']['HojaRuta']['Insert']['programacionJson'],
      updatedAt: ahora,
    };

    // Respaldo local inmediato para resiliencia ante recargas
    if (typeof window !== 'undefined') {
      try {
        const key = `ecurutas_hojas_ruta_${hoja.cooperativaId}`;
        const prevRaw = window.localStorage.getItem(key);
        const prev: HojaRutaGrupo[] = prevRaw ? (JSON.parse(prevRaw) as HojaRutaGrupo[]) : [];
        const filtradas = prev.filter((item) => item.id !== hoja.id);
        window.localStorage.setItem(key, JSON.stringify([hoja, ...filtradas].slice(0, 20)));
      } catch {
        // Ignorar errores de cuota de almacenamiento local
      }
    }

    try {
      const { error } = await supabase
        .from('HojaRuta')
        .upsert(registro, { onConflict: 'id' });

      if (error) {
        return { data: null, error: formatError(error) };
      }

      return { data: hoja, error: null };
    } catch (err: unknown) {
      return { data: null, error: formatError(err) };
    }
  },

  async getHojasRutaByCooperativa(cooperativaId: string): Promise<Result<HojaRutaGrupo[]>> {
    const supabase = createClient();

    const leerLocal = (): HojaRutaGrupo[] => {
      if (typeof window === 'undefined') return [];
      try {
        const raw = window.localStorage.getItem(`ecurutas_hojas_ruta_${cooperativaId}`);
        return raw ? (JSON.parse(raw) as HojaRutaGrupo[]) : [];
      } catch {
        return [];
      }
    };

    try {
      const { data, error } = await supabase
        .from('HojaRuta')
        .select('*')
        .eq('cooperativaId', cooperativaId)
        .order('updatedAt', { ascending: false })
        .limit(20);

      if (error) {
        const locales = leerLocal();
        if (locales.length > 0) {
          return { data: locales, error: null };
        }
        return { data: null, error: formatError(error) };
      }

      const hojas = (data ?? [])
        .map((row) => row.programacionJson as unknown as HojaRutaGrupo)
        .filter((h): h is HojaRutaGrupo => Boolean(h && h.id && Array.isArray(h.dias)));

      if (typeof window !== 'undefined' && hojas.length > 0) {
        try {
          window.localStorage.setItem(
            `ecurutas_hojas_ruta_${cooperativaId}`,
            JSON.stringify(hojas)
          );
        } catch {
          // Ignorar errores de localStorage
        }
      }

      return { data: hojas.length > 0 ? hojas : leerLocal(), error: null };
    } catch (err: unknown) {
      const locales = leerLocal();
      if (locales.length > 0) {
        return { data: locales, error: null };
      }
      return { data: null, error: formatError(err) };
    }
  },

  async getHojaRutaActiva(
    cooperativaId: string,
    grupoBusId?: string
  ): Promise<Result<HojaRutaGrupo | null>> {
    const res = await this.getHojasRutaByCooperativa(cooperativaId);
    if (res.error) {
      return { data: null, error: res.error };
    }
    const lista = res.data ?? [];
    if (lista.length === 0) {
      return { data: null, error: null };
    }
    const coincidente = grupoBusId
      ? lista.find((h) => h.grupoId === grupoBusId) ?? lista[0]
      : lista[0];
    return { data: coincidente, error: null };
  },

  async guardarEdicionHojaRuta(hoja: HojaRutaGrupo): Promise<Result<HojaRutaGrupo>> {
    const resGuardado = await this.guardarHojaRuta(hoja);

    // Si la hoja ya está APROBADA, sincronizar también los cambios de bus en la tabla Ruta
    if (hoja.estado === 'APROBADA') {
      const supabase = createClient();
      try {
        for (const dia of hoja.dias) {
          for (const asig of dia.asignaciones) {
            const fechaFinal = asig.fecha || dia.fecha;
            await supabase
              .from('Ruta')
              .update({ busId: asig.busId })
              .eq('frecuenciaId', asig.frecuenciaId)
              .eq('fecha', fechaFinal);
          }
        }
      } catch {
        // Mantener guardado principal de HojaRuta sin bloquear
      }
    }

    return resGuardado;
  },

  // ==========================================
  // VERIFICACIÓN DE CONEXIÓN SUPABASE
  // ==========================================
  async seedSupabase(): Promise<{ exito: boolean; detalle: string }> {
    const supabase = createClient();
    try {
      const { count, error } = await supabase
        .from('Cooperativa')
        .select('*', { count: 'exact', head: true });

      if (error) {
        return { exito: false, detalle: `Error de conexión con Supabase: ${error.message}` };
      }

      await supabase.from('ConfiguracionApp').upsert(DEFAULT_CONFIG_APP);
      return {
        exito: true,
        detalle: `Conectado a Supabase correctamente (${count ?? 0} cooperativas activas en base de datos).`,
      };
    } catch (err: unknown) {
      return { exito: false, detalle: `Error al sincronizar con Supabase: ${formatError(err)}` };
    }
  },

  // ============================================================================
  // PLANES DE MEMBRESÍA Y RUTAS DESTACADAS (RFC-005 / ECU-7)
  // ============================================================================

  async getPlanesMembresia(): Promise<PlanMembresiaRow[]> {
    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('PlanMembresia')
        .select('*')
        .eq('activo', true)
        .order('cupoRutasDestacadas', { ascending: true });

      if (error || !data || data.length === 0) {
        return DEFAULT_PLANES_MEMBRESIA;
      }
      return data as PlanMembresiaRow[];
    } catch {
      return DEFAULT_PLANES_MEMBRESIA;
    }
  },

  async getSuscripcionesCooperativas(): Promise<SuscripcionCooperativaRow[]> {
    const hoy = obtenerFechaHoyISO();
    const leerLocal = (): SuscripcionCooperativaRow[] => {
      if (typeof window === 'undefined') return [];
      try {
        const raw = window.localStorage.getItem('ecurutas_suscripciones_v1');
        return raw ? (JSON.parse(raw) as SuscripcionCooperativaRow[]) : [];
      } catch {
        return [];
      }
    };

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('SuscripcionCooperativa')
        .select('*')
        .order('createdAt', { ascending: false });

      if (error) {
        return leerLocal().map((s) => ({
          ...s,
          estado: resolverEstadoSuscripcion(s, hoy),
        }));
      }

      const rows = (data || []) as SuscripcionCooperativaRow[];
      const expiradasIds = rows
        .filter((s) => s.estado === 'ACTIVA' && resolverEstadoSuscripcion(s, hoy) === 'VENCIDA')
        .map((s) => s.id);

      if (expiradasIds.length > 0) {
        await supabase
          .from('SuscripcionCooperativa')
          .update({ estado: 'VENCIDA', updatedAt: new Date().toISOString() })
          .in('id', expiradasIds);
      }

      return rows.map((s) => ({
        ...s,
        estado: resolverEstadoSuscripcion(s, hoy),
      }));
    } catch {
      return leerLocal().map((s) => ({
        ...s,
        estado: resolverEstadoSuscripcion(s, hoy),
      }));
    }
  },

  async getRutasDestacadas(cooperativaId?: string): Promise<RutaDestacadaRow[]> {
    const leerLocal = (): RutaDestacadaRow[] => {
      if (typeof window === 'undefined') return [];
      try {
        const raw = window.localStorage.getItem('ecurutas_rutas_destacadas_v1');
        const parsed = raw ? (JSON.parse(raw) as RutaDestacadaRow[]) : [];
        return cooperativaId ? parsed.filter((r) => r.cooperativaId === cooperativaId) : parsed;
      } catch {
        return [];
      }
    };

    try {
      const supabase = createClient();
      let query = supabase.from('RutaDestacada').select('*');
      if (cooperativaId) {
        query = query.eq('cooperativaId', cooperativaId);
      }
      const { data, error } = await query;
      if (error) {
        return leerLocal();
      }
      return (data || []) as RutaDestacadaRow[];
    } catch {
      return leerLocal();
    }
  },

  async getResumenSuscripcionCooperativa(
    cooperativaId: string
  ): Promise<ResumenSuscripcionCoop> {
    const [planes, suscripciones, rutasDest] = await Promise.all([
      this.getPlanesMembresia(),
      this.getSuscripcionesCooperativas(),
      this.getRutasDestacadas(cooperativaId),
    ]);

    const suscripcionesCoop = suscripciones.filter((s) => s.cooperativaId === cooperativaId);
    const suscripcionActiva =
      suscripcionesCoop.find((s) => resolverEstadoSuscripcion(s) === 'ACTIVA') ||
      suscripcionesCoop[0] ||
      null;

    const plan = suscripcionActiva
      ? planes.find((p) => p.id === suscripcionActiva.planId) ||
        DEFAULT_PLANES_MEMBRESIA.find((p) => p.id === suscripcionActiva.planId) ||
        null
      : null;

    return construirResumenSuscripcion(suscripcionActiva, plan, rutasDest);
  },

  async getFrecuenciaIdsDestacadasVigentes(): Promise<string[]> {
    const [suscripciones, rutasDest] = await Promise.all([
      this.getSuscripcionesCooperativas(),
      this.getRutasDestacadas(),
    ]);

    const hoy = obtenerFechaHoyISO();
    const coopsVigentes = new Set(
      suscripciones
        .filter((s) => resolverEstadoSuscripcion(s, hoy) === 'ACTIVA')
        .map((s) => s.cooperativaId)
    );

    return rutasDest
      .filter((r) => r.activa && coopsVigentes.has(r.cooperativaId))
      .map((r) => r.frecuenciaId);
  },

  async activarPlanCooperativa(input: {
    rolEjecutor: RolUsuario | string;
    cooperativaId: string;
    planId: string;
    activadoPor: string;
    fechaInicio?: string;
    observacionPagoExterno?: string;
  }): Promise<Result<SuscripcionCooperativaRow>> {
    const perm = validarActivacionPlanPorSuperAdmin(input.rolEjecutor);
    if (!perm.permitido) {
      return { data: null, error: perm.motivo || 'No autorizado.' };
    }

    const planes = await this.getPlanesMembresia();
    const plan = planes.find((p) => p.id === input.planId);
    if (!plan) {
      return { data: null, error: 'El plan de membresía seleccionado no existe.' };
    }

    const fechaInicio = input.fechaInicio || obtenerFechaHoyISO();
    const fechaVencimiento = calcularFechaVencimiento(fechaInicio, plan.duracionDias);
    const nuevaSuscripcion: SuscripcionCooperativaRow = {
      id: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      cooperativaId: input.cooperativaId,
      planId: plan.id,
      fechaInicio,
      fechaVencimiento,
      estado: 'ACTIVA',
      activadoPor: input.activadoPor || 'SuperAdmin',
      observacionPagoExterno: input.observacionPagoExterno?.trim() || 'Pago verificado externamente',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    try {
      const supabase = createClient();
      await supabase
        .from('SuscripcionCooperativa')
        .update({ estado: 'VENCIDA', updatedAt: new Date().toISOString() })
        .eq('cooperativaId', input.cooperativaId)
        .eq('estado', 'ACTIVA');

      const { data, error } = await supabase
        .from('SuscripcionCooperativa')
        .insert(nuevaSuscripcion)
        .select()
        .single();

      if (error) {
        if (typeof window !== 'undefined') {
          const prev = JSON.parse(
            window.localStorage.getItem('ecurutas_suscripciones_v1') || '[]'
          ) as SuscripcionCooperativaRow[];
          const actualizadas = prev.map((s) =>
            s.cooperativaId === input.cooperativaId && s.estado === 'ACTIVA'
              ? { ...s, estado: 'VENCIDA' }
              : s
          );
          window.localStorage.setItem(
            'ecurutas_suscripciones_v1',
            JSON.stringify([nuevaSuscripcion, ...actualizadas])
          );
          return { data: nuevaSuscripcion, error: null };
        }
        return { data: null, error: formatError(error) };
      }

      return { data: data as SuscripcionCooperativaRow, error: null };
    } catch {
      if (typeof window !== 'undefined') {
        const prev = JSON.parse(
          window.localStorage.getItem('ecurutas_suscripciones_v1') || '[]'
        ) as SuscripcionCooperativaRow[];
        window.localStorage.setItem(
          'ecurutas_suscripciones_v1',
          JSON.stringify([nuevaSuscripcion, ...prev])
        );
        return { data: nuevaSuscripcion, error: null };
      }
      return { data: null, error: 'No se pudo activar el plan de membresía.' };
    }
  },

  async suspenderPlanCooperativa(input: {
    rolEjecutor: RolUsuario | string;
    suscripcionId: string;
  }): Promise<Result<SuscripcionCooperativaRow>> {
    const perm = validarActivacionPlanPorSuperAdmin(input.rolEjecutor);
    if (!perm.permitido) {
      return { data: null, error: perm.motivo || 'No autorizado.' };
    }

    try {
      const supabase = createClient();
      const { data, error } = await supabase
        .from('SuscripcionCooperativa')
        .update({ estado: 'SUSPENDIDA', updatedAt: new Date().toISOString() })
        .eq('id', input.suscripcionId)
        .select()
        .single();

      if (error) {
        if (typeof window !== 'undefined') {
          const prev = JSON.parse(
            window.localStorage.getItem('ecurutas_suscripciones_v1') || '[]'
          ) as SuscripcionCooperativaRow[];
          let updated: SuscripcionCooperativaRow | null = null;
          const next = prev.map((s) => {
            if (s.id === input.suscripcionId) {
              updated = { ...s, estado: 'SUSPENDIDA', updatedAt: new Date().toISOString() };
              return updated;
            }
            return s;
          });
          window.localStorage.setItem('ecurutas_suscripciones_v1', JSON.stringify(next));
          if (updated) return { data: updated, error: null };
        }
        return { data: null, error: formatError(error) };
      }

      return { data: data as SuscripcionCooperativaRow, error: null };
    } catch {
      return { data: null, error: 'No se pudo suspender la suscripción.' };
    }
  },

  async toggleRutaDestacada(input: {
    rolEjecutor: RolUsuario | string;
    cooperativaUsuarioId?: string | null;
    cooperativaId: string;
    frecuenciaId: string;
  }): Promise<Result<{ destacada: boolean; mensaje: string }>> {
    const [resumen, rutasCoop] = await Promise.all([
      this.getResumenSuscripcionCooperativa(input.cooperativaId),
      this.getRutasDestacadas(input.cooperativaId),
    ]);

    const evaluacion = puedeDestacarRuta({
      rolEjecutor: input.rolEjecutor,
      cooperativaUsuarioId: input.cooperativaUsuarioId,
      cooperativaRutaId: input.cooperativaId,
      frecuenciaId: input.frecuenciaId,
      suscripcion: resumen.suscripcion,
      plan: resumen.plan,
      rutasDestacadasActivasCoop: rutasCoop,
    });

    if (!evaluacion.permitido) {
      return { data: null, error: evaluacion.motivo || 'Operación no permitida.' };
    }

    const activar = evaluacion.accion === 'activar';
    const existente = rutasCoop.find((r) => r.frecuenciaId === input.frecuenciaId);

    try {
      const supabase = createClient();
      if (existente) {
        const { error } = await supabase
          .from('RutaDestacada')
          .update({ activa: activar })
          .eq('id', existente.id);
        if (error) throw error;
      } else {
        const nueva: RutaDestacadaRow = {
          id: `dest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          cooperativaId: input.cooperativaId,
          frecuenciaId: input.frecuenciaId,
          activa: true,
          createdAt: new Date().toISOString(),
        };
        const { error } = await supabase.from('RutaDestacada').insert(nueva);
        if (error) throw error;
      }

      return {
        data: {
          destacada: activar,
          mensaje: activar
            ? 'Ruta marcada como destacada prioritaria en búsquedas.'
            : 'Ruta removida de destacadas.',
        },
        error: null,
      };
    } catch {
      if (typeof window !== 'undefined') {
        const prev = JSON.parse(
          window.localStorage.getItem('ecurutas_rutas_destacadas_v1') || '[]'
        ) as RutaDestacadaRow[];
        let next: RutaDestacadaRow[];
        if (prev.some((r) => r.cooperativaId === input.cooperativaId && r.frecuenciaId === input.frecuenciaId)) {
          next = prev.map((r) =>
            r.cooperativaId === input.cooperativaId && r.frecuenciaId === input.frecuenciaId
              ? { ...r, activa: activar }
              : r
          );
        } else {
          next = [
            ...prev,
            {
              id: `dest-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
              cooperativaId: input.cooperativaId,
              frecuenciaId: input.frecuenciaId,
              activa: activar,
              createdAt: new Date().toISOString(),
            },
          ];
        }
        window.localStorage.setItem('ecurutas_rutas_destacadas_v1', JSON.stringify(next));
        return {
          data: {
            destacada: activar,
            mensaje: activar
              ? 'Ruta marcada como destacada prioritaria en búsquedas.'
              : 'Ruta removida de destacadas.',
          },
          error: null,
        };
      }
      return { data: null, error: 'No se pudo actualizar el estado de ruta destacada.' };
    }
  },
};
