import { PLANTILLAS_POR_DEFECTO } from '@/data/plantillasPorDefecto';
import { normalizarPisosConfiguracion } from '@/lib/services/flotaValidacionService';
import type {
  BusRow,
  ConfiguracionCroquis,
  ElementoCroquis,
  PisoCroquis,
  PlantillaBusRow,
  TipoBus,
} from '@/lib/types';

export interface ResolverCroquisParams {
  bus?: BusRow | null;
  plantilla?: PlantillaBusRow | null;
  plantillas?: PlantillaBusRow[];
  capacidad: number;
  asientosVIP?: number | null;
  asientosVIPNumeros?: number[] | null;
  pisos?: 1 | 2;
  tipoBus?: TipoBus;
}

export function obtenerNumerosVipSet(
  capacidad: number,
  asientosVIP?: number | null,
  asientosVIPNumeros?: number[] | null
): Set<number> {
  const total = Number.isFinite(capacidad) ? Math.max(0, Math.floor(capacidad)) : 0;
  const lista = Array.isArray(asientosVIPNumeros)
    ? asientosVIPNumeros
    : Array.from({ length: Math.min(total, Math.max(0, asientosVIP ?? 0)) }, (_, i) => i + 1);

  return new Set(
    lista.filter((n) => Number.isInteger(n) && n >= 1 && n <= total)
  );
}

function esConfiguracionValidaConAsientos(
  config: ConfiguracionCroquis | null | undefined
): config is ConfiguracionCroquis {
  if (!config || !Array.isArray(config.plantas) || config.plantas.length === 0) {
    return false;
  }
  return config.plantas.some(
    (planta) =>
      Array.isArray(planta.elementos) &&
      planta.elementos.some(
        (el) => el.tipo === 'asiento_normal' || el.tipo === 'asiento_vip'
      )
  );
}

function clonarConfiguracion(config: ConfiguracionCroquis): ConfiguracionCroquis {
  return JSON.parse(JSON.stringify(config)) as ConfiguracionCroquis;
}

function aplicarVipSobreConfiguracion(
  config: ConfiguracionCroquis,
  vipSet: Set<number>,
  forzarVip: boolean
): ConfiguracionCroquis {
  const copia = normalizarPisosConfiguracion(clonarConfiguracion(config));
  if (!forzarVip) return copia;

  let vipCount = 0;
  let normalCount = 0;
  const vipNums: number[] = [];

  for (const planta of copia.plantas) {
    for (const el of planta.elementos) {
      if (el.tipo === 'asiento_normal' || el.tipo === 'asiento_vip') {
        const num = el.numero ?? 0;
        const esVip = num > 0 && vipSet.has(num);
        el.tipo = esVip ? 'asiento_vip' : 'asiento_normal';
        el.categoria = esVip ? 'vip' : 'normal';
        if (esVip) {
          vipCount++;
          vipNums.push(num);
        } else {
          normalCount++;
        }
      }
    }
  }

  vipNums.sort((a, b) => a - b);
  return {
    ...copia,
    asientosVipCount: vipCount,
    asientosNormalCount: normalCount,
    asientosVipNumeros: vipNums,
    capacidadTotal: vipCount + normalCount,
  };
}

/**
 * Construye una planta física simétrica 2+2 con pasillo central, cabina de chofer,
 * puerta delantera y baño trasero (en interprovincial), ubicando los asientos VIP
 * dentro de sus filas reales sin aislarlos en una sola columna.
 */
