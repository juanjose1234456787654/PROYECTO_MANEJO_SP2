'use client';

import { useMemo, useState } from 'react';
import type {
  BusRow,
  ConfiguracionCroquis,
  ElementoCroquis,
  PlantillaBusRow,
  TipoBus,
} from '@/lib/types';
import { resolverConfiguracionCroquis } from '@/lib/services/croquisBusService';

type Piso = 1 | 2;

interface SeatSelectorProps {
  capacidad: number;
  asientosVIP: number | null;
  asientosVIPNumeros: number[] | null;
  asientosOcupados: number[];
  maxSeleccionables?: number;
  onChange: (seleccionados: number[]) => void;
  pisos?: Piso;
  /** Permite sincronizar la selección con el formulario que contiene el selector. */
  seleccionados?: number[];
  /** Bus asociado: si tiene `distribucionAsientos` o `plantillaId`, se respeta su plantilla real. */
  bus?: BusRow | null;
  /** Plantilla explícita a usar para el croquis. */
  plantilla?: PlantillaBusRow | null;
  /** Catálogo de plantillas disponible (BD) para resolver `bus.plantillaId`. */
  plantillas?: PlantillaBusRow[];
  /** Configuración física ya resuelta (tiene prioridad sobre bus/plantilla). */
  configuracion?: ConfiguracionCroquis | null;
  tipoBus?: TipoBus;
}

const ETIQUETAS_SERVICIO: Partial<Record<ElementoCroquis['tipo'], string>> = {
  chofer: 'Chofer',
  puerta: 'Puerta',
  bano: 'Baño',
  cafeteria: 'Café',
};

