import {
  calcularTarifaFinal,
  validarCedulaDetallada,
  validarCedulaEcuatoriana,
} from '@/lib/services/cedulaService';
import type { DesgloseTarifaFinal } from '@/lib/types';

export interface PerfilCuentaPasajero {
  nombre: string;
  cedula: string;
}

export interface DatosPasajeroFormulario {
  nombre: string;
  cedula: string;
  fechaNacimiento: string;
  esDiscapacitado: boolean;
  porcentajeDiscapacidad: number;
  carnetConadis: string;
}

export interface CotizacionAsientoPasajero {
  indice: number;
  asiento: number | null;
  esVip: boolean;
  pasajero: DatosPasajeroFormulario;
  tarifa: DesgloseTarifaFinal;
}

export interface ResumenCotizacionReserva {
  items: CotizacionAsientoPasajero[];
  subtotalBase: number;
  totalRecargoVip: number;
  totalDescuento: number;
  totalPagar: number;
  cantidadPasajeros: number;
}

export interface ResultadoValidacionPasajeros {
  valido: boolean;
  indiceInvalido?: number;
  mensaje?: string;
}

export const MIN_PASAJEROS_DATOS_INDIVIDUALES = 3;

export function crearPasajeroVacio(): DatosPasajeroFormulario {
  return {
    nombre: '',
    cedula: '',
    fechaNacimiento: '',
    esDiscapacitado: false,
    porcentajeDiscapacidad: 40,
    carnetConadis: '',
  };
}

export function crearPasajeroDesdeCuenta(
  perfil: PerfilCuentaPasajero | null
): DatosPasajeroFormulario {
  return {
    ...crearPasajeroVacio(),
    nombre: perfil?.nombre?.trim() || '',
    cedula: perfil?.cedula?.trim() || '',
  };
}

export function estaUsandoDatosCuenta(
  pasajero: DatosPasajeroFormulario | undefined,
  perfil: PerfilCuentaPasajero | null
): boolean {
  if (!pasajero || !perfil) return false;
  const nombreCuenta = perfil.nombre.trim();
  const cedulaCuenta = perfil.cedula.trim().replace(/-/g, '');
  if (!nombreCuenta && !cedulaCuenta) return false;

  const nombreActual = pasajero.nombre.trim();
  const cedulaActual = pasajero.cedula.trim().replace(/-/g, '');
  return nombreActual === nombreCuenta && cedulaActual === cedulaCuenta;
}

export function tieneDatosPasajero(pasajero: DatosPasajeroFormulario | undefined): boolean {
  if (!pasajero) return false;
  return Boolean(
    pasajero.nombre.trim() ||
      pasajero.cedula.trim() ||
      pasajero.fechaNacimiento.trim() ||
      pasajero.esDiscapacitado ||
      pasajero.carnetConadis.trim()
  );
}

export function esPasajeroCompleto(pasajero: DatosPasajeroFormulario | undefined): boolean {
  if (!pasajero) return false;
  return Boolean(pasajero.nombre.trim() && validarCedulaEcuatoriana(pasajero.cedula));
}

export function requiereDatosIndividualesGrupo(cantidadPasajeros: number): boolean {
  return cantidadPasajeros >= MIN_PASAJEROS_DATOS_INDIVIDUALES;
}

export function sincronizarListaPasajeros(
  actuales: DatosPasajeroFormulario[],
  cantidad: number
): DatosPasajeroFormulario[] {
  const total = Math.max(1, Math.min(6, Math.floor(cantidad)));
  const resultado: DatosPasajeroFormulario[] = [];
  for (let i = 0; i < total; i++) {
    resultado.push(actuales[i] ? { ...actuales[i] } : crearPasajeroVacio());
  }
  return resultado;
}

/**
 * Resuelve los datos efectivos del pasajero para el índice indicado.
 * - Para 3 o más pasajeros cada boleto usa estrictamente su pasajero individual.
 * - Para 2 pasajeros, si el segundo pasajero se dejó vacío se hereda el titular;
 *   si se completaron sus datos, se usan sus propios datos y su tarifa ANT.
 */