function construirPisoSimetrico(params: {
  piso: 1 | 2;
  numeros: number[];
  vipSet: Set<number>;
  incluirCabina: boolean;
  incluirBano: boolean;
}): PisoCroquis {
  const { piso, numeros, vipSet, incluirCabina, incluirBano } = params;
  const elementos: ElementoCroquis[] = [];
  const columnas = 5;
  let cursor = 0;
  let fila = 0;

  const crearAsiento = (f: number, c: number, num: number): ElementoCroquis => {
    const esVip = vipSet.has(num);
    return {
      id: `p${piso}-${f}-${c}`,
      fila: f,
      columna: c,
      piso,
      tipo: esVip ? 'asiento_vip' : 'asiento_normal',
      numero: num,
      categoria: esVip ? 'vip' : 'normal',
    };
  };

  if (incluirCabina) {
    elementos.push({
      id: `p${piso}-${fila}-0`,
      fila,
      columna: 0,
      piso,
      tipo: 'chofer',
      etiqueta: 'Chofer',
    });

    if (numeros.length >= 2 && (numeros.length % 4 === 2 || numeros.length % 4 === 0)) {
      elementos.push(crearAsiento(fila, 1, numeros[cursor++]));
      elementos.push({ id: `p${piso}-${fila}-2`, fila, columna: 2, piso, tipo: 'pasillo' });
      elementos.push(crearAsiento(fila, 3, numeros[cursor++]));
    } else {
      elementos.push({ id: `p${piso}-${fila}-1`, fila, columna: 1, piso, tipo: 'vacio' });
      elementos.push({ id: `p${piso}-${fila}-2`, fila, columna: 2, piso, tipo: 'pasillo' });
      elementos.push({ id: `p${piso}-${fila}-3`, fila, columna: 3, piso, tipo: 'vacio' });
    }

    elementos.push({
      id: `p${piso}-${fila}-4`,
      fila,
      columna: 4,
      piso,
      tipo: 'puerta',
      etiqueta: 'Puerta',
    });
    fila++;
  }

  while (cursor < numeros.length) {
    const restantes = numeros.length - cursor;

    // Si es la última fila en interprovincial y sobran 1 o 2 asientos, colocamos el baño en la derecha
    if (incluirBano && restantes <= 2) {
      elementos.push(crearAsiento(fila, 0, numeros[cursor++]));
      elementos.push(
        cursor < numeros.length
          ? crearAsiento(fila, 1, numeros[cursor++])
          : { id: `p${piso}-${fila}-1`, fila, columna: 1, piso, tipo: 'vacio' }
      );
      elementos.push({ id: `p${piso}-${fila}-2`, fila, columna: 2, piso, tipo: 'pasillo' });
      elementos.push({
        id: `p${piso}-${fila}-3`,
        fila,
        columna: 3,
        piso,
        tipo: 'bano',
        etiqueta: 'Baño',
      });
      elementos.push({ id: `p${piso}-${fila}-4`, fila, columna: 4, piso, tipo: 'vacio' });
      fila++;
      break;
    }

    const colsAsientos = [0, 1, 3, 4];
    const filaMap = new Map<number, ElementoCroquis>();
    for (const c of colsAsientos) {
      if (cursor < numeros.length) {
        filaMap.set(c, crearAsiento(fila, c, numeros[cursor++]));
      } else {
        filaMap.set(c, { id: `p${piso}-${fila}-${c}`, fila, columna: c, piso, tipo: 'vacio' });
      }
    }

    elementos.push(filaMap.get(0)!);
    elementos.push(filaMap.get(1)!);
    elementos.push({ id: `p${piso}-${fila}-2`, fila, columna: 2, piso, tipo: 'pasillo' });
    elementos.push(filaMap.get(3)!);
    elementos.push(filaMap.get(4)!);
    fila++;
  }

  return {
    piso,
    filas: Math.max(1, fila),
    columnas,
    elementos,
  };
}

export function generarCroquisSimetricoBus(params: {
  capacidad: number;
  asientosVIP?: number | null;
  asientosVIPNumeros?: number[] | null;
  pisos?: 1 | 2;
  tipoBus?: TipoBus;
  nombre?: string;
}): ConfiguracionCroquis {
  const total = Number.isFinite(params.capacidad) ? Math.max(0, Math.floor(params.capacidad)) : 40;
  const pisos: 1 | 2 = params.pisos === 2 ? 2 : 1;
  const tipoBus: TipoBus = params.tipoBus === 'URBANO' ? 'URBANO' : 'INTERPROVINCIAL';
  const vipSet =
    tipoBus === 'URBANO'
      ? new Set<number>()
      : obtenerNumerosVipSet(total, params.asientosVIP, params.asientosVIPNumeros);

  const todos = Array.from({ length: total }, (_, idx) => idx + 1);
  const plantas: PisoCroquis[] = [];

  if (pisos === 2) {
    const mitad = Math.ceil(total / 2);
    plantas.push(
      construirPisoSimetrico({
        piso: 1,
        numeros: todos.slice(0, mitad),
        vipSet,
        incluirCabina: true,
        incluirBano: tipoBus === 'INTERPROVINCIAL',
      })
    );
    plantas.push(
      construirPisoSimetrico({
        piso: 2,
        numeros: todos.slice(mitad),
        vipSet,
        incluirCabina: false,
        incluirBano: false,
      })
    );
  } else {
    plantas.push(
      construirPisoSimetrico({
        piso: 1,
        numeros: todos,
        vipSet,
        incluirCabina: true,
        incluirBano: tipoBus === 'INTERPROVINCIAL',
      })
    );
  }

  const vipNums = Array.from(vipSet).sort((a, b) => a - b);
  return normalizarPisosConfiguracion({
    tipoBus,
    pisos,
    capacidadTotal: total,
    asientosVipCount: vipNums.length,
    asientosNormalCount: Math.max(0, total - vipNums.length),
    asientosVipNumeros: vipNums,
    plantillaNombre:
      params.nombre ||
      `${tipoBus === 'URBANO' ? 'Urbano' : 'Interprovincial'} ${pisos === 2 ? '2 Pisos' : '1 Piso'} (${total} asientos)`,
    plantas,
  });
}