export function SeatSelector({
  capacidad,
  asientosVIP,
  asientosVIPNumeros,
  asientosOcupados,
  maxSeleccionables = 1,
  onChange,
  pisos,
  seleccionados,
  bus,
  plantilla,
  plantillas,
  configuracion,
  tipoBus,
}: SeatSelectorProps) {
  const [seleccionInterna, setSeleccionInterna] = useState<number[]>([]);
  const [pisoActivo, setPisoActivo] = useState<Piso>(1);
  const [limiteAlcanzado, setLimiteAlcanzado] = useState(false);

  const maximo = Number.isFinite(maxSeleccionables) ? Math.max(1, Math.floor(maxSeleccionables)) : 1;
  const seleccionActual = seleccionados ?? seleccionInterna;
  const asientosOcupadosSet = useMemo(() => new Set(asientosOcupados), [asientosOcupados]);

  // Croquis físico resuelto desde la plantilla del bus (BD) o generado de forma simétrica
  const croquis = useMemo<ConfiguracionCroquis>(
    () =>
      configuracion ??
      resolverConfiguracionCroquis({
        bus,
        plantilla,
        plantillas,
        capacidad,
        asientosVIP,
        asientosVIPNumeros,
        pisos,
        tipoBus,
      }),
    [configuracion, bus, plantilla, plantillas, capacidad, asientosVIP, asientosVIPNumeros, pisos, tipoBus]
  );

  const pisosDisponibles = useMemo<Piso[]>(() => {
    const lista = croquis.plantas
      .filter((pl) => pl.elementos.some((el) => el.tipo === 'asiento_normal' || el.tipo === 'asiento_vip'))
      .map((pl) => pl.piso);
    return lista.length > 0 ? (Array.from(new Set(lista)).sort() as Piso[]) : [1];
  }, [croquis]);

  const pisoMostrado: Piso = pisosDisponibles.includes(pisoActivo) ? pisoActivo : pisosDisponibles[0];
  const plantaActual = croquis.plantas.find((pl) => pl.piso === pisoMostrado) ?? croquis.plantas[0];

  const numerosValidos = useMemo(() => {
    const set = new Set<number>();
    for (const pl of croquis.plantas) {
      for (const el of pl.elementos) {
        if ((el.tipo === 'asiento_normal' || el.tipo === 'asiento_vip') && typeof el.numero === 'number') {
          set.add(el.numero);
        }
      }
    }
    return set;
  }, [croquis]);

  const seleccionValida = seleccionActual.filter(
    (numero) => numerosValidos.has(numero) && !asientosOcupadosSet.has(numero)
  );

  // Matriz de celdas ordenada por fila/columna para un render limpio sin filas sueltas
  const filas = useMemo(() => {
    if (!plantaActual) return [] as ElementoCroquis[][];
    const columnas = Math.max(1, plantaActual.columnas);
    const totalFilas = Math.max(1, plantaActual.filas);
    const mapa = new Map<string, ElementoCroquis>();
    for (const el of plantaActual.elementos) mapa.set(`${el.fila}-${el.columna}`, el);

    const matriz: ElementoCroquis[][] = [];
    for (let f = 0; f < totalFilas; f++) {
      const fila: ElementoCroquis[] = [];
      for (let c = 0; c < columnas; c++) {
        fila.push(mapa.get(`${f}-${c}`) ?? { fila: f, columna: c, tipo: 'vacio' });
      }
      // Omitir filas completamente vacías (sin asientos ni servicios) para no dejar huecos
      if (fila.some((el) => el.tipo !== 'vacio' && el.tipo !== 'pasillo')) matriz.push(fila);
    }
    return matriz;
  }, [plantaActual]);

  const conteoPiso = useMemo(() => {
    let libres = 0;
    let total = 0;
    if (plantaActual) {
      for (const el of plantaActual.elementos) {
        if ((el.tipo === 'asiento_normal' || el.tipo === 'asiento_vip') && typeof el.numero === 'number') {
          total++;
          if (!asientosOcupadosSet.has(el.numero)) libres++;
        }
      }
    }
    return { libres, total };
  }, [plantaActual, asientosOcupadosSet]);

  const cambiarSeleccion = (nuevaSeleccion: number[]) => {
    setLimiteAlcanzado(false);
    if (seleccionados === undefined) setSeleccionInterna(nuevaSeleccion);
    onChange(nuevaSeleccion);
  };

  const alternarAsiento = (numero: number) => {
    if (asientosOcupadosSet.has(numero)) return;

    if (seleccionValida.includes(numero)) {
      cambiarSeleccion(seleccionValida.filter((seleccionado) => seleccionado !== numero));
      return;
    }

    if (maximo === 1) {
      cambiarSeleccion([numero]);
      return;
    }

    if (seleccionValida.length >= maximo) {
      setLimiteAlcanzado(true);
      return;
    }

    cambiarSeleccion([...seleccionValida, numero]);
  };

  const renderCelda = (el: ElementoCroquis) => {
    const key = `${pisoMostrado}-${el.fila}-${el.columna}`;

    if (el.tipo === 'pasillo') {
      return <div key={key} aria-hidden="true" className="h-10 w-4 sm:h-11 sm:w-6" />;
    }
    if (el.tipo === 'vacio') {
      return <div key={key} aria-hidden="true" className="h-10 w-10 sm:h-11 sm:w-11" />;
    }

    if (el.tipo !== 'asiento_normal' && el.tipo !== 'asiento_vip') {
      const etiqueta = el.etiqueta && el.etiqueta.length <= 7 ? el.etiqueta : ETIQUETAS_SERVICIO[el.tipo];
      return (
        <div
          key={key}
          title={el.etiqueta || ETIQUETAS_SERVICIO[el.tipo]}
          className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center rounded-xl border border-dashed border-neutral-300 bg-neutral-100 text-[9px] font-semibold uppercase leading-tight tracking-wide text-neutral-500 text-center"
        >
          {etiqueta}
        </div>
      );
    }

    const numero = el.numero ?? 0;
    const ocupado = asientosOcupadosSet.has(numero);
    const seleccionado = seleccionValida.includes(numero);
    const vip = el.tipo === 'asiento_vip';
    const estado = ocupado ? 'ocupado' : seleccionado ? 'seleccionado' : 'libre';
    const tipo = vip ? 'VIP' : 'normal';
    const clases = ocupado
      ? 'border-brand-600 bg-brand-500 text-white cursor-not-allowed opacity-85'
      : seleccionado
        ? 'border-success-600 bg-success-600 text-white shadow-sm ring-2 ring-success-200'
        : vip
          ? 'border-accent-400 bg-accent-50 text-accent-950 hover:bg-accent-100'
          : 'border-neutral-200 bg-white text-neutral-800 hover:border-success-500 hover:bg-success-50';

    return (
      <button
        key={key}
        type="button"
        disabled={ocupado}
        aria-pressed={seleccionado}
        aria-label={`Asiento ${numero}, ${tipo}, ${estado}`}
        title={`Asiento ${numero} · ${tipo} · ${estado}`}
        onClick={() => alternarAsiento(numero)}
        className={`flex h-10 w-10 sm:h-11 sm:w-11 flex-col items-center justify-center rounded-xl border text-xs font-semibold transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-600 focus-visible:ring-offset-1 ${clases}`}
      >
        <span className="leading-none">{numero}</span>
        {vip && <span className="mt-0.5 text-[9px] font-bold leading-none opacity-80">VIP</span>}
        {seleccionado && !vip && <span aria-hidden="true" className="mt-0.5 text-[9px] leading-none">✓</span>}
      </button>
    );
  };

  return (
    <section
      aria-label="Selector interactivo de asientos"
      className="mx-auto w-full max-w-md rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-4 sm:p-5"
    >
      <div className="mb-3.5 flex items-center justify-between border-b border-neutral-200/80 pb-2.5">
        <div className="min-w-0">
          <p className="text-[11px] font-medium text-neutral-500">Plantilla del bus</p>
          <h3 className="truncate text-sm font-bold text-neutral-900" title={croquis.plantillaNombre || undefined}>
            {croquis.plantillaNombre || `${croquis.tipoBus === 'URBANO' ? 'Urbano' : 'Interprovincial'} · ${croquis.capacidadTotal} asientos`}
          </h3>
        </div>
        <span className="shrink-0 rounded-md bg-neutral-200/70 px-2 py-0.5 text-[10px] font-semibold text-neutral-600">
          {conteoPiso.libres}/{conteoPiso.total} libres
        </span>
      </div>

      {pisosDisponibles.length > 1 && (
        <div role="tablist" aria-label="Pisos del bus" className="mb-3.5 inline-flex rounded-xl bg-neutral-200/60 p-1">
          {pisosDisponibles.map((piso) => (
            <button
              key={piso}
              type="button"
              role="tab"
              aria-selected={pisoMostrado === piso}
              onClick={() => setPisoActivo(piso)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                pisoMostrado === piso ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Piso {piso}
            </button>
          ))}
        </div>
      )}

      <ul aria-label="Leyenda de asientos" className="mb-3.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-[11px] text-neutral-600">
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded border border-neutral-300 bg-white" />Libre</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded bg-brand-500" />Ocupado</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded bg-success-600" />Seleccionado</li>
        <li className="flex items-center gap-1.5"><span aria-hidden="true" className="h-3 w-3 rounded border border-accent-400 bg-accent-100" />VIP</li>
      </ul>

      {/* Carrocería del bus: frente redondeado arriba y cuadrícula fiel a la plantilla */}
      <div className="rounded-[1.75rem] rounded-b-xl border-2 border-neutral-300/80 bg-white px-3 pb-4 pt-3 sm:px-4">
        <div aria-hidden="true" className="mx-auto mb-3 h-1.5 w-16 rounded-full bg-neutral-200" />
        <div className="flex flex-col items-center gap-1.5 sm:gap-2">
          {filas.map((fila, idx) => (
            <div key={`fila-${pisoMostrado}-${idx}`} className="flex items-center justify-center gap-1.5 sm:gap-2">
              {fila.map(renderCelda)}
            </div>
          ))}
          {filas.length === 0 && (
            <p className="py-4 text-center text-sm text-neutral-500">Este piso no tiene asientos configurados.</p>
          )}
        </div>
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs" aria-live="polite">
        <p className="font-medium text-neutral-700">
          Seleccionados:{' '}
          <strong className="text-neutral-900">
            {seleccionValida.length ? seleccionValida.map((numero) => `#${numero}`).join(', ') : 'ninguno'}
          </strong>
        </p>
        <p className="text-neutral-500">Máx. {maximo}</p>
      </div>
      {limiteAlcanzado && (
        <p role="status" className="mt-1.5 text-xs font-medium text-brand-700">
          Puedes seleccionar hasta {maximo} asiento{maximo === 1 ? '' : 's'}.
        </p>
      )}
    </section>
  );
}
