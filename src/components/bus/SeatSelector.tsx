'use client';

import { useMemo, useState } from 'react';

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
}

interface FilaAsientos {
  tipo: 'normal' | 'vip';
  izquierda: number[];
  derecha: number[];
}

function crearFilas(numeros: number[], vip: Set<number>): FilaAsientos[] {
  const asientosVip = numeros.filter((numero) => vip.has(numero));
  const asientosNormales = numeros.filter((numero) => !vip.has(numero));
  const filasVip = asientosVip.map((numero): FilaAsientos => ({
    tipo: 'vip',
    izquierda: [],
    derecha: [numero],
  }));
  const filasNormales: FilaAsientos[] = [];

  for (let index = 0; index < asientosNormales.length; index += 4) {
    const fila = asientosNormales.slice(index, index + 4);
    filasNormales.push({
      tipo: 'normal',
      izquierda: fila.slice(0, 2),
      derecha: fila.slice(2, 4),
    });
  }

  return [...filasVip, ...filasNormales];
}

export function SeatSelector({
  capacidad,
  asientosVIP,
  asientosVIPNumeros,
  asientosOcupados,
  maxSeleccionables = 1,
  onChange,
  pisos = 1,
  seleccionados,
}: SeatSelectorProps) {
  const [seleccionInterna, setSeleccionInterna] = useState<number[]>([]);
  const [pisoActivo, setPisoActivo] = useState<Piso>(1);
  const [limiteAlcanzado, setLimiteAlcanzado] = useState(false);

  const totalAsientos = Number.isFinite(capacidad) ? Math.max(0, Math.floor(capacidad)) : 0;
  const maximo = Number.isFinite(maxSeleccionables)
    ? Math.max(1, Math.floor(maxSeleccionables))
    : 1;
  const seleccionActual = seleccionados ?? seleccionInterna;
  const asientosOcupadosSet = useMemo(() => new Set(asientosOcupados), [asientosOcupados]);

  const numerosVip = useMemo(() => {
    const validos = !Array.isArray(asientosVIPNumeros)
      ? Array.from({ length: Math.min(totalAsientos, Math.max(0, asientosVIP ?? 0)) }, (_, i) => i + 1)
      : asientosVIPNumeros;
    return new Set(validos.filter((numero) => Number.isInteger(numero) && numero >= 1 && numero <= totalAsientos));
  }, [asientosVIPNumeros, asientosVIP, totalAsientos]);

  const inicioPisoDos = Math.ceil(totalAsientos / 2);
  const numerosPiso = useMemo(() => {
    const inicio = pisos === 2 && pisoActivo === 2 ? inicioPisoDos + 1 : 1;
    const fin = pisos === 2 && pisoActivo === 1 ? inicioPisoDos : totalAsientos;
    return Array.from({ length: Math.max(0, fin - inicio + 1) }, (_, index) => inicio + index);
  }, [inicioPisoDos, pisoActivo, pisos, totalAsientos]);

  const filas = useMemo(() => crearFilas(numerosPiso, numerosVip), [numerosPiso, numerosVip]);
  const seleccionValida = seleccionActual.filter(
    (numero) => numero >= 1 && numero <= totalAsientos && !asientosOcupadosSet.has(numero)
  );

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

  const renderAsiento = (numero: number) => {
    const ocupado = asientosOcupadosSet.has(numero);
    const seleccionado = seleccionValida.includes(numero);
    const vip = numerosVip.has(numero);
    const estado = ocupado ? 'ocupado' : seleccionado ? 'seleccionado' : 'libre';
    const tipo = vip ? 'VIP' : 'normal';
    const clases = ocupado
      ? 'border-brand-600 bg-brand-500 text-white font-bold cursor-not-allowed opacity-85'
      : seleccionado
        ? 'border-success-600 bg-success-600 text-white shadow-sm ring-2 ring-success-200'
        : vip
          ? 'border-accent-400 bg-accent-50 text-accent-950 hover:bg-accent-100'
          : 'border-neutral-200 bg-white text-neutral-800 hover:border-success-500 hover:bg-success-50';

    return (
      <button
        key={numero}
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
    <section aria-label="Selector interactivo de asientos" className="mx-auto w-full max-w-md rounded-2xl border border-neutral-200/80 bg-neutral-50/70 p-4 sm:p-5">
      <div className="mb-3.5 flex items-center justify-between border-b border-neutral-200/80 pb-2.5">
        <div>
          <p className="text-[11px] font-medium text-neutral-500">Frente del bus</p>
          <h3 className="text-sm font-bold text-neutral-900">Cabina del conductor</h3>
        </div>
        <span aria-hidden="true" className="rounded-md bg-neutral-200/70 px-2 py-0.5 text-[10px] font-semibold tracking-wide text-neutral-600">
          CABINA
        </span>
      </div>

      {pisos === 2 && (
        <div role="tablist" aria-label="Pisos del bus" className="mb-3.5 inline-flex rounded-xl bg-neutral-200/60 p-1">
          {([1, 2] as const).map((piso) => (
            <button
              key={piso}
              type="button"
              role="tab"
              aria-selected={pisoActivo === piso}
              onClick={() => setPisoActivo(piso)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${pisoActivo === piso ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'}`}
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

      <div className="space-y-2 rounded-xl border border-neutral-200/80 bg-white p-3 sm:p-4">
        {filas.map((fila, index) => (
          <div key={`${fila.tipo}-${fila.izquierda[0] ?? fila.derecha[0] ?? index}`} className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
            <div className="flex justify-end gap-1.5 sm:gap-2">{fila.izquierda.map(renderAsiento)}</div>
            <span aria-hidden="true" className="w-6 text-center text-[10px] font-mono text-neutral-400">{index + 1}</span>
            <div className="flex justify-start gap-1.5 sm:gap-2">{fila.derecha.map(renderAsiento)}</div>
          </div>
        ))}
        {filas.length === 0 && <p className="py-4 text-center text-sm text-neutral-500">Este piso no tiene asientos configurados.</p>}
      </div>

      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-2 text-xs" aria-live="polite">
        <p className="font-medium text-neutral-700">
          Seleccionados: <strong className="text-neutral-900">{seleccionValida.length ? seleccionValida.map((numero) => `#${numero}`).join(', ') : 'ninguno'}</strong>
        </p>
        <p className="text-neutral-500">Máx. {maximo}</p>
      </div>
      {limiteAlcanzado && <p role="status" className="mt-1.5 text-xs font-medium text-brand-700">Puedes seleccionar hasta {maximo} asiento{maximo === 1 ? '' : 's'}.</p>}
    </section>
  );
}