/**
 * Resuelve la configuración física de croquis más fiel para un bus:
 * 1. `bus.distribucionAsientos` personalizada guardada en el bus.
 * 2. Plantilla directa (`plantilla` o `bus.plantillaId` buscada en BD/plantillas por defecto).
 * 3. Plantilla predeterminada compatible con tipo, pisos y capacidad exacta (superponiendo VIP del bus).
 * 4. Croquis simétrico 2+2 generado con cabina, puerta, pasillo central y baño.
 */
export function resolverConfiguracionCroquis(params: ResolverCroquisParams): ConfiguracionCroquis {
  const { bus, plantilla, plantillas = [], capacidad, asientosVIP, asientosVIPNumeros, pisos, tipoBus } = params;
  const total = Number.isFinite(capacidad) ? Math.max(0, Math.floor(capacidad)) : bus?.capacidad ?? 40;
  const tipoEfectivo: TipoBus = tipoBus || bus?.tipoBus || 'INTERPROVINCIAL';
  const pisosEfectivos: 1 | 2 =
    pisos ??
    bus?.distribucionAsientos?.pisos ??
    plantilla?.pisos ??
    (total > 46 ? 2 : 1);

  const vipSet = obtenerNumerosVipSet(
    total,
    asientosVIP ?? bus?.asientosVIP,
    asientosVIPNumeros ?? bus?.asientosVIPNumeros
  );

  // 1. Croquis guardado directamente en el bus
  if (esConfiguracionValidaConAsientos(bus?.distribucionAsientos)) {
    return normalizarPisosConfiguracion(clonarConfiguracion(bus.distribucionAsientos));
  }

  // 2. Plantilla explícita o asociada por plantillaId
  if (plantilla && esConfiguracionValidaConAsientos(plantilla.configuracionJson)) {
    return normalizarPisosConfiguracion(clonarConfiguracion(plantilla.configuracionJson));
  }

  const catalogo = [...plantillas, ...PLANTILLAS_POR_DEFECTO];
  if (bus?.plantillaId) {
    const encontrada = catalogo.find((p) => p.id === bus.plantillaId);
    if (encontrada && esConfiguracionValidaConAsientos(encontrada.configuracionJson)) {
      return normalizarPisosConfiguracion(clonarConfiguracion(encontrada.configuracionJson));
    }
  }

  // 3. Plantilla estándar compatible con tipo, pisos y capacidad exacta
  const compatible = catalogo.find(
    (p) =>
      p.activo &&
      p.tipoBus === tipoEfectivo &&
      p.pisos === pisosEfectivos &&
      p.capacidadTotal === total &&
      esConfiguracionValidaConAsientos(p.configuracionJson)
  );
  if (compatible) {
    const tieneVipExplicito =
      (Array.isArray(asientosVIPNumeros) && asientosVIPNumeros.length > 0) ||
      (asientosVIP !== null && asientosVIP !== undefined);
    return aplicarVipSobreConfiguracion(compatible.configuracionJson, vipSet, tieneVipExplicito);
  }

  // 4. Generación simétrica 2+2 limpia
  return generarCroquisSimetricoBus({
    capacidad: total,
    asientosVIP: asientosVIP ?? bus?.asientosVIP,
    asientosVIPNumeros: asientosVIPNumeros ?? bus?.asientosVIPNumeros,
    pisos: pisosEfectivos,
    tipoBus: tipoEfectivo,
  });
}

export function extraerNumerosAsientoDeCroquis(config: ConfiguracionCroquis): number[] {
  const nums: number[] = [];
  for (const planta of config.plantas) {
    for (const el of planta.elementos) {
      if ((el.tipo === 'asiento_normal' || el.tipo === 'asiento_vip') && typeof el.numero === 'number') {
        nums.push(el.numero);
      }
    }
  }
  return Array.from(new Set(nums)).sort((a, b) => a - b);
}
