import {
  crearPasajeroDesdeCuenta,
  crearPasajeroVacio,
  estaUsandoDatosCuenta,
  requiereDatosIndividualesGrupo,
  validarPasajerosReserva,
  calcularCotizacionReserva,
  sincronizarListaPasajeros,
} from '@/modules/busqueda/reservaPasajeros';
import {
  resolverConfiguracionCroquis,
  generarCroquisSimetricoBus,
  extraerNumerosAsientoDeCroquis,
} from '@/lib/services/croquisBusService';
import {
  construirSecuenciaParadas,
  calcularTarifaProporcional,
  sonMismaCiudad,
} from '@/lib/services/tramosService';
import { PLANTILLAS_POR_DEFECTO } from '@/data/plantillasPorDefecto';
import type { BusRow, FrecuenciaRow, ParadaFrecuenciaRow } from '@/lib/types';

export function ejecutarPruebasReservaYCroquis(): {
  exitosas: number;
  fallidas: number;
  detalles: string[];
} {
  let exitosas = 0;
  let fallidas = 0;
  const detalles: string[] = [];

  const assert = (condicion: boolean, mensaje: string) => {
    if (condicion) {
      exitosas++;
      detalles.push(`✔ [PASS] ${mensaje}`);
    } else {
      fallidas++;
      detalles.push(`✖ [FAIL] ${mensaje}`);
    }
  };

  // 1. Alternador de datos de cuenta / otra persona
  const perfil = { nombre: 'Andrés Toasa', cedula: '1804567897' };
  const pCuenta = crearPasajeroDesdeCuenta(perfil);
  assert(estaUsandoDatosCuenta(pCuenta, perfil), 'Detecta cuando el formulario usa los datos de la cuenta');

  const pLimpio = crearPasajeroVacio();
  assert(!estaUsandoDatosCuenta(pLimpio, perfil), 'Al limpiar datos deja de marcar uso de datos de cuenta');
  assert(pLimpio.nombre === '' && pLimpio.cedula === '', 'Limpiar datos deja nombre y cédula vacíos para otra persona');

  // 2. Validación de grupos de 3 o más pasajeros
  assert(!requiereDatosIndividualesGrupo(1), '1 pasajero no exige formulario grupal');
  assert(!requiereDatosIndividualesGrupo(2), '2 pasajeros no exige obligatoriamente grupo de 3+');
  assert(requiereDatosIndividualesGrupo(3), '3 pasajeros activa validación obligatoria individual');
  assert(requiereDatosIndividualesGrupo(5), '5 pasajeros activa validación obligatoria individual');

  const grupoIncompleto = sincronizarListaPasajeros([pCuenta], 3);
  const valIncompleto = validarPasajerosReserva(grupoIncompleto, 3);
  assert(!valIncompleto.valido && valIncompleto.indiceInvalido === 1, 'Grupo de 3 rechaza si falta Pasajero 2 e indica índice 1');

  const grupoCompleto = [
    { ...crearPasajeroVacio(), nombre: 'Andrés Toasa', cedula: '1804567897' },
    { ...crearPasajeroVacio(), nombre: 'María López', cedula: '1710034065', fechaNacimiento: '1950-05-10' },
    { ...crearPasajeroVacio(), nombre: 'Carlos Pérez', cedula: '0923456784', esDiscapacitado: true, porcentajeDiscapacidad: 45 },
  ];
  const valCompleto = validarPasajerosReserva(grupoCompleto, 3);
  assert(valCompleto.valido, 'Grupo de 3 con nombres y cédulas Módulo 10 válidas pasa validación');

  // 3. Cálculo preciso de precios por pasajero (tramo + VIP + ANT 50% individual)
  const cotizacion = calcularCotizacionReserva({
    precioBaseTramo: 4.0,
    selectedSeats: [1, 10, 2], // #1 y #2 son VIP (+25% = +$1.00), #10 normal
    pasajeros: grupoCompleto,
    asientosVIPNumeros: [1, 2, 3, 4],
    pasajerosFiltro: 3,
  });

  // P1 adulto en asiento VIP #1: $4.00 + $1.00 = $5.00
  // P2 tercera edad en asiento normal #10: $4.00 - $2.00 = $2.00
  // P3 discapacidad en asiento VIP #2: ($4.00 - $2.00) + $1.00 = $3.00
  assert(cotizacion.items.length === 3, 'Cotización genera 3 ítems individuales');
  assert(cotizacion.items[0].tarifa.totalConVip === 5.0, 'Pasajero 1 adulto VIP calcula $5.00');
  assert(cotizacion.items[1].tarifa.totalConVip === 2.0, 'Pasajero 2 tercera edad normal calcula $2.00');
  assert(cotizacion.items[2].tarifa.totalConVip === 3.0, 'Pasajero 3 discapacidad VIP calcula $3.00');
  assert(cotizacion.totalRecargoVip === 2.0, 'Recargo VIP acumulado para 2 asientos VIP es $2.00');
  assert(cotizacion.totalDescuento === 4.0, 'Descuento ANT acumulado para 2 beneficiarios es $4.00');
  assert(cotizacion.totalPagar === 10.0, 'Total grupal exacto es $10.00');

  // 4. Croquis de asientos con PlantillaBus y disposición simétrica sin filas VIP sueltas
  const plantilla2Pisos = PLANTILLAS_POR_DEFECTO.find((p) => p.pisos === 2)!;
  const busConPlantilla: BusRow = {
    id: 'bus-test-1',
    cooperativaId: 'coop-1',
    numero: 14,
    placa: 'TAA-1420',
    marca: 'Hino',
    chasis: 'Hino AK',
    carroceria: 'Mirbus',
    capacidad: 56,
    asientosVIP: 12,
    asientosVIPNumeros: plantilla2Pisos.configuracionJson.asientosVipNumeros,
    activo: true,
    fotoUrl: null,
    grupoBusId: null,
    diasParada: null,
    tipoBus: 'INTERPROVINCIAL',
    plantillaId: plantilla2Pisos.id,
    distribucionAsientos: null,
  };

  const croquisPlantilla = resolverConfiguracionCroquis({
    bus: busConPlantilla,
    plantillas: PLANTILLAS_POR_DEFECTO,
    capacidad: 56,
  });
  assert(croquisPlantilla.pisos === 2 && croquisPlantilla.plantas.length === 2, 'Resuelve plantilla de 2 pisos por plantillaId');
  assert(extraerNumerosAsientoDeCroquis(croquisPlantilla).length === 56, 'Plantilla 2 pisos preserva exactamente 56 asientos');

  // Bus legacy sin plantillaId ni distribucionAsientos con 38 asientos y 8 VIP
  const croquisFallback = generarCroquisSimetricoBus({
    capacidad: 38,
    asientosVIP: 8,
    asientosVIPNumeros: [1, 2, 3, 4, 5, 6, 7, 8],
    pisos: 1,
    tipoBus: 'INTERPROVINCIAL',
  });
  const asientosFallback = extraerNumerosAsientoDeCroquis(croquisFallback);
  assert(asientosFallback.length === 38, 'Croquis simétrico de respaldo genera exactamente 38 asientos');

  // Verificar que los asientos VIP no quedan aislados 1 por fila en una sola columna
  const planta1 = croquisFallback.plantas[0];
  const filasConVip = new Map<number, number>();
  for (const el of planta1.elementos) {
    if (el.tipo === 'asiento_vip') {
      filasConVip.set(el.fila, (filasConVip.get(el.fila) ?? 0) + 1);
    }
  }
  const todasFilasVipEmparejadas = Array.from(filasConVip.values()).every((conteo) => conteo >= 2);
  assert(todasFilasVipEmparejadas, 'Asientos VIP se ubican en filas simétricas (al menos 2 por fila, sin columna suelta)');
  assert(
    planta1.elementos.some((el) => el.tipo === 'chofer') &&
      planta1.elementos.some((el) => el.tipo === 'puerta'),
    'Croquis simétrico incluye cabina de chofer y puerta delantera'
  );

  // 5. Equivalencia de ciudades (Baños === Baños de Agua Santa) y tarifa completa exacta
  assert(sonMismaCiudad('Baños', 'Baños de Agua Santa'), 'Reconoce Baños y Baños de Agua Santa como el mismo destino');
  assert(!sonMismaCiudad('Ambato', 'Apatug'), 'Distingue ciudades diferentes como Ambato y Apatug');

  const frecBanos: FrecuenciaRow = {
    id: 'frec-banos-test',
    cooperativaId: 'coop-banos',
    grupoFrecuenciaId: null,
    origen: 'Ambato',
    destino: 'Baños',
    hora: '06:30:00',
    precioBase: 2.0,
    duracion: '90',
    tipoViaje: 'con_paradas',
    resolucionANT: 'ANT-2026-001',
    activa: true,
    preciosPorTramo: null,
  };
  const paradasBanos: ParadaFrecuenciaRow[] = [
    { id: 'p-1', frecuenciaId: 'frec-banos-test', ciudad: 'Ambato', orden: 1 },
    { id: 'p-2', frecuenciaId: 'frec-banos-test', ciudad: 'Apatug', orden: 2 },
    { id: 'p-3', frecuenciaId: 'frec-banos-test', ciudad: 'Baños de Agua Santa', orden: 3 },
  ];
  const secuenciaBanos = construirSecuenciaParadas(frecBanos, paradasBanos);
  assert(secuenciaBanos.length === 3, 'No duplica destino cuando ParadaFrecuencia usa Baños de Agua Santa y Frecuencia usa Baños');
  const tarifaCompletaBanos = calcularTarifaProporcional(
    frecBanos,
    secuenciaBanos[0],
    secuenciaBanos[secuenciaBanos.length - 1],
    secuenciaBanos
  );
  assert(tarifaCompletaBanos.precioCalculadoTramo === 2.0, 'Ruta completa Ambato -> Baños de Agua Santa cobra tarifa completa $2.00');

  const tarifaIntermediaApatug = calcularTarifaProporcional(
    frecBanos,
    secuenciaBanos[0],
    secuenciaBanos[1],
    secuenciaBanos
  );
  assert(tarifaIntermediaApatug.precioCalculadoTramo === 1.0, 'Tramo intermedio Ambato -> Apatug cobra tarifa proporcional $1.00');

  return { exitosas, fallidas, detalles };
}