export function resolverPasajeroEfectivo(
  pasajeros: DatosPasajeroFormulario[],
  indice: number,
  cantidadPasajeros: number
): DatosPasajeroFormulario {
  const principal = pasajeros[0] ?? crearPasajeroVacio();
  const actual = pasajeros[indice];
  if (!actual) return principal;
  if (indice === 0) return actual;
  if (requiereDatosIndividualesGrupo(cantidadPasajeros) || tieneDatosPasajero(actual)) {
    return actual;
  }
  return principal;
}

function redondearMoneda(valor: number): number {
  return Math.round(valor * 100) / 100;
}

export function calcularCotizacionReserva(params: {
  precioBaseTramo: number;
  selectedSeats: number[];
  pasajeros: DatosPasajeroFormulario[];
  asientosVIPNumeros?: number[] | null;
  pasajerosFiltro: number;
}): ResumenCotizacionReserva {
  const { precioBaseTramo, selectedSeats, pasajeros, asientosVIPNumeros, pasajerosFiltro } = params;
  const vipSet = new Set(Array.isArray(asientosVIPNumeros) ? asientosVIPNumeros : []);
  const cantidad = Math.max(1, pasajerosFiltro);
  const totalItems = selectedSeats.length > 0 ? selectedSeats.length : cantidad;

  const items: CotizacionAsientoPasajero[] = Array.from({ length: totalItems }, (_, indice) => {
    const asiento = selectedSeats[indice] ?? null;
    const esVip = asiento !== null && vipSet.has(asiento);
    const pasajero = resolverPasajeroEfectivo(pasajeros, indice, cantidad);
    const tarifa = calcularTarifaFinal(
      precioBaseTramo,
      pasajero.fechaNacimiento || null,
      pasajero.esDiscapacitado,
      pasajero.esDiscapacitado ? pasajero.porcentajeDiscapacidad : undefined,
      esVip
    );
    return {
      indice,
      asiento,
      esVip,
      pasajero,
      tarifa,
    };
  });

  const subtotalBase = redondearMoneda(
    items.reduce((acc, item) => acc + item.tarifa.precioBase, 0)
  );
  const totalRecargoVip = redondearMoneda(
    items.reduce((acc, item) => acc + item.tarifa.recargoVip, 0)
  );
  const totalDescuento = redondearMoneda(
    items.reduce((acc, item) => acc + item.tarifa.valorDescuento, 0)
  );
  const totalPagar = redondearMoneda(
    items.reduce((acc, item) => acc + item.tarifa.totalConVip, 0)
  );

  return {
    items,
    subtotalBase,
    totalRecargoVip,
    totalDescuento,
    totalPagar,
    cantidadPasajeros: cantidad,
  };
}

export function validarPasajerosReserva(
  pasajeros: DatosPasajeroFormulario[],
  cantidadPasajeros: number
): ResultadoValidacionPasajeros {
  const cantidad = Math.max(1, cantidadPasajeros);
  const lista = sincronizarListaPasajeros(pasajeros, cantidad);
  const exigeTodos = requiereDatosIndividualesGrupo(cantidad);

  for (let i = 0; i < lista.length; i++) {
    const p = lista[i];
    const esObligatorio = i === 0 || exigeTodos || tieneDatosPasajero(p);
    if (!esObligatorio) continue;

    const etiqueta = cantidad > 1 ? ` del Pasajero ${i + 1}` : '';
    if (!p.nombre.trim()) {
      return {
        valido: false,
        indiceInvalido: i,
        mensaje: `Completa los nombres y apellidos${etiqueta}.`,
      };
    }
    if (!validarCedulaEcuatoriana(p.cedula)) {
      const detalle = validarCedulaDetallada(p.cedula);
      return {
        valido: false,
        indiceInvalido: i,
        mensaje: `Cédula inválida${etiqueta}: ${detalle.mensaje}`,
      };
    }
  }

  return { valido: true };
}
