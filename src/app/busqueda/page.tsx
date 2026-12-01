'use client';

import React, { useState, useEffect, useCallback, useMemo, Suspense } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { QRCodeSVG } from 'qrcode.react';
import { createClient } from '@/lib/supabase/client';
import { dataService, ordenarResultadosConDestacadas } from '@/lib/services/dataService';
import {
  puedeGenerarOMostrarQr,
  TIEMPO_RESERVA_SEGUNDOS,
  calcularSegundosRestantesReserva,
  formatearTemporizadorMMSS,
} from '@/lib/services/reservaExpiracionService';
import {
  construirSecuenciaParadas,
  normalizarCiudadCanonica,
  sonMismaCiudad,
} from '@/lib/services/tramosService';
import {
  validarCedulaDetallada,
  calcularEdad,
} from '@/lib/services/cedulaService';
import {
  filtrarFrecuenciasAvanzado,
  contarFiltrosActivos,
  obtenerMarcasYCarroceriasDisponibles,
  normalizarCantidadPasajeros,
  mostrarDuracionViaje,
  fechaLocalActual,
  crearPasajeroVacio,
  crearPasajeroDesdeCuenta,
  estaUsandoDatosCuenta,
  esPasajeroCompleto,
  requiereDatosIndividualesGrupo,
  sincronizarListaPasajeros,
  calcularCotizacionReserva,
  validarPasajerosReserva,
  tieneDatosPasajero,
  type PerfilCuentaPasajero,
  type DatosPasajeroFormulario,
  type TipoAsientoFiltro,
  type TipoViajeFiltro,
  type FiltrosBusquedaAvanzados,
} from '@/modules/busqueda';
import type {
  FrecuenciaRow,
  CooperativaRow,
  BusRow,
  RutaRow,
  BoletoRow,
  ParadaFrecuenciaRow,
  ParadaRuta,
  CalculoTarifaTramo,
  PlantillaBusRow,
} from '@/lib/types';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { SeatSelector } from '@/components/bus/SeatSelector';
import { GaleriaFlota } from '@/components/horarios/GaleriaFlota';
import { IconBus } from '@/components/ui/Icons';
import { obtenerImagenesFlotaCooperativa, resolverSlugCooperativa } from '@/data/buses-galeria';

function BusquedaContent() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  // Datos base cargados asíncronamente desde dataService (sin mockData)
  const [frecuencias, setFrecuencias] = useState<FrecuenciaRow[]>([]);
  const [cooperativas, setCooperativas] = useState<CooperativaRow[]>([]);
  const [destacadasIds, setDestacadasIds] = useState<string[]>([]);
  const [buses, setBuses] = useState<BusRow[]>([]);
  const [plantillasBus, setPlantillasBus] = useState<PlantillaBusRow[]>([]);
  const [rutas, setRutas] = useState<RutaRow[]>([]);
  const [paradas, setParadas] = useState<ParadaFrecuenciaRow[]>([]);
  const [loading, setLoading] = useState(true);

  // Estados de paneles colapsables para mantener una interfaz limpia
  const [isMobileFiltersOpen, setIsMobileFiltersOpen] = useState(false);
  const [mostrarGaleriaFlota, setMostrarGaleriaFlota] = useState(false);
  const [mostrarFiltrosAvanzados, setMostrarFiltrosAvanzados] = useState(false);
  const [mostrarDescuentoAnt, setMostrarDescuentoAnt] = useState(false);

  // Estados de los 4 filtros avanzados + ruta/fecha/pasajeros inicializados desde searchParams
  const [origenFiltro, setOrigenFiltro] = useState(() => searchParams.get('origen') || '');
  const [destinoFiltro, setDestinoFiltro] = useState(() => searchParams.get('destino') || '');
  const [fechaFiltro, setFechaFiltro] = useState(
    () => searchParams.get('fecha') || fechaLocalActual()
  );
  const [pasajerosFiltro, setPasajerosFiltro] = useState(() =>
    normalizarCantidadPasajeros(searchParams.get('pasajeros'))
  );
  const [coopFiltro, setCoopFiltro] = useState(() => searchParams.get('cooperativa') || '');
  const [tipoAsientoFiltro, setTipoAsientoFiltro] = useState<TipoAsientoFiltro>(
    () => (searchParams.get('tipoAsiento') as TipoAsientoFiltro) || 'todos'
  );
  const [chasisFiltro, setChasisFiltro] = useState(() => searchParams.get('chasisCarroceria') || '');
  const [tipoViajeFiltro, setTipoViajeFiltro] = useState<TipoViajeFiltro>(
    () => (searchParams.get('tipoViaje') as TipoViajeFiltro) || 'todos'
  );

  // Sincronizar el estado si el usuario usa los botones Atrás / Adelante del navegador
  useEffect(() => {
    const qOrigen = searchParams.get('origen') || '';
    const qDestino = searchParams.get('destino') || '';
    const qFecha = searchParams.get('fecha') || fechaLocalActual();
    const qPasajeros = normalizarCantidadPasajeros(searchParams.get('pasajeros'));
    const qCoop = searchParams.get('cooperativa') || '';
    const qAsiento = (searchParams.get('tipoAsiento') as TipoAsientoFiltro) || 'todos';
    const qChasis = searchParams.get('chasisCarroceria') || '';
    const qViaje = (searchParams.get('tipoViaje') as TipoViajeFiltro) || 'todos';

    setOrigenFiltro(qOrigen);
    setDestinoFiltro(qDestino);
    setFechaFiltro(qFecha);
    setPasajerosFiltro(qPasajeros);
    setCoopFiltro(qCoop);
    setTipoAsientoFiltro(qAsiento);
    setChasisFiltro(qChasis);
    setTipoViajeFiltro(qViaje);
  }, [searchParams]);

  // Actualización de searchParams en la URL sin recargar la página (useRouter + usePathname)
  const sincronizarFiltrosConUrl = useCallback(
    (nuevosFiltros: FiltrosBusquedaAvanzados, nuevaCantidadPasajeros?: number) => {
      const params = new URLSearchParams();
      const modoActual = searchParams.get('modo');
      if (modoActual) {
        params.set('modo', modoActual);
      }
      params.set('pasajeros', String(nuevaCantidadPasajeros ?? pasajerosFiltro));

      if (nuevosFiltros.cooperativaId && nuevosFiltros.cooperativaId.trim() !== '') {
        params.set('cooperativa', nuevosFiltros.cooperativaId.trim());
      }
      if (nuevosFiltros.tipoAsiento && nuevosFiltros.tipoAsiento !== 'todos') {
        params.set('tipoAsiento', nuevosFiltros.tipoAsiento);
      }
      if (nuevosFiltros.chasisCarroceria && nuevosFiltros.chasisCarroceria.trim() !== '') {
        params.set('chasisCarroceria', nuevosFiltros.chasisCarroceria.trim());
      }
      if (nuevosFiltros.tipoViaje && nuevosFiltros.tipoViaje !== 'todos') {
        params.set('tipoViaje', nuevosFiltros.tipoViaje);
      }
      if (nuevosFiltros.origen && nuevosFiltros.origen.trim() !== '') {
        params.set('origen', nuevosFiltros.origen.trim());
      }
      if (nuevosFiltros.destino && nuevosFiltros.destino.trim() !== '') {
        params.set('destino', nuevosFiltros.destino.trim());
      }
      if (nuevosFiltros.fecha && nuevosFiltros.fecha.trim() !== '') {
        params.set('fecha', nuevosFiltros.fecha.trim());
      }

      const queryString = params.toString();
      const targetUrl = queryString ? `${pathname}?${queryString}` : pathname;
      router.replace(targetUrl, { scroll: false });
    },
    [pathname, router, pasajerosFiltro, searchParams]
  );

  // Manejadores reactivos individuales con actualización de URL
  const handleCoopChange = (val: string) => {
    setCoopFiltro(val);
    sincronizarFiltrosConUrl({
      cooperativaId: val,
      tipoAsiento: tipoAsientoFiltro,
      chasisCarroceria: chasisFiltro,
      tipoViaje: tipoViajeFiltro,
      origen: origenFiltro,
      destino: destinoFiltro,
      fecha: fechaFiltro,
    });
  };

  const handleTipoAsientoChange = (val: TipoAsientoFiltro) => {
    setTipoAsientoFiltro(val);
    sincronizarFiltrosConUrl({
      cooperativaId: coopFiltro,
      tipoAsiento: val,
      chasisCarroceria: chasisFiltro,
      tipoViaje: tipoViajeFiltro,
      origen: origenFiltro,
      destino: destinoFiltro,
      fecha: fechaFiltro,
    });
  };

  const handleChasisChange = (val: string) => {
    setChasisFiltro(val);
    sincronizarFiltrosConUrl({
      cooperativaId: coopFiltro,
      tipoAsiento: tipoAsientoFiltro,
      chasisCarroceria: val,
      tipoViaje: tipoViajeFiltro,
      origen: origenFiltro,
      destino: destinoFiltro,
      fecha: fechaFiltro,
    });
  };

  const handleTipoViajeChange = (val: TipoViajeFiltro) => {
    setTipoViajeFiltro(val);
    sincronizarFiltrosConUrl({
      cooperativaId: coopFiltro,
      tipoAsiento: tipoAsientoFiltro,
      chasisCarroceria: chasisFiltro,
      tipoViaje: val,
      origen: origenFiltro,
      destino: destinoFiltro,
      fecha: fechaFiltro,
    });
  };

  const handleOrigenChange = (val: string) => {
    setOrigenFiltro(val);
    sincronizarFiltrosConUrl({
      cooperativaId: coopFiltro,
      tipoAsiento: tipoAsientoFiltro,
      chasisCarroceria: chasisFiltro,
      tipoViaje: tipoViajeFiltro,
      origen: val,
      destino: destinoFiltro,
      fecha: fechaFiltro,
    });
  };

  const handleDestinoChange = (val: string) => {
    setDestinoFiltro(val);
    sincronizarFiltrosConUrl({
      cooperativaId: coopFiltro,
      tipoAsiento: tipoAsientoFiltro,
      chasisCarroceria: chasisFiltro,
      tipoViaje: tipoViajeFiltro,
      origen: origenFiltro,
      destino: val,
      fecha: fechaFiltro,
    });
  };

  const handleFechaChange = (val: string) => {
    setFechaFiltro(val);
    sincronizarFiltrosConUrl({
      cooperativaId: coopFiltro,
      tipoAsiento: tipoAsientoFiltro,
      chasisCarroceria: chasisFiltro,
      tipoViaje: tipoViajeFiltro,
      origen: origenFiltro,
      destino: destinoFiltro,
      fecha: val,
    });
  };

  const handlePasajerosChange = (val: number) => {
    const cantidad = normalizarCantidadPasajeros(val);
    setPasajerosFiltro(cantidad);
    sincronizarFiltrosConUrl(
      {
        cooperativaId: coopFiltro,
        tipoAsiento: tipoAsientoFiltro,
        chasisCarroceria: chasisFiltro,
        tipoViaje: tipoViajeFiltro,
        origen: origenFiltro,
        destino: destinoFiltro,
        fecha: fechaFiltro,
      },
      cantidad
    );
  };

  // Botón "Limpiar filtros": resetea todos los estados y limpia los searchParams de la URL
  const handleLimpiarFiltros = () => {
    setOrigenFiltro('');
    setDestinoFiltro('');
    setCoopFiltro('');
    setTipoAsientoFiltro('todos');
    setChasisFiltro('');
    setTipoViajeFiltro('todos');
    setPasajerosFiltro(1);
    const modoActual = searchParams.get('modo');
    router.replace(modoActual ? `${pathname}?modo=${modoActual}` : pathname, { scroll: false });
  };

  // Carga inicial del catálogo desde dataService
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [frecData, coopData, busData, rutaData, paradasData, destIds, plantillasData] = await Promise.all([
          dataService.getFrecuencias(),
          dataService.getCooperativas(),
          dataService.getBuses(),
          dataService.getRutas(),
          dataService.getParadas(),
          dataService.getFrecuenciaIdsDestacadasVigentes(),
          dataService.getPlantillasBus(),
        ]);
        setFrecuencias(frecData);
        setCooperativas(coopData);
        setBuses(busData);
        setRutas(rutaData);
        setParadas(paradasData);
        setDestacadasIds(destIds);
        setPlantillasBus(plantillasData);

        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (user) {
          setAuthUserId(user.id);
          const { data: perfil } = await supabase
            .from('Usuario')
            .select('nombre, cedula, rol')
            .eq('id', user.id)
            .maybeSingle();
          const p = perfil as { nombre?: string; cedula?: string | null; rol?: string } | null;
          const rol = p?.rol || 'usuario';
          setUserRole(rol);

          const datosCuenta: PerfilCuentaPasajero | null =
            p?.nombre || p?.cedula
              ? { nombre: p?.nombre?.trim() || '', cedula: p?.cedula?.trim() || '' }
              : null;
          setPerfilCuenta(datosCuenta);

          const esModoTaquilla = rol === 'oficinista' || rol === 'admin' || searchParams.get('modo') === 'taquilla';
          if (!esModoTaquilla && datosCuenta) {
            setPasajerosForm((prev) => {
              const lista = [...prev];
              lista[0] = crearPasajeroDesdeCuenta(datosCuenta);
              return lista;
            });
          } else {
            // En taquilla el formulario debe iniciar siempre VACÍO (ECU-6)
            setPasajerosForm([crearPasajeroVacio()]);
          }
        } else {
          setAuthUserId(null);
          setUserRole(null);
          setPerfilCuenta(null);
        }
      } catch (err) {
        console.error('Error al cargar catálogo de transporte desde dataService:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [searchParams]);

  // Si la URL trae un slug de cooperativa (ej. ?cooperativa=transportes-banos), resolver al ID real
  useEffect(() => {
    if (!coopFiltro || cooperativas.length === 0) return;
    const existeExacto = cooperativas.some((c) => c.id === coopFiltro);
    if (existeExacto) return;

    const slugBuscado = resolverSlugCooperativa(coopFiltro);
    if (!slugBuscado) return;

    const candidatas = cooperativas.filter((c) => resolverSlugCooperativa(c) === slugBuscado);
    const conFrecuencia = candidatas.find((c) => frecuencias.some((f) => f.cooperativaId === c.id));
    const elegida = conFrecuencia ?? candidatas[0];
    if (elegida && elegida.id !== coopFiltro) {
      setCoopFiltro(elegida.id);
    }
  }, [coopFiltro, cooperativas, frecuencias]);

  // Lista única de ciudades deduplicando alias equivalentes (ej. Baños y Baños de Agua Santa)
  const todasCiudades = useMemo(() => {
    const porCanonica = new Map<string, string>();
    const candidatas = [
      ...frecuencias.map((f) => f.origen),
      ...frecuencias.map((f) => f.destino),
      ...paradas.map((p) => p.ciudad),
    ];
    for (const ciudad of candidatas) {
      const limpia = ciudad.trim();
      if (!limpia) continue;
      const canonica = normalizarCiudadCanonica(limpia);
      const actual = porCanonica.get(canonica);
      // Preferir el nombre más descriptivo (ej. "Baños de Agua Santa" sobre "Baños")
      if (!actual || limpia.length > actual.length) {
        porCanonica.set(canonica, limpia);
      }
    }
    return Array.from(porCanonica.values()).sort();
  }, [frecuencias, paradas]);

  // Lista de marcas, modelos y carrocerías disponibles
  const marcasDisponibles = useMemo(() => {
    return obtenerMarcasYCarroceriasDisponibles(buses);
  }, [buses]);

  // Conteo de filtros activos para badges y panel móvil
  const conteoActivos = useMemo(() => {
    return contarFiltrosActivos({
      origen: origenFiltro,
      destino: destinoFiltro,
      cooperativaId: coopFiltro,
      tipoAsiento: tipoAsientoFiltro,
      chasisCarroceria: chasisFiltro,
      tipoViaje: tipoViajeFiltro,
    });
  }, [origenFiltro, destinoFiltro, coopFiltro, tipoAsientoFiltro, chasisFiltro, tipoViajeFiltro]);

  // Filtrado reactivo de frecuencias combinando los 4 filtros y priorizando destacadas (RFC-005)
  const filteredFrecuencias = useMemo(() => {
    const filtradas = filtrarFrecuenciasAvanzado(frecuencias, buses, paradas, {
      origen: origenFiltro,
      destino: destinoFiltro,
      cooperativaId: coopFiltro,
      tipoAsiento: tipoAsientoFiltro,
      chasisCarroceria: chasisFiltro,
      tipoViaje: tipoViajeFiltro,
    });
    return ordenarResultadosConDestacadas(filtradas, destacadasIds);
  }, [
    frecuencias,
    buses,
    paradas,
    origenFiltro,
    destinoFiltro,
    coopFiltro,
    tipoAsientoFiltro,
    chasisFiltro,
    tipoViajeFiltro,
    destacadasIds,
  ]);

  const [disponibilidadPorFrecuencia, setDisponibilidadPorFrecuencia] = useState<Record<string, number>>({});
  const [loadingDisponibilidad, setLoadingDisponibilidad] = useState(false);
  const [frecuenciaExpandida, setFrecuenciaExpandida] = useState<string | null>(null);

  // Calcula disponibilidad real de asientos por frecuencia y tramo para la fecha y pasajeros seleccionados (ECU-4)
  useEffect(() => {
    let cancelado = false;
    async function cargarDisponibilidad() {
      if (filteredFrecuencias.length === 0) {
        setDisponibilidadPorFrecuencia({});
        setLoadingDisponibilidad(false);
        return;
      }
      setLoadingDisponibilidad(true);

      const resultados = await Promise.all(
        filteredFrecuencias.map(async (frecuencia) => {
          const ruta = rutas.find(
            (item) =>
              item.frecuenciaId === frecuencia.id &&
              item.fecha.split('T')[0] === fechaFiltro
          );
          const bus =
            (ruta?.busId ? buses.find((item) => item.id === ruta.busId && item.activo) : undefined) ||
            buses.find((item) => item.cooperativaId === frecuencia.cooperativaId && item.activo) ||
            buses[0];

          const capacidad = bus?.capacidad || 40;
          if (!ruta) {
            return { id: frecuencia.id, disponibles: capacidad };
          }

          const secuencia = construirSecuenciaParadas(
            frecuencia,
            paradas.filter((p) => p.frecuenciaId === frecuencia.id)
          );
          const origen = origenFiltro
            ? secuencia.find(
                (p) =>
                  sonMismaCiudad(p.ciudad, origenFiltro) ||
                  p.ciudad.toLowerCase().includes(origenFiltro.toLowerCase())
              ) || secuencia[0]
            : secuencia[0];
          const destino = destinoFiltro
            ? secuencia.find(
                (p) =>
                  sonMismaCiudad(p.ciudad, destinoFiltro) ||
                  p.ciudad.toLowerCase().includes(destinoFiltro.toLowerCase())
              ) || secuencia[secuencia.length - 1]
            : secuencia[secuencia.length - 1];

          if (!origen || !destino || origen.orden >= destino.orden) {
            return { id: frecuencia.id, disponibles: capacidad };
          }

          const res = await dataService.fetchAsientosOcupadosEnTramo(ruta.id, origen.id, destino.id);
          if (res.error) {
            return { id: frecuencia.id, disponibles: capacidad };
          }
          const ocupados = new Set(
            (res.data ?? []).filter((numero) => numero >= 1 && numero <= capacidad)
          );
          return { id: frecuencia.id, disponibles: Math.max(0, capacidad - ocupados.size) };
        })
      );

      if (!cancelado) {
        setDisponibilidadPorFrecuencia(
          Object.fromEntries(resultados.map((item) => [item.id, item.disponibles]))
        );
        setLoadingDisponibilidad(false);
      }
    }
    void cargarDisponibilidad();
    return () => {
      cancelado = true;
    };
  }, [filteredFrecuencias, rutas, buses, paradas, fechaFiltro, origenFiltro, destinoFiltro]);

  const resultadosDisponibles = useMemo(() => {
    return filteredFrecuencias.filter((frecuencia) => {
      const disponibles = disponibilidadPorFrecuencia[frecuencia.id];
      if (disponibles === undefined) return true;
      return disponibles >= pasajerosFiltro;
    });
  }, [filteredFrecuencias, disponibilidadPorFrecuencia, pasajerosFiltro]);

  const getCoop = (id: string) => cooperativas.find((c) => c.id === id);

  // ==========================================
  // ESTADO Y LÓGICA DEL MODAL DE RESERVA / COMPRA
  // ==========================================
  const [selectedFrecuencia, setSelectedFrecuencia] = useState<FrecuenciaRow | null>(null);
  const [selectedRuta, setSelectedRuta] = useState<RutaRow | null>(null);
  const [selectedBus, setSelectedBus] = useState<BusRow | null>(null);
  const [secuenciaParadas, setSecuenciaParadas] = useState<ParadaRuta[]>([]);
  const [selectedOrigenId, setSelectedOrigenId] = useState<string>('');
  const [selectedDestinoId, setSelectedDestinoId] = useState<string>('');
  const [calculoTramo, setCalculoTramo] = useState<CalculoTarifaTramo | null>(null);
  const [errorTramo, setErrorTramo] = useState<string | null>(null);
  const [loadingTramo, setLoadingTramo] = useState<boolean>(false);

  // Selección múltiple de asientos y temporizador de reserva temporal (ECU-4 + RFC-009)
  const [selectedSeats, setSelectedSeats] = useState<number[]>([]);
  const [occupiedSeats, setOccupiedSeats] = useState<number[]>([]);
  const [reservaInicioMs, setReservaInicioMs] = useState<number | null>(null);
  const [segundosRestantes, setSegundosRestantes] = useState<number>(TIEMPO_RESERVA_SEGUNDOS);
  const [avisoExpiracion, setAvisoExpiracion] = useState<string | null>(null);

  // Datos del pasajero y validación de cédula (Issue #15, ECU-6)
  const [authUserId, setAuthUserId] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [perfilCuenta, setPerfilCuenta] = useState<PerfilCuentaPasajero | null>(null);
  const esTaquilla = useMemo(() => {
    return (
      userRole === 'oficinista' ||
      userRole === 'admin' ||
      searchParams.get('modo') === 'taquilla'
    );
  }, [userRole, searchParams]);

  const [pasajerosForm, setPasajerosForm] = useState<DatosPasajeroFormulario[]>(() => [
    crearPasajeroVacio(),
  ]);
  const [pasajeroActivoIdx, setPasajeroActivoIdx] = useState<number>(0);

  useEffect(() => {
    setPasajerosForm((prev) => sincronizarListaPasajeros(prev, pasajerosFiltro));
    setPasajeroActivoIdx((idx) => Math.min(idx, Math.max(0, pasajerosFiltro - 1)));
  }, [pasajerosFiltro]);

  // Método de pago y emisión (ECU-4 online: depósito/transferencia; Issue #70 taquilla: efectivo/transferencia/tarjeta)
  const [metodoPago, setMetodoPago] = useState<'deposito' | 'transferencia' | 'efectivo' | 'tarjeta'>('deposito');
  const [comprobanteUrl, setComprobanteUrl] = useState('');
  const [comprobanteFile, setComprobanteFile] = useState<File | null>(null);
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const opcionesMetodoPago = esTaquilla
    ? [
        { value: 'efectivo' as const, label: 'En Taquilla' },
        { value: 'transferencia' as const, label: 'Transferencia' },
        { value: 'tarjeta' as const, label: 'Tarjeta' },
      ]
    : [
        { value: 'deposito' as const, label: 'Depósito' },
        { value: 'transferencia' as const, label: 'Transferencia' },
      ];
  const [submitting, setSubmitting] = useState(false);
  const [boletosGenerados, setBoletosGenerados] = useState<BoletoRow[]>([]);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const actualizarTramoYAsientos = useCallback(
    async (
      frec: FrecuenciaRow,
      rutaId: string,
      origenId: string,
      destinoId: string
    ) => {
      if (!origenId || !destinoId) return;
      setLoadingTramo(true);
      setErrorTramo(null);

      const validacion = await dataService.validarTramo(frec.id, origenId, destinoId);
      if (validacion.error || !validacion.data?.valido) {
        setErrorTramo(validacion.error ?? validacion.data?.mensaje ?? 'Tramo seleccionado inválido.');
        setCalculoTramo(null);
        setLoadingTramo(false);
        return;
      }

      const calculoRes = await dataService.calcularTarifaTramo(frec.id, origenId, destinoId);
      if (calculoRes.error || !calculoRes.data) {
        setErrorTramo(calculoRes.error ?? 'No se pudo calcular la tarifa del tramo.');
        setCalculoTramo(null);
      } else {
        setCalculoTramo(calculoRes.data);
      }

      const ocupadosRes = await dataService.fetchAsientosOcupadosEnTramo(rutaId, origenId, destinoId);
      const nuevosOcupados = ocupadosRes.data ?? [];
      setOccupiedSeats(nuevosOcupados);

      setSelectedSeats((currentSeats) =>
        currentSeats.filter((seat) => !nuevosOcupados.includes(seat))
      );

      setLoadingTramo(false);
    },
    []
  );

  const handleOpenBooking = async (frec: FrecuenciaRow) => {
    setSelectedFrecuencia(frec);
    setSelectedSeats([]);
    setBoletosGenerados([]);
    setErrorMsg(null);
    setErrorTramo(null);

    // En taquilla (oficinista) el formulario del pasajero siempre inicia vacío (ECU-6); online inicia en depósito (ECU-4)
    setPasajeroActivoIdx(0);
    setMostrarDescuentoAnt(false);
    if (esTaquilla) {
      setPasajerosForm(sincronizarListaPasajeros([], pasajerosFiltro));
      setMetodoPago('efectivo');
      setComprobanteUrl('');
      setComprobanteFile(null);
    } else {
      setPasajerosForm((prev) => sincronizarListaPasajeros(prev, pasajerosFiltro));
      setMetodoPago('deposito');
    }

    // Build the choices from the frequency already displayed in search. This
    // keeps the origin/destination selects usable even if creating the daily
    // Route row fails because of Supabase permissions or configuration.
    const paradasFrecuencia = await dataService.getParadas(frec.id);
    const secuencia = construirSecuenciaParadas(frec, paradasFrecuencia);
    setSecuenciaParadas(secuencia);

    const defOrigenBase = secuencia[0]?.id || '';
    const matchOrigen = origenFiltro
      ? secuencia.find(
          (p) =>
            sonMismaCiudad(p.ciudad, origenFiltro) ||
            p.ciudad.toLowerCase().includes(origenFiltro.toLowerCase())
        )
      : null;
    const defOrigen = matchOrigen ? matchOrigen.id : defOrigenBase;

    const defDestinoBase = secuencia[secuencia.length - 1]?.id || '';
    const matchDestino = destinoFiltro
      ? secuencia.find(
          (p) =>
            sonMismaCiudad(p.ciudad, destinoFiltro) ||
            p.ciudad.toLowerCase().includes(destinoFiltro.toLowerCase())
        )
      : null;
    const defDestino = matchDestino ? matchDestino.id : defDestinoBase;
    setSelectedOrigenId(defOrigen);
    setSelectedDestinoId(defDestino);

    let ruta = rutas.find((r) => r.frecuenciaId === frec.id && r.fecha === fechaFiltro);
    if (!ruta) {
      const busDeCoop = buses.find((b) => b.cooperativaId === frec.cooperativaId) || buses[0];
      try {
        ruta = await dataService.createRuta({
          frecuenciaId: frec.id,
          fecha: fechaFiltro,
          busId: busDeCoop ? busDeCoop.id : null,
          estado: 'programada',
          inicio: null,
          completada: false,
          precio: frec.precioBase,
          choferId: null,
        });
      } catch (error: unknown) {
        setSelectedRuta(null);
        setErrorMsg(error instanceof Error ? error.message : 'No se pudo preparar la ruta para reservar.');
        return;
      }
      setRutas((prev) => [...prev, ruta!]);
    }
    setSelectedRuta(ruta);

    const busObj = buses.find((b) => b.id === ruta?.busId) || buses.find((b) => b.cooperativaId === frec.cooperativaId) || buses[0];
    setSelectedBus(busObj);

    if (defOrigen && defDestino && ruta) {
      await actualizarTramoYAsientos(frec, ruta.id, defOrigen, defDestino);
    }
  };

  // Sincronización en tiempo real de asientos ocupados cada 3 segundos y liberación de expirados (RFC-009)
  useEffect(() => {
    if (!selectedFrecuencia || !selectedRuta || !selectedOrigenId || !selectedDestinoId) return;

    const timer = setInterval(async () => {
      try {
        await dataService.liberarReservasExpiradas(selectedRuta.id);
        const ocupadosRes = await dataService.fetchAsientosOcupadosEnTramo(
          selectedRuta.id,
          selectedOrigenId,
          selectedDestinoId
        );
        if (ocupadosRes.data) {
          setOccupiedSeats(ocupadosRes.data);
          setSelectedSeats((curr) => curr.filter((seat) => !ocupadosRes.data?.includes(seat)));
        }
      } catch {
        // Ignorar fallos de red silenciosos en polling
      }
    }, 3000);

    return () => clearInterval(timer);
  }, [selectedFrecuencia, selectedRuta, selectedOrigenId, selectedDestinoId]);

  const cantidadAsientosSeleccionados = selectedSeats.length;

  // Temporizador de reserva temporal con liberación automática inmediata al expirar (RFC-009 + ECU-4)
  useEffect(() => {
    if (cantidadAsientosSeleccionados === 0 || boletosGenerados.length > 0) {
      setReservaInicioMs(null);
      setSegundosRestantes(TIEMPO_RESERVA_SEGUNDOS);
      return;
    }

    const inicio = Date.now();
    setReservaInicioMs(inicio);
    setSegundosRestantes(TIEMPO_RESERVA_SEGUNDOS);
    setAvisoExpiracion(null);

    const interval = setInterval(() => {
      const restantes = calcularSegundosRestantesReserva(inicio, Date.now(), TIEMPO_RESERVA_SEGUNDOS);
      setSegundosRestantes(restantes);
      if (restantes <= 0) {
        clearInterval(interval);
        setSelectedSeats((prev) => {
          const lista = prev.map((n) => `#${n}`).join(', ');
          setAvisoExpiracion(
            `El tiempo de reserva expiró y ${prev.length > 1 ? `los asientos ${lista} fueron liberados` : `el asiento ${lista} fue liberado`} automáticamente. Selecciona asientos disponibles para continuar.`
          );
          return [];
        });
        setReservaInicioMs(null);
        if (selectedRuta && selectedOrigenId && selectedDestinoId) {
          dataService
            .liberarReservasExpiradas(selectedRuta.id)
            .then(() =>
              dataService.fetchAsientosOcupadosEnTramo(
                selectedRuta.id,
                selectedOrigenId,
                selectedDestinoId
              )
            )
            .then((res) => {
              if (res.data) setOccupiedSeats(res.data);
            })
            .catch(() => {});
        }
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [cantidadAsientosSeleccionados, boletosGenerados.length, selectedRuta, selectedOrigenId, selectedDestinoId]);

  const handleCambioOrigen = (nuevoOrigenId: string) => {
    setSelectedOrigenId(nuevoOrigenId);
    if (selectedFrecuencia && selectedRuta) {
      actualizarTramoYAsientos(
        selectedFrecuencia,
        selectedRuta.id,
        nuevoOrigenId,
        selectedDestinoId
      );
    }
  };

  const handleCambioDestino = (nuevoDestinoId: string) => {
    setSelectedDestinoId(nuevoDestinoId);
    if (selectedFrecuencia && selectedRuta) {
      actualizarTramoYAsientos(
        selectedFrecuencia,
        selectedRuta.id,
        selectedOrigenId,
        nuevoDestinoId
      );
    }
  };

  const pasajeroActual = pasajerosForm[pasajeroActivoIdx] ?? crearPasajeroVacio();

  const actualizarPasajeroActivo = (cambios: Partial<DatosPasajeroFormulario>) => {
    setPasajerosForm((prev) => {
      const lista = sincronizarListaPasajeros(prev, pasajerosFiltro);
      lista[pasajeroActivoIdx] = { ...lista[pasajeroActivoIdx], ...cambios };
      return lista;
    });
  };

  const handleCedulaChange = (valor: string) => {
    actualizarPasajeroActivo({ cedula: valor });
  };

  const cedulaInfoActual = useMemo(() => {
    const clean = pasajeroActual.cedula.trim().replace(/-/g, '');
    if (clean.length === 10) {
      return validarCedulaDetallada(clean);
    }
    if (clean.length > 0) {
      return {
        valida: false,
        cedula: clean,
        mensaje: `Cédula incompleta (${clean.length}/10 dígitos).`,
      };
    }
    return null;
  }, [pasajeroActual.cedula]);

  const handleLimpiarDatosPasajero = () => {
    actualizarPasajeroActivo(crearPasajeroVacio());
    setMostrarDescuentoAnt(false);
    setErrorMsg(null);
  };

  const handleUsarDatosCuenta = () => {
    if (!perfilCuenta) return;
    actualizarPasajeroActivo({
      nombre: perfilCuenta.nombre,
      cedula: perfilCuenta.cedula,
    });
    setErrorMsg(null);
  };

  const usandoDatosCuentaActual = estaUsandoDatosCuenta(pasajeroActual, perfilCuenta);
  const requiereGrupoIndividual = requiereDatosIndividualesGrupo(pasajerosFiltro);
  const pasajerosCompletosCount = useMemo(
    () =>
      sincronizarListaPasajeros(pasajerosForm, pasajerosFiltro).filter((p) =>
        esPasajeroCompleto(p)
      ).length,
    [pasajerosForm, pasajerosFiltro]
  );

  const handleCloseBooking = () => {
    setSelectedFrecuencia(null);
    setSelectedRuta(null);
    setSelectedSeats([]);
    setBoletosGenerados([]);
    setCalculoTramo(null);
    setErrorTramo(null);
    setPasajeroActivoIdx(0);
    setComprobanteFile(null);
    setComprobanteUrl('');
  };

  const paradaOrigenObj = secuenciaParadas.find((p) => p.id === selectedOrigenId);
  const paradaDestinoObj = secuenciaParadas.find((p) => p.id === selectedDestinoId);
  const nombreOrigen = paradaOrigenObj?.ciudad || selectedFrecuencia?.origen || 'Origen';
  const nombreDestino = paradaDestinoObj?.ciudad || selectedFrecuencia?.destino || 'Destino';

  const precioBaseTramo = calculoTramo?.precioCalculadoTramo ?? selectedFrecuencia?.precioBase ?? 0;

  const cotizacionReserva = useMemo(
    () =>
      calcularCotizacionReserva({
        precioBaseTramo,
        selectedSeats,
        pasajeros: pasajerosForm,
        asientosVIPNumeros: selectedBus?.asientosVIPNumeros ?? null,
        pasajerosFiltro,
      }),
    [precioBaseTramo, selectedSeats, pasajerosForm, selectedBus?.asientosVIPNumeros, pasajerosFiltro]
  );

  const desgloseTarifa = cotizacionReserva.items[pasajeroActivoIdx]?.tarifa ?? cotizacionReserva.items[0].tarifa;
  const totalCompra = cotizacionReserva.totalPagar;
  const totalRecargoVip = cotizacionReserva.totalRecargoVip;
  const totalDescuento = cotizacionReserva.totalDescuento;

  const edadCalculada = useMemo(() => {
    return pasajeroActual.fechaNacimiento ? calcularEdad(pasajeroActual.fechaNacimiento) : null;
  }, [pasajeroActual.fechaNacimiento]);

  const handleConfirmPurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (errorTramo) {
      setErrorMsg('Corrige el tramo de paradas antes de continuar con la compra.');
      return;
    }
    if (selectedSeats.length !== pasajerosFiltro) {
      setErrorMsg(
        `Selecciona exactamente ${pasajerosFiltro} asiento${pasajerosFiltro === 1 ? '' : 's'} disponible${pasajerosFiltro === 1 ? '' : 's'} en el mapa del bus.`
      );
      return;
    }

    const validacionPasajeros = validarPasajerosReserva(pasajerosForm, pasajerosFiltro);
    if (!validacionPasajeros.valido) {
      if (typeof validacionPasajeros.indiceInvalido === 'number') {
        setPasajeroActivoIdx(validacionPasajeros.indiceInvalido);
      }
      setErrorMsg(validacionPasajeros.mensaje || 'Completa los datos de los pasajeros antes de continuar.');
      return;
    }

    if (metodoPago === 'tarjeta') {
      const cleanCard = cardNumber.replace(/\D/g, '');
      if (cleanCard.length < 13 || cleanCard.length > 19) {
        setErrorMsg('Ingresa un número de tarjeta válido (16 dígitos).');
        return;
      }
      if (!cardHolder.trim()) {
        setErrorMsg('Ingresa el nombre del titular de la tarjeta.');
        return;
      }
      if (!/^\d{2}\/\d{2}$/.test(cardExpiry.trim())) {
        setErrorMsg('Ingresa la fecha de vencimiento en formato MM/AA (ej: 08/28).');
        return;
      }
      if (cardCvv.replace(/\D/g, '').length < 3) {
        setErrorMsg('Ingresa el código de seguridad CVV (3 o 4 dígitos).');
        return;
      }
    }

    const requiereComprobanteBancario =
      (metodoPago === 'deposito' || metodoPago === 'transferencia') && !esTaquilla;

    if (requiereComprobanteBancario && !comprobanteFile && !comprobanteUrl.trim()) {
      setErrorMsg(
        `Adjunta el comprobante de ${metodoPago === 'deposito' ? 'depósito' : 'transferencia'} o ingresa el número de referencia.`
      );
      return;
    }

    setSubmitting(true);
    setErrorMsg(null);

    try {
      let finalComprobanteUrl: string | null = comprobanteUrl.trim() || null;
      if (esTaquilla && !finalComprobanteUrl) {
        finalComprobanteUrl =
          metodoPago === 'efectivo'
            ? 'EFECTIVO_TAQUILLA'
            : metodoPago === 'tarjeta'
              ? 'TARJETA_TAQUILLA'
              : 'TRANSFERENCIA_VERIFICADA_TAQUILLA';
      }

      if ((metodoPago === 'deposito' || metodoPago === 'transferencia') && comprobanteFile) {
        const allowedTypes = ['application/pdf', 'image/png', 'image/jpeg'];
        if (!allowedTypes.includes(comprobanteFile.type)) {
          setErrorMsg('Formato de comprobante no admitido. Sube un archivo PDF, PNG o JPG.');
          setSubmitting(false);
          return;
        }
        if (comprobanteFile.size > 5 * 1024 * 1024) {
          setErrorMsg('El archivo del comprobante supera los 5 MB permitidos.');
          setSubmitting(false);
          return;
        }

        const supabase = createClient();
        const ext = comprobanteFile.name.split('.').pop() || 'jpg';
        const tempRef = `bol-${Date.now()}`;
        const storagePath = `${authUserId || 'publico'}/${tempRef}/${Date.now()}.${ext}`;

        const { error: uploadErr } = await supabase.storage
          .from('comprobantes_pagos')
          .upload(storagePath, comprobanteFile, { cacheControl: '3600', upsert: false });

        if (!uploadErr) {
          finalComprobanteUrl = storagePath;
        } else if (comprobanteFile.type.startsWith('image/') && comprobanteFile.size <= 1500000) {
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onloadend = () => resolve(typeof reader.result === 'string' ? reader.result : '');
            reader.onerror = () => resolve('');
            reader.readAsDataURL(comprobanteFile);
          });
          finalComprobanteUrl =
            dataUrl ||
            (comprobanteUrl.trim()
              ? `${comprobanteUrl.trim()} (${comprobanteFile.name})`
              : comprobanteFile.name);
        } else {
          finalComprobanteUrl = comprobanteUrl.trim()
            ? `${comprobanteUrl.trim()} (${comprobanteFile.name})`
            : comprobanteFile.name;
        }
      }

      const estadoInicial =
        esTaquilla || (metodoPago !== 'transferencia' && metodoPago !== 'deposito')
          ? 'COMPLETADO'
          : 'PENDIENTE_APROBACION';

      const payloadBoletos = cotizacionReserva.items.map((item, idx) => {
        const asiento = item.asiento ?? selectedSeats[idx];
        return {
          rutaId: selectedRuta!.id,
          pasajeroId: authUserId,
          asiento,
          precio: item.tarifa.totalConVip,
          descuento: item.tarifa.valorDescuento,
          tipoPasajero: item.tarifa.tipoBeneficiario,
          metodoPago,
          comprobanteUrl: finalComprobanteUrl,
          estado: estadoInicial,
          vendidoPor: esTaquilla ? 'taquilla_oficinista' : 'online_publico',
          vendidoPorChoferId: null,
          paradaOrigenId: selectedOrigenId || null,
          paradaDestinoId: selectedDestinoId || null,
          pasajeroNombre: item.pasajero.nombre.trim(),
          pasajeroCedula: item.pasajero.cedula.trim().replace(/-/g, ''),
          abordadoAt: null,
        };
      });

      const nuevosBoletos = await dataService.createBoletos(payloadBoletos);

      setBoletosGenerados(nuevosBoletos);
      setOccupiedSeats((prev) => Array.from(new Set([...prev, ...selectedSeats])));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : String(err);
      setErrorMsg(`Error al procesar la compra: ${message}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
      <header className="flex flex-col sm:flex-row items-start sm:items-end justify-between gap-3 border-b border-neutral-200/80 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 tracking-tight">
            {esTaquilla ? 'Taquilla Directa de Frecuencias' : 'Horarios y Frecuencias'}
          </h1>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Consulta salidas disponibles, elige tus asientos y reserva con tarifa oficial ANT.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setMostrarGaleriaFlota((prev) => !prev)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-xs font-semibold text-neutral-700 hover:border-brand-300 hover:text-brand-700 transition-colors"
          >
            <IconBus size={14} />
            <span>{mostrarGaleriaFlota || coopFiltro ? 'Ocultar galería de flota' : 'Ver flota por cooperativa'}</span>
          </button>
          <Link href="/pasajero">
            <Button variant="outline" size="sm">
              Mis boletos
            </Button>
          </Link>
        </div>
      </header>

      {/* Botón de alternancia de filtros en móvil (Responsive Mobile Toggle) */}
      <div className="lg:hidden flex items-center justify-between bg-white px-4 py-3 rounded-2xl border border-neutral-200/90">
        <button
          type="button"
          onClick={() => setIsMobileFiltersOpen(!isMobileFiltersOpen)}
          aria-expanded={isMobileFiltersOpen}
          aria-controls="panel-filtros-avanzados"
          aria-label="Alternar panel lateral de filtros avanzados"
          className="flex items-center gap-2 text-sm font-semibold text-neutral-900 hover:text-brand-700 transition-colors focus:outline-none focus:ring-2 focus:ring-brand-500 rounded-lg"
        >
          <span>{isMobileFiltersOpen ? 'Ocultar filtros' : 'Filtrar búsqueda'}</span>
          {conteoActivos > 0 && (
            <span className="bg-brand-600 text-white text-[11px] px-2 py-0.5 rounded-full font-bold">
              {conteoActivos}
            </span>
          )}
        </button>

        {conteoActivos > 0 && (
          <button
            type="button"
            onClick={handleLimpiarFiltros}
            className="text-xs text-brand-700 hover:text-brand-900 font-semibold hover:underline"
          >
            Limpiar
          </button>
        )}
      </div>
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        <aside
          id="panel-filtros-avanzados"
          aria-label="Panel lateral de filtros avanzados"
          className={`w-full lg:w-72 xl:w-80 flex-shrink-0 bg-white rounded-2xl border border-neutral-200/90 p-5 space-y-5 lg:sticky lg:top-20 transition-all ${
            isMobileFiltersOpen ? 'block' : 'hidden lg:block'
          }`}
        >
          <div className="flex items-center justify-between border-b border-neutral-100 pb-3">
            <h2 className="text-sm font-bold text-neutral-900">
              Filtros de viaje
            </h2>
            {conteoActivos > 0 && (
              <button
                type="button"
                onClick={handleLimpiarFiltros}
                className="text-xs text-brand-700 hover:text-brand-900 font-semibold hover:underline focus:outline-none focus:ring-2 focus:ring-brand-500 rounded"
              >
                Limpiar todo
              </button>
            )}
          </div>

          {/* Sección 1: Ruta, Fecha y Pasajeros */}
          <div className="space-y-3.5">
            <div>
              <label
                htmlFor="filtro-origen"
                className="block text-xs font-medium text-neutral-600 mb-1"
              >
                Origen o escala
              </label>
              <select
                id="filtro-origen"
                value={origenFiltro}
                onChange={(e) => handleOrigenChange(e.target.value)}
                className="w-full text-sm border border-neutral-200 rounded-xl px-3 py-2 bg-neutral-50/70 focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-100 font-medium text-neutral-900"
              >
                <option value="">Todas las ciudades</option>
                {todasCiudades.map((c) => (
                  <option key={`orig-${c}`} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="filtro-destino"
                className="block text-xs font-medium text-neutral-600 mb-1"
              >
                Destino o escala
              </label>
              <select
                id="filtro-destino"
                value={destinoFiltro}
                onChange={(e) => handleDestinoChange(e.target.value)}
                className="w-full text-sm border border-neutral-200 rounded-xl px-3 py-2 bg-neutral-50/70 focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-100 font-medium text-neutral-900"
              >
                <option value="">Todas las ciudades</option>
                {todasCiudades.map((c) => (
                  <option key={`dest-${c}`} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-3.5">
              <div>
                <label
                  htmlFor="filtro-fecha"
                  className="block text-xs font-medium text-neutral-600 mb-1"
                >
                  Fecha de viaje
                </label>
                <input
                  type="date"
                  id="filtro-fecha"
                  value={fechaFiltro}
                  onChange={(e) => handleFechaChange(e.target.value)}
                  className="w-full text-sm border border-neutral-200 rounded-xl px-3 py-2 bg-neutral-50/70 focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-100 font-medium text-neutral-900"
                />
              </div>

              <div>
                <label
                  htmlFor="filtro-pasajeros"
                  className="block text-xs font-medium text-neutral-600 mb-1"
                >
                  Pasajeros
                </label>
                <select
                  id="filtro-pasajeros"
                  value={pasajerosFiltro}
                  onChange={(e) => handlePasajerosChange(Number(e.target.value))}
                  className="w-full text-sm border border-neutral-200 rounded-xl px-3 py-2 bg-neutral-50/70 focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-100 font-medium text-neutral-900"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={`pas-${n}`} value={n}>
                      {n} pasajero{n === 1 ? '' : 's'}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Sección 2: Filtros Avanzados colapsables */}
          {(() => {
            const hayAvanzadoActivo = Boolean(
              coopFiltro || tipoAsientoFiltro !== 'todos' || chasisFiltro || tipoViajeFiltro !== 'todos'
            );
            const avanzadoAbierto = mostrarFiltrosAvanzados || hayAvanzadoActivo;
            return (
              <div className="border-t border-neutral-100 pt-4 space-y-3.5">
                <button
                  type="button"
                  onClick={() => setMostrarFiltrosAvanzados((prev) => !prev)}
                  aria-expanded={avanzadoAbierto}
                  className="w-full flex items-center justify-between text-xs font-semibold text-neutral-700 hover:text-brand-700 transition-colors"
                >
                  <span>Filtros avanzados</span>
                  <span className="text-neutral-400 text-sm leading-none">
                    {avanzadoAbierto ? '−' : '+'}
                  </span>
                </button>

                {avanzadoAbierto && (
                  <div className="space-y-3.5 pt-1">
                    <div>
                      <label
                        htmlFor="filtro-cooperativa"
                        className="block text-xs font-medium text-neutral-600 mb-1"
                      >
                        Cooperativa
                      </label>
                      <select
                        id="filtro-cooperativa"
                        value={coopFiltro}
                        onChange={(e) => handleCoopChange(e.target.value)}
                        className="w-full text-sm border border-neutral-200 rounded-xl px-3 py-2 bg-neutral-50/70 focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-100 font-medium text-neutral-900"
                      >
                        <option value="">Todas las cooperativas</option>
                        {cooperativas.map((co) => (
                          <option key={co.id} value={co.id}>
                            {co.nombre}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="filtro-tipo-asiento"
                        className="block text-xs font-medium text-neutral-600 mb-1"
                      >
                        Tipo de asiento
                      </label>
                      <select
                        id="filtro-tipo-asiento"
                        value={tipoAsientoFiltro}
                        onChange={(e) => handleTipoAsientoChange(e.target.value as TipoAsientoFiltro)}
                        className="w-full text-sm border border-neutral-200 rounded-xl px-3 py-2 bg-neutral-50/70 focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-100 font-medium text-neutral-900"
                      >
                        <option value="todos">Todos los asientos</option>
                        <option value="normal">Normal (Estándar)</option>
                        <option value="vip">VIP (+25% ANT)</option>
                      </select>
                    </div>

                    <div>
                      <label
                        htmlFor="filtro-chasis-carroceria"
                        className="block text-xs font-medium text-neutral-600 mb-1"
                      >
                        Chasis o carrocería
                      </label>
                      <select
                        id="filtro-chasis-carroceria"
                        value={chasisFiltro}
                        onChange={(e) => handleChasisChange(e.target.value)}
                        className="w-full text-sm border border-neutral-200 rounded-xl px-3 py-2 bg-neutral-50/70 focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-100 font-medium text-neutral-900"
                      >
                        <option value="">Todos los chasis</option>
                        {marcasDisponibles.map((marca) => (
                          <option key={`m-${marca}`} value={marca}>
                            {marca}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        value={chasisFiltro}
                        onChange={(e) => handleChasisChange(e.target.value)}
                        placeholder="Buscar marca o carrocería..."
                        aria-label="Buscar chasis o carrocería por texto"
                        className="mt-1.5 w-full text-xs border border-neutral-200 rounded-xl px-3 py-1.5 bg-white placeholder-neutral-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="filtro-tipo-viaje"
                        className="block text-xs font-medium text-neutral-600 mb-1"
                      >
                        Modalidad de viaje
                      </label>
                      <select
                        id="filtro-tipo-viaje"
                        value={tipoViajeFiltro}
                        onChange={(e) => handleTipoViajeChange(e.target.value as TipoViajeFiltro)}
                        className="w-full text-sm border border-neutral-200 rounded-xl px-3 py-2 bg-neutral-50/70 focus:bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-100 font-medium text-neutral-900"
                      >
                        <option value="todos">Todos los viajes</option>
                        <option value="directo">Directo (Sin escalas)</option>
                        <option value="con_paradas">Con paradas intermedias</option>
                      </select>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

          <p className="text-[11px] text-neutral-500 border-t border-neutral-100 pt-3">
            Mostrando <strong className="text-neutral-800">{filteredFrecuencias.length}</strong> de {frecuencias.length} frecuencias
          </p>
        </aside>
        {/* CATÁLOGO DE RESULTADOS Y FRECUENCIAS */}
        <section className="flex-1 min-w-0 w-full space-y-4">
          {/* Barra de Filtros Activos (Pills / Chips de navegación) */}
          {conteoActivos > 0 && (
            <div className="bg-brand-50/70 border border-brand-200 rounded-2xl p-3 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-brand-950 flex items-center gap-1">
                <span>Filtros activos:</span>
                <span className="bg-brand-200 text-brand-900 px-1.5 py-0.5 rounded-full text-[10px]">
                  {conteoActivos}
                </span>
              </span>

              {coopFiltro && (
                <span className="inline-flex items-center gap-1 bg-white text-brand-900 px-2.5 py-1 rounded-full border border-brand-300 font-semibold shadow-xs">
                  <span>Coop: {getCoop(coopFiltro)?.nombre || coopFiltro}</span>
                  <button
                    type="button"
                    onClick={() => handleCoopChange('')}
                    className="hover:text-brand-600 font-bold ml-1"
                    aria-label="Quitar filtro de cooperativa"
                  >
                    ✕
                  </button>
                </span>
              )}

              {tipoAsientoFiltro !== 'todos' && (
                <span className="inline-flex items-center gap-1 bg-white text-brand-900 px-2.5 py-1 rounded-full border border-brand-300 font-semibold shadow-xs">
                  <span>Asiento: {tipoAsientoFiltro.toUpperCase()}</span>
                  <button
                    type="button"
                    onClick={() => handleTipoAsientoChange('todos')}
                    className="hover:text-brand-600 font-bold ml-1"
                    aria-label="Quitar filtro de tipo de asiento"
                  >
                    ✕
                  </button>
                </span>
              )}

              {chasisFiltro && (
                <span className="inline-flex items-center gap-1 bg-white text-brand-900 px-2.5 py-1 rounded-full border border-brand-300 font-semibold shadow-xs">
                  <span>Chasis: {chasisFiltro}</span>
                  <button
                    type="button"
                    onClick={() => handleChasisChange('')}
                    className="hover:text-brand-600 font-bold ml-1"
                    aria-label="Quitar filtro de chasis o carrocería"
                  >
                    ✕
                  </button>
                </span>
              )}

              {tipoViajeFiltro !== 'todos' && (
                <span className="inline-flex items-center gap-1 bg-white text-brand-900 px-2.5 py-1 rounded-full border border-brand-300 font-semibold shadow-xs">
                  <span>Viaje: {tipoViajeFiltro === 'directo' ? 'Directo' : 'Con Paradas'}</span>
                  <button
                    type="button"
                    onClick={() => handleTipoViajeChange('todos')}
                    className="hover:text-brand-600 font-bold ml-1"
                    aria-label="Quitar filtro de tipo de viaje"
                  >
                    ✕
                  </button>
                </span>
              )}

              {origenFiltro && (
                <span className="inline-flex items-center gap-1 bg-white text-brand-900 px-2.5 py-1 rounded-full border border-brand-300 font-semibold shadow-xs">
                  <span>Origen: {origenFiltro}</span>
                  <button
                    type="button"
                    onClick={() => handleOrigenChange('')}
                    className="hover:text-brand-600 font-bold ml-1"
                    aria-label="Quitar filtro de origen"
                  >
                    ✕
                  </button>
                </span>
              )}

              {destinoFiltro && (
                <span className="inline-flex items-center gap-1 bg-white text-brand-900 px-2.5 py-1 rounded-full border border-brand-300 font-semibold shadow-xs">
                  <span>Destino: {destinoFiltro}</span>
                  <button
                    type="button"
                    onClick={() => handleDestinoChange('')}
                    className="hover:text-brand-600 font-bold ml-1"
                    aria-label="Quitar filtro de destino"
                  >
                    ✕
                  </button>
                </span>
              )}

              <button
                type="button"
                onClick={handleLimpiarFiltros}
                className="text-brand-800 hover:text-brand-950 font-bold underline ml-auto text-xs"
              >
                Limpiar todos
              </button>
            </div>
          )}

          {/* Estado de Carga */}
          {loading ? (
            <div className="text-center py-16 bg-white rounded-2xl border border-neutral-200">
              <div className="w-10 h-10 border-4 border-brand-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-sm text-neutral-500 font-medium">
                Cargando itinerarios y paradas disponibles desde Supabase...
              </p>
            </div>
          ) : (
            <>
              {/* Galería de Flota (visible al filtrar cooperativa o al pulsar "Ver flota por cooperativa") */}
              {(mostrarGaleriaFlota || Boolean(coopFiltro)) && (
                <GaleriaFlota
                  cooperativas={cooperativas}
                  buses={buses}
                  frecuencias={frecuencias}
                  cooperativaSeleccionadaId={coopFiltro}
                  onSelectCooperativa={handleCoopChange}
                />
              )}

              {/* Contador de resultados filtrados */}
              <div className="flex items-center justify-between px-1">
                <span className="text-xs font-semibold text-neutral-600">
                  {loadingDisponibilidad
                    ? 'Comprobando disponibilidad…'
                    : `${resultadosDisponibles.length} salida${resultadosDisponibles.length === 1 ? '' : 's'} disponible${resultadosDisponibles.length === 1 ? '' : 's'} para ${pasajerosFiltro} pasajero${pasajerosFiltro === 1 ? '' : 's'}`}
                </span>
                <span className="text-xs text-neutral-400">
                  {fechaFiltro}
                </span>
              </div>

              {loadingDisponibilidad ? (
                <div
                  role="status"
                  className="rounded-2xl border border-neutral-200/90 bg-white py-10 text-center text-sm text-neutral-500"
                >
                  Verificando rutas programadas y asientos disponibles…
                </div>
              ) : resultadosDisponibles.length === 0 ? (
                /* ======================================================== */
                /* ESTADO VACÍO ("Sin resultados para este filtro") */
                /* ======================================================== */
                <div className="bg-white p-10 text-center rounded-2xl border border-dashed border-neutral-300 space-y-3">
                  <div className="w-14 h-14 bg-brand-50 text-brand-600 rounded-2xl flex items-center justify-center mx-auto">
                    <IconBus size={24} />
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-neutral-900">
                      Sin resultados para este filtro
                    </h3>
                    <p className="text-sm text-neutral-500 max-w-md mx-auto mt-1">
                      No encontramos itinerarios con {pasajerosFiltro} asiento{pasajerosFiltro === 1 ? '' : 's'} disponible{pasajerosFiltro === 1 ? '' : 's'}. Prueba ajustando el origen, destino o filtros.
                    </p>
                  </div>
                  <div className="pt-1">
                    <Button
                      variant="primary"
                      size="sm"
                      onClick={handleLimpiarFiltros}
                      className="font-semibold"
                    >
                      Limpiar filtros
                    </Button>
                  </div>
                </div>
              ) : (
                /* Franjas horizontales limpias de frecuencias con detalles desplegables (ECU-4 + RFC-005) */
                <div className="flex flex-col gap-3.5">
                  {resultadosDisponibles.map((frec) => {
                    const coop = getCoop(frec.cooperativaId);
                    const paradasFrec = paradas
                      .filter(
                        (p) =>
                          p.frecuenciaId === frec.id &&
                          !sonMismaCiudad(p.ciudad, frec.origen) &&
                          !sonMismaCiudad(p.ciudad, frec.destino)
                      )
                      .sort((a, b) => a.orden - b.orden);
                    const rutaFecha = rutas.find(
                      (r) => r.frecuenciaId === frec.id && r.fecha.split('T')[0] === fechaFiltro
                    );
                    const busAsociado =
                      (rutaFecha?.busId
                        ? buses.find((b) => b.id === rutaFecha.busId && b.activo)
                        : undefined) ||
                      buses.find((b) => b.cooperativaId === frec.cooperativaId && b.activo) ||
                      buses[0];
                    const fotoBus =
                      busAsociado?.fotoUrl || obtenerImagenesFlotaCooperativa(coop)[0]?.src || null;
                    const esDestacada = destacadasIds.includes(frec.id);
                    const expandida = frecuenciaExpandida === frec.id;
                    const esDirecto =
                      !(frec.tipoViaje || '').toLowerCase().includes('parada') && paradasFrec.length === 0;
                    const asientosLibres =
                      disponibilidadPorFrecuencia[frec.id] ?? busAsociado?.capacidad ?? 40;

                    return (
                      <Card
                        key={frec.id}
                        className={`overflow-hidden rounded-2xl bg-white transition-all hover:shadow-md ${
                          esDestacada
                            ? 'border-2 border-amber-400/90 shadow-sm'
                            : 'border border-neutral-200/90 hover:border-neutral-300'
                        }`}
                      >
                        <div className="grid grid-cols-1 lg:grid-cols-2 2xl:grid-cols-[minmax(175px,0.85fr)_minmax(310px,1.8fr)_minmax(140px,0.75fr)_minmax(175px,0.95fr)] divide-y lg:divide-y-0 lg:divide-x divide-neutral-100">
                          <div className="flex min-w-0 items-center gap-3 p-4 lg:flex-col lg:items-start lg:justify-center bg-neutral-50/40">
                            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-brand-700 border border-neutral-200/80">
                              <IconBus size={20} />
                            </div>
                            <div className="w-full min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <p
                                  className="line-clamp-2 break-words text-sm font-bold leading-snug text-neutral-900"
                                  title={coop?.nombre || 'Cooperativa'}
                                >
                                  {coop?.nombre || 'Cooperativa'}
                                </p>
                                {esDestacada && (
                                  <span className="bg-amber-100 text-amber-900 font-bold px-2 py-0.5 rounded-full text-[10px]">
                                    ★ Destacada
                                  </span>
                                )}
                              </div>
                              <p className="mt-0.5 text-xs text-neutral-500">
                                Bus #{busAsociado?.numero || '—'} · {busAsociado?.placa || 'Unidad ANT'}
                              </p>
                            </div>
                          </div>

                          <div className="flex min-w-0 flex-col justify-center gap-2.5 p-4 sm:p-5">
                            <div className="flex min-w-0 items-center justify-between gap-3 sm:gap-4">
                              <div className="min-w-0 shrink-0">
                                <p className="text-lg font-extrabold leading-tight text-neutral-950 tabular-nums whitespace-nowrap sm:text-xl">
                                  {frec.hora.length === 8 && frec.hora.endsWith(':00')
                                    ? frec.hora.slice(0, 5)
                                    : frec.hora}
                                </p>
                                <p
                                  className="mt-0.5 max-w-[96px] truncate text-xs font-semibold text-neutral-700 sm:max-w-[120px] sm:text-sm"
                                  title={frec.origen}
                                >
                                  {frec.origen}
                                </p>
                              </div>
                              <div className="flex min-w-[84px] flex-1 flex-col items-center gap-1 px-1 text-center">
                                <span className="whitespace-nowrap text-[11px] font-medium text-neutral-500">
                                  {mostrarDuracionViaje(frec.duracion)}
                                </span>
                                <div className="relative flex w-full items-center">
                                  <span className="h-1.5 w-1.5 shrink-0 rounded-full border border-brand-600 bg-white" />
                                  <span className="h-px flex-1 bg-neutral-300" />
                                  <IconBus size={15} className="mx-1 shrink-0 text-brand-700" />
                                  <span className="h-px flex-1 bg-neutral-300" />
                                  <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-brand-600" />
                                </div>
                                <span className="whitespace-nowrap text-[10px] text-neutral-500">
                                  {esDirecto
                                    ? 'Directo'
                                    : `${paradasFrec.length} escala${paradasFrec.length === 1 ? '' : 's'}`}
                                </span>
                              </div>
                              <div className="min-w-0 shrink-0 text-right">
                                <p
                                  className="max-w-[96px] truncate text-base font-extrabold leading-tight text-neutral-950 sm:max-w-[120px] sm:text-lg"
                                  title={frec.destino}
                                >
                                  {frec.destino}
                                </p>
                                <p className="mt-0.5 text-[11px] text-neutral-400">Destino</p>
                              </div>
                            </div>
                            {paradasFrec.length > 0 && (
                              <p
                                className="truncate text-[11px] text-neutral-500"
                                title={`Paradas intermedias: ${paradasFrec.map((parada) => parada.ciudad).join(' · ')}`}
                              >
                                <span className="font-semibold text-neutral-600">Paradas:</span>{' '}
                                {paradasFrec.map((parada) => parada.ciudad).join(' · ')}
                              </p>
                            )}
                          </div>

                          <div className="flex flex-row items-center justify-between gap-2 px-4 py-3 lg:flex-col lg:items-start lg:justify-center lg:px-5">
                            <div>
                              <p className="text-[11px] text-neutral-500">Desde</p>
                              <p className="text-2xl font-extrabold tracking-tight text-neutral-950">
                                ${frec.precioBase.toFixed(2)}
                              </p>
                            </div>
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success-700">
                              <span className="h-1.5 w-1.5 rounded-full bg-success-600" />
                              {asientosLibres} libres
                            </span>
                          </div>

                          <div className="flex flex-row items-center gap-2 p-3 lg:flex-col lg:justify-center lg:p-4 bg-neutral-50/40">
                            <Button
                              type="button"
                              variant="primary"
                              className="min-h-10 flex-1 lg:w-full rounded-xl font-bold"
                              onClick={() => handleOpenBooking(frec)}
                            >
                              {esTaquilla ? 'Emitir en taquilla' : 'Seleccionar asientos'}
                            </Button>
                            <button
                              type="button"
                              aria-expanded={expandida}
                              aria-controls={`detalles-bus-${frec.id}`}
                              onClick={() =>
                                setFrecuenciaExpandida((actual) => (actual === frec.id ? null : frec.id))
                              }
                              className="min-h-9 lg:w-full rounded-xl px-3 text-xs font-semibold text-neutral-600 hover:text-brand-700 hover:bg-neutral-100 transition-colors"
                            >
                              {expandida ? 'Ver menos' : 'Ver más · Detalles del bus'}
                            </button>
                          </div>
                        </div>

                        {expandida && (
                          <div
                            id={`detalles-bus-${frec.id}`}
                            className="grid gap-5 border-t border-neutral-200 bg-white p-4 sm:p-6 md:grid-cols-[minmax(220px,0.9fr)_minmax(0,1.6fr)]"
                          >
                            <div className="overflow-hidden rounded-2xl bg-neutral-100">
                              {fotoBus ? (
                                /* eslint-disable-next-line @next/next/no-img-element */
                                <img
                                  src={fotoBus}
                                  alt={`Bus de ${coop?.nombre || 'la cooperativa'}${busAsociado?.placa ? `, placa ${busAsociado.placa}` : ''}`}
                                  className="h-48 w-full object-cover sm:h-56"
                                />
                              ) : (
                                <div className="flex h-48 flex-col items-center justify-center gap-2 text-neutral-500 sm:h-56">
                                  <IconBus size={42} />
                                  <span className="text-xs font-semibold">Foto del bus no disponible</span>
                                </div>
                              )}
                            </div>
                            <div className="space-y-4">
                              <div>
                                <h3 className="text-base font-extrabold text-neutral-950">
                                  Detalles de la unidad
                                </h3>
                                <p className="mt-1 text-xs text-neutral-600">
                                  {coop?.nombre || 'Cooperativa'} · Bus #{busAsociado?.numero || '—'} ·{' '}
                                  {busAsociado?.placa || 'Unidad autorizada'}
                                </p>
                              </div>
                              <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                                {[
                                  ['Chasis', busAsociado?.chasis || busAsociado?.marca || 'No registrado'],
                                  ['Carrocería', busAsociado?.carroceria || 'No registrada'],
                                  ['Capacidad', `${busAsociado?.capacidad ?? '—'} asientos`],
                                  ['Asientos VIP', String(busAsociado?.asientosVIP ?? 0)],
                                ].map(([label, value]) => (
                                  <div key={label} className="rounded-xl bg-neutral-50 p-3 ring-1 ring-neutral-100">
                                    <dt className="text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                                      {label}
                                    </dt>
                                    <dd className="mt-1 text-xs font-bold text-neutral-900">{value}</dd>
                                  </div>
                                ))}
                              </dl>
                              <div>
                                <p className="text-[10px] font-bold uppercase tracking-wide text-neutral-500">
                                  Recorrido y paradas intermedias
                                </p>
                                <div className="mt-2 flex flex-wrap items-center gap-2 text-xs font-semibold text-neutral-700">
                                  <span className="rounded-full bg-brand-50 px-3 py-1.5 text-brand-800">
                                    {frec.origen}
                                  </span>
                                  {paradasFrec.map((parada) => (
                                    <React.Fragment key={parada.id}>
                                      <span aria-hidden="true" className="text-neutral-400">
                                        →
                                      </span>
                                      <span className="rounded-full bg-neutral-100 px-3 py-1.5">
                                        {parada.ciudad}
                                      </span>
                                    </React.Fragment>
                                  ))}
                                  <span aria-hidden="true" className="text-neutral-400">
                                    →
                                  </span>
                                  <span className="rounded-full bg-brand-50 px-3 py-1.5 text-brand-800">
                                    {frec.destino}
                                  </span>
                                </div>
                              </div>
                              <div className="flex flex-wrap items-center gap-2 border-t border-neutral-100 pt-3 text-xs text-neutral-600">
                                <span>
                                  Resolución ANT:{' '}
                                  <strong className="text-neutral-900">
                                    {frec.resolucionANT || 'No registrada'}
                                  </strong>
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>
                                  Descuentos legales ANT del 50% disponibles para pasajeros que califican.
                                </span>
                              </div>
                            </div>
                          </div>
                        )}
                      </Card>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </section>
      </div>
      {/* MODAL DE SELECCIÓN DINÁMICA DE TRAMO Y COMPRA DE BOLETO */}
      {selectedFrecuencia && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-4xl w-full max-h-[92vh] overflow-y-auto shadow-2xl border border-neutral-200">
            {/* Modal Header */}
            <div className="px-6 py-4 bg-white border-b border-neutral-200 flex items-center justify-between sticky top-0 z-10">
              <div>
                <h2 className="text-lg sm:text-xl font-extrabold text-neutral-900">
                  {nombreOrigen} → {nombreDestino}
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  {getCoop(selectedFrecuencia.cooperativaId)?.nombre} · Salida {selectedFrecuencia.hora} · {fechaFiltro}
                </p>
              </div>
              <button
                type="button"
                onClick={handleCloseBooking}
                aria-label="Cerrar modal de reserva"
                className="w-8 h-8 rounded-full bg-neutral-100 hover:bg-neutral-200 text-neutral-600 flex items-center justify-center font-bold text-sm transition-colors"
              >
                ✕
              </button>
            </div>

            {/* Modal Content */}
            <div className="p-6 space-y-6">
              {boletosGenerados.length > 0 ? (
                /* Pantalla de Éxito con Boleto(s) y Código QR (ECU-4 + RFC-009 + Issue #70) */
                <div className="text-center py-6 space-y-6">
                  <div className="w-16 h-16 bg-success-100 text-success-600 rounded-full flex items-center justify-center mx-auto text-3xl font-bold">
                    ✓
                  </div>
                  <div>
                    <h3 className="text-2xl font-black text-neutral-900">
                      {boletosGenerados[0].estado === 'PENDIENTE_APROBACION'
                        ? '¡Reserva y Comprobante Registrados!'
                        : boletosGenerados.length > 1
                          ? `¡${boletosGenerados.length} Boletos Emitidos Exitosamente!`
                          : '¡Boleto Emitido Exitosamente!'}
                    </h3>
                    <p className="text-sm text-neutral-600">
                      {boletosGenerados[0].estado === 'PENDIENTE_APROBACION'
                        ? 'Tu comprobante fue enviado a ventanilla para validación. Una vez aprobado por el personal de oficina podrás descargar el pase de abordar en tu Casillero de Boletos.'
                        : 'Presenta este código QR y tu cédula de identidad original al abordar la unidad.'}
                    </p>
                  </div>

                  <div
                    id="boleto-impresion-taquilla"
                    className={`grid gap-4 mx-auto ${
                      boletosGenerados.length === 1 ? 'max-w-sm grid-cols-1' : 'sm:grid-cols-2'
                    }`}
                  >
                    {boletosGenerados.map((boleto) => (
                      <div
                        key={boleto.id}
                        className="bg-white border-2 border-dashed border-neutral-300 p-5 rounded-2xl shadow-sm text-neutral-800"
                      >
                        <div className="flex justify-between items-center border-b border-neutral-200 pb-2 mb-3">
                          <div className="text-left">
                            <span className="text-[10px] uppercase font-bold text-brand-600 block">
                              Cooperativa de Transportes
                            </span>
                            <h4 className="text-sm font-black text-neutral-900">
                              {getCoop(selectedFrecuencia.cooperativaId)?.nombre || 'Ambato Express'}
                            </h4>
                          </div>
                          <Badge
                            variant={puedeGenerarOMostrarQr(boleto.estado) ? 'success' : 'warning'}
                          >
                            {puedeGenerarOMostrarQr(boleto.estado)
                              ? 'Pase de Abordaje'
                              : 'Pago en Validación'}
                          </Badge>
                        </div>

                        {puedeGenerarOMostrarQr(boleto.estado) ? (
                          <>
                            <div className="flex justify-center mb-3 p-3 bg-white rounded-xl shadow-inner border border-neutral-100">
                              <QRCodeSVG
                                value={boleto.codigoQr || boleto.id}
                                size={170}
                                level="H"
                                includeMargin={true}
                              />
                            </div>
                            <div className="font-mono text-xs font-bold text-brand-800 bg-brand-50 border border-brand-200 py-1 px-2 rounded mb-3">
                              {boleto.codigoQr}
                            </div>
                          </>
                        ) : (
                          <div
                            role="status"
                            className="mb-3 p-4 rounded-xl bg-amber-50 border border-amber-200 text-center space-y-1"
                          >
                            <p className="text-xs font-black text-amber-900">
                              🔒 Código QR bloqueado hasta aprobación de pago
                            </p>
                            <p className="text-[11px] text-amber-800 leading-relaxed">
                              Por seguridad (RFC-009), el código QR y la descarga del pase de abordaje solo se habilitan cuando oficina aprueba tu comprobante de pago.
                            </p>
                          </div>
                        )}
                        <div className="text-left text-xs space-y-1.5 text-neutral-700">
                          <div className="flex justify-between">
                            <strong>Pasajero:</strong>
                            <span className="font-bold text-neutral-900">{boleto.pasajeroNombre}</span>
                          </div>
                          <div className="flex justify-between">
                            <strong>Cédula:</strong>
                            <span>
                              {boleto.pasajeroCedula} (
                              {validarCedulaDetallada(boleto.pasajeroCedula || '').provincia || 'Ecuador'})
                            </span>
                          </div>
                          <div className="flex justify-between items-center">
                            <strong>Tarifa / Beneficio:</strong>{' '}
                            <Badge variant="cooperativa">
                              {boleto.tipoPasajero?.toUpperCase() || 'GENERAL'}
                            </Badge>
                          </div>
                          <div className="flex justify-between">
                            <strong>Asiento:</strong>
                            <span className="font-black text-brand-700 text-sm">#{boleto.asiento}</span>
                          </div>
                          <div className="flex justify-between">
                            <strong>Tramo:</strong>
                            <span>
                              {nombreOrigen} ➔ {nombreDestino}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <strong>Descuento Legal:</strong>
                            <span className="text-success-700">
                              -${(boleto.descuento || 0).toFixed(2)}
                            </span>
                          </div>
                          <div className="flex justify-between border-t border-neutral-200 pt-1.5 text-sm font-bold">
                            <span>Total:</span>
                            <span className="text-brand-900">${boleto.precio.toFixed(2)}</span>
                          </div>
                          <div className="text-[10px] text-neutral-500 pt-1 text-center">
                            Resolución ANT: {selectedFrecuencia.resolucionANT || 'ANT-CERT-2026'} · Válido con Cédula Original
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="flex flex-wrap justify-center gap-3 pt-4">
                    {/* Botón de impresión directa: solo habilitado si el pago está aprobado (RFC-009) */}
                    {boletosGenerados.every((b) => puedeGenerarOMostrarQr(b.estado)) && (
                      <Button
                        variant="primary"
                        onClick={() => window.print()}
                        className="bg-brand-600 hover:bg-brand-700 text-white font-bold flex items-center gap-2"
                      >
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
                        </svg>
                        Imprimir Boleto con QR
                      </Button>
                    )}

                    {esTaquilla ? (
                      <>
                        <Button
                          variant="secondary"
                          onClick={() => {
                            setBoletosGenerados([]);
                            setSelectedSeats([]);
                            setPasajerosForm(sincronizarListaPasajeros([], pasajerosFiltro));
                            setPasajeroActivoIdx(0);
                            setComprobanteUrl('');
                            setComprobanteFile(null);
                            setErrorMsg(null);
                          }}
                          className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold"
                        >
                          + Vender Siguiente Boleto
                        </Button>
                        <Link href="/oficina">
                          <Button variant="outline">Ir a Ventanilla (Oficina)</Button>
                        </Link>
                      </>
                    ) : (
                      <Link href="/pasajero">
                        <Button variant="primary">Ir a Mi Casillero de Boletos</Button>
                      </Link>
                    )}

                    <Button variant="outline" onClick={handleCloseBooking}>
                      Cerrar
                    </Button>
                  </div>
                </div>
              ) : (
                /* Flujo de Compra: Selección de Tramo + Mapa + Formulario */
                <div className="space-y-5">
                  {/* Selector Dinámico de Paradas Intermedias (compacto si es directo) */}
                  {secuenciaParadas.length > 2 ? (
                    <div className="bg-neutral-50 p-4 rounded-2xl border border-neutral-200/90 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-xs font-bold text-neutral-800">
                          1. Tramo de viaje (paradas intermedias)
                        </h3>
                        {calculoTramo && (
                          <span className="text-xs font-bold text-brand-700">
                            ${calculoTramo.precioCalculadoTramo.toFixed(2)} ({calculoTramo.porcentajeRecorrido}%)
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label
                            htmlFor="modal-origen"
                            className="block text-[11px] font-medium text-neutral-600 mb-1"
                          >
                            Abordaje
                          </label>
                          <select
                            id="modal-origen"
                            value={selectedOrigenId}
                            onChange={(e) => handleCambioOrigen(e.target.value)}
                            className="w-full text-sm border border-neutral-200 rounded-xl px-3 py-2 bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-100 font-medium"
                          >
                            {secuenciaParadas.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.tipo === 'origen'
                                  ? `${p.ciudad} (Origen)`
                                  : p.tipo === 'destino'
                                    ? `${p.ciudad} (Destino)`
                                    : `${p.ciudad} (Escala #${p.orden})`}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label
                            htmlFor="modal-destino"
                            className="block text-[11px] font-medium text-neutral-600 mb-1"
                          >
                            Desembarque
                          </label>
                          <select
                            id="modal-destino"
                            value={selectedDestinoId}
                            onChange={(e) => handleCambioDestino(e.target.value)}
                            className="w-full text-sm border border-neutral-200 rounded-xl px-3 py-2 bg-white focus:border-brand-500 focus:ring-2 focus:ring-brand-100 font-medium"
                          >
                            {secuenciaParadas.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.tipo === 'origen'
                                  ? `${p.ciudad} (Origen)`
                                  : p.tipo === 'destino'
                                    ? `${p.ciudad} (Destino)`
                                    : `${p.ciudad} (Escala #${p.orden})`}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>

                      {errorTramo && (
                        <div className="p-2.5 bg-brand-50 text-brand-800 text-xs rounded-xl border border-brand-200 font-medium">
                          {errorTramo}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-neutral-50 px-4 py-2.5 rounded-xl border border-neutral-200/80 text-xs">
                      <span className="text-neutral-600">
                        Ruta directa: <strong className="text-neutral-900">{nombreOrigen} → {nombreDestino}</strong>
                      </span>
                      <span className="font-bold text-brand-700">
                        Tarifa base ANT: ${precioBaseTramo.toFixed(2)}
                      </span>
                    </div>
                  )}

                  {/* Cuerpo: Mapa de Asientos por Tramo + Formulario con Cédula y Descuento ANT */}
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 lg:gap-8">
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <h3 className="text-sm font-bold text-neutral-900">
                          Elige {pasajerosFiltro} asiento{pasajerosFiltro === 1 ? '' : 's'}
                        </h3>
                        <span className="text-xs text-neutral-500">
                          Bus {selectedBus?.placa || 'Asignado'}
                        </span>
                      </div>
                      {selectedSeats.length > 0 && reservaInicioMs !== null && boletosGenerados.length === 0 && (
                        <div className="mb-3 px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-between text-xs text-amber-900">
                          <span className="font-medium">
                            ⏱ Reserva temporal ({selectedSeats.map((s) => `#${s}`).join(', ')})
                          </span>
                          <span className="font-mono font-bold text-amber-950">
                            {formatearTemporizadorMMSS(segundosRestantes)}
                          </span>
                        </div>
                      )}
                      {avisoExpiracion && (
                        <div className="mb-3 px-3 py-2 rounded-xl bg-red-50 border border-red-200 text-xs font-medium text-red-800">
                          {avisoExpiracion}
                        </div>
                      )}
                      <SeatSelector
                        bus={selectedBus}
                        plantillas={plantillasBus}
                        capacidad={selectedBus?.capacidad || 40}
                        asientosVIP={selectedBus ? selectedBus.asientosVIP : 8}
                        asientosVIPNumeros={selectedBus?.asientosVIPNumeros ?? null}
                        asientosOcupados={occupiedSeats}
                        maxSeleccionables={pasajerosFiltro}
                        seleccionados={selectedSeats}
                        onChange={setSelectedSeats}
                      />
                    </div>
                    <div className="flex flex-col justify-between">
                      {!authUserId ? (
                        <div className="bg-neutral-50 border border-neutral-200 rounded-2xl p-6 space-y-5 flex flex-col justify-between h-full">
                          <div className="space-y-3">
                            <span className="inline-block text-[11px] font-semibold text-brand-700 bg-brand-50 px-2.5 py-0.5 rounded-full">
                              Cuenta requerida para comprar
                            </span>
                            <h3 className="text-lg font-bold text-neutral-900 leading-snug">
                              Inicia sesión para emitir tu boleto
                            </h3>
                            <p className="text-xs text-neutral-600 leading-relaxed">
                              Puedes consultar libremente horarios, tarifas y asientos disponibles. Para emitir el boleto a tu nombre y cédula, ingresa con tu cuenta.
                            </p>

                            <div className="bg-white p-4 rounded-xl border border-neutral-200/80 space-y-1.5 text-xs text-neutral-700">
                              <div className="flex justify-between">
                                <span>Tramo:</span>
                                <span className="font-semibold text-neutral-900">
                                  {nombreOrigen} → {nombreDestino}
                                </span>
                              </div>
                              <div className="flex justify-between">
                                <span>Asientos:</span>
                                <span className="font-semibold text-neutral-900">
                                  {selectedSeats.length
                                    ? selectedSeats
                                        .map(
                                          (seat) =>
                                            `#${seat}${selectedBus?.asientosVIPNumeros?.includes(seat) ? ' VIP' : ''}`
                                        )
                                        .join(', ')
                                    : `Selecciona ${pasajerosFiltro}`}
                                </span>
                              </div>
                              <div className="flex justify-between text-sm font-bold text-neutral-900 border-t border-neutral-100 pt-2 mt-1">
                                <span>Total estimado:</span>
                                <span className="text-brand-700">
                                  ${(selectedSeats.length > 0 ? totalCompra : desgloseTarifa.totalConVip * pasajerosFiltro).toFixed(2)} USD
                                </span>
                              </div>
                            </div>
                          </div>

                          <div className="space-y-2 pt-2">
                            <Link
                              href={`/login?redirectTo=${encodeURIComponent(pathname)}`}
                              className="block w-full"
                            >
                              <Button variant="primary" size="lg" className="w-full font-bold">
                                Iniciar Sesión / Crear Cuenta
                              </Button>
                            </Link>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={handleCloseBooking}
                              className="w-full"
                            >
                              Seguir consultando
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <form onSubmit={handleConfirmPurchase} className="space-y-4">
                          <div className="flex flex-wrap items-start justify-between gap-2">
                            <div>
                              <h3 className="text-sm font-bold text-neutral-900">
                                {pasajerosFiltro > 1
                                  ? `Datos de pasajeros (${pasajerosCompletosCount}/${pasajerosFiltro})`
                                  : 'Datos del pasajero y pago'}
                              </h3>
                              {requiereGrupoIndividual ? (
                                <p className="text-xs text-neutral-500 mt-0.5">
                                  Grupo de {pasajerosFiltro} pasajeros: completa los datos de cada persona para calcular su tarifa individual.
                                </p>
                              ) : pasajerosFiltro > 1 ? (
                                <p className="text-xs text-neutral-500 mt-0.5">
                                  Puedes ingresar datos individuales por pasajero para aplicar descuentos ANT en cada boleto.
                                </p>
                              ) : null}
                            </div>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {perfilCuenta && !usandoDatosCuentaActual && (
                                <button
                                  type="button"
                                  onClick={handleUsarDatosCuenta}
                                  className="rounded-lg border border-brand-200 bg-brand-50 px-2.5 py-1 text-[11px] font-semibold text-brand-700 hover:bg-brand-100 transition-colors"
                                >
                                  Usar datos de mi cuenta
                                </button>
                              )}
                              {tieneDatosPasajero(pasajeroActual) && (
                                <button
                                  type="button"
                                  onClick={handleLimpiarDatosPasajero}
                                  className="rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-neutral-600 hover:border-neutral-300 hover:bg-neutral-50 transition-colors"
                                >
                                  {usandoDatosCuentaActual ? 'Quitar datos de cuenta (otra persona)' : 'Limpiar datos'}
                                </button>
                              )}
                            </div>
                          </div>

                          {/* Selector compacto por pasajero (visible para múltiples pasajeros, obligatorio para 3+) */}
                          {pasajerosFiltro >= 2 && (
                            <div
                              role="tablist"
                              aria-label="Pasajeros de la reserva"
                              className="flex flex-wrap gap-1.5 rounded-xl bg-neutral-100/90 p-1 border border-neutral-200/80"
                            >
                              {Array.from({ length: pasajerosFiltro }, (_, idx) => {
                                const datosP = pasajerosForm[idx];
                                const completo = esPasajeroCompleto(datosP);
                                const asientoAsignado = selectedSeats[idx];
                                const activo = pasajeroActivoIdx === idx;
                                return (
                                  <button
                                    key={`tab-pasajero-${idx}`}
                                    type="button"
                                    role="tab"
                                    aria-selected={activo}
                                    onClick={() => {
                                      setPasajeroActivoIdx(idx);
                                      setErrorMsg(null);
                                    }}
                                    className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-all ${
                                      activo
                                        ? 'bg-white text-neutral-900 shadow-xs'
                                        : 'text-neutral-600 hover:text-neutral-900'
                                    }`}
                                  >
                                    <span>Pasajero {idx + 1}</span>
                                    {asientoAsignado !== undefined && (
                                      <span className="text-[10px] font-mono text-neutral-500">
                                        #{asientoAsignado}
                                      </span>
                                    )}
                                    <span
                                      aria-hidden="true"
                                      className={`h-1.5 w-1.5 rounded-full ${
                                        completo
                                          ? 'bg-success-600'
                                          : requiereGrupoIndividual || idx === 0
                                            ? 'bg-amber-400'
                                            : 'bg-neutral-300'
                                      }`}
                                    />
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          {errorMsg && (
                            <div className="p-3 bg-brand-50 text-brand-700 text-xs rounded-xl border border-brand-200 font-medium">
                              {errorMsg}
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
                            <div className="min-w-0">
                              <label
                                htmlFor="pasajero-nombre"
                                className="block truncate text-xs font-medium text-neutral-600 mb-1"
                              >
                                Nombres y apellidos
                              </label>
                              <input
                                type="text"
                                id="pasajero-nombre"
                                required={pasajeroActivoIdx === 0 || requiereGrupoIndividual}
                                value={pasajeroActual.nombre}
                                onChange={(e) => actualizarPasajeroActivo({ nombre: e.target.value })}
                                placeholder="Ej: Andrés Toasa"
                                className="h-10 w-full text-sm border border-neutral-200 rounded-xl px-3 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
                              />
                            </div>

                            <div className="min-w-0">
                              <label
                                htmlFor="pasajero-cedula"
                                className="block truncate text-xs font-medium text-neutral-600 mb-1"
                              >
                                Cédula ecuatoriana
                              </label>
                              <input
                                type="text"
                                id="pasajero-cedula"
                                required={pasajeroActivoIdx === 0 || requiereGrupoIndividual}
                                maxLength={10}
                                value={pasajeroActual.cedula}
                                onChange={(e) => handleCedulaChange(e.target.value)}
                                placeholder="Ej: 1804567897"
                                className={`h-10 w-full text-sm border rounded-xl px-3 font-mono tracking-wider focus:ring-2 ${
                                  cedulaInfoActual?.valida
                                    ? 'border-success-500 bg-success-50/30 focus:ring-success-100'
                                    : cedulaInfoActual && !cedulaInfoActual.valida
                                      ? 'border-brand-400 bg-brand-50/30 focus:ring-brand-100'
                                      : 'border-neutral-200 focus:border-brand-500 focus:ring-brand-100'
                                }`}
                              />
                            </div>
                          </div>

                          {cedulaInfoActual && (
                            <p
                              className={`text-xs font-medium -mt-2 ${
                                cedulaInfoActual.valida ? 'text-success-700' : 'text-brand-600'
                              }`}
                            >
                              {cedulaInfoActual.valida
                                ? `✔ Cédula válida (${cedulaInfoActual.provincia})`
                                : `✖ ${cedulaInfoActual.mensaje}`}
                            </p>
                          )}

                          {/* Sección colapsable de Tarifa Preferencial ANT (Edad y Discapacidad por pasajero) */}
                          <div className="rounded-xl border border-neutral-200/90 bg-neutral-50/60 overflow-hidden">
                            <button
                              type="button"
                              onClick={() => setMostrarDescuentoAnt((prev) => !prev)}
                              aria-expanded={
                                mostrarDescuentoAnt ||
                                Boolean(pasajeroActual.fechaNacimiento) ||
                                pasajeroActual.esDiscapacitado
                              }
                              className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs font-semibold text-neutral-700 hover:bg-neutral-100/70 transition-colors"
                            >
                              <span>
                                Tarifa preferencial ANT 50%{pasajerosFiltro > 1 ? ` · Pasajero ${pasajeroActivoIdx + 1}` : ''}
                              </span>
                              <span className="text-neutral-400 text-sm leading-none">
                                {mostrarDescuentoAnt ||
                                Boolean(pasajeroActual.fechaNacimiento) ||
                                pasajeroActual.esDiscapacitado
                                  ? '−'
                                  : '+'}
                              </span>
                            </button>

                            {(mostrarDescuentoAnt ||
                              Boolean(pasajeroActual.fechaNacimiento) ||
                              pasajeroActual.esDiscapacitado) && (
                              <div className="px-3.5 pb-3.5 pt-2 border-t border-neutral-200/80 space-y-3 bg-white">
                                <div>
                                  <label
                                    htmlFor="pasajero-fecha-nac"
                                    className="block text-[11px] font-medium text-neutral-600 mb-1"
                                  >
                                    Fecha de nacimiento (descuento automático ANT)
                                  </label>
                                  <input
                                    type="date"
                                    id="pasajero-fecha-nac"
                                    value={pasajeroActual.fechaNacimiento}
                                    onChange={(e) =>
                                      actualizarPasajeroActivo({ fechaNacimiento: e.target.value })
                                    }
                                    className="w-full text-xs border border-neutral-200 rounded-lg px-3 py-2 bg-neutral-50 focus:bg-white focus:border-brand-500"
                                  />
                                  {edadCalculada !== null && edadCalculada >= 0 && (
                                    <p className="mt-1 text-[11px] font-medium text-neutral-600">
                                      {edadCalculada < 18
                                        ? `Menor de edad (${edadCalculada} años) · 50% de descuento ANT`
                                        : edadCalculada >= 65
                                          ? `Adulto mayor (${edadCalculada} años) · 50% de descuento ANT`
                                          : `Adulto (${edadCalculada} años) · Tarifa general`}
                                    </p>
                                  )}
                                </div>

                                <div className="space-y-2">
                                  <label className="flex items-center gap-2 cursor-pointer text-xs font-medium text-neutral-800">
                                    <input
                                      type="checkbox"
                                      checked={pasajeroActual.esDiscapacitado}
                                      onChange={(e) =>
                                        actualizarPasajeroActivo({ esDiscapacitado: e.target.checked })
                                      }
                                      className="rounded text-brand-600 focus:ring-brand-500 w-4 h-4"
                                    />
                                    <span>Persona con discapacidad (mínimo 30%)</span>
                                  </label>

                                  {pasajeroActual.esDiscapacitado && (
                                    <div className="grid grid-cols-2 gap-2 pt-1 items-end">
                                      <div className="min-w-0">
                                        <label
                                          htmlFor="pasajero-discapacidad-pct"
                                          className="block truncate text-[11px] font-medium text-neutral-600 mb-1"
                                        >
                                          % Discapacidad
                                        </label>
                                        <input
                                          type="number"
                                          id="pasajero-discapacidad-pct"
                                          min={30}
                                          max={100}
                                          value={pasajeroActual.porcentajeDiscapacidad}
                                          onChange={(e) =>
                                            actualizarPasajeroActivo({
                                              porcentajeDiscapacidad: Number(e.target.value),
                                            })
                                          }
                                          className="h-9 w-full text-xs border border-neutral-200 rounded-lg px-2.5 bg-white"
                                        />
                                      </div>
                                      <div className="min-w-0">
                                        <label
                                          htmlFor="pasajero-conadis"
                                          className="block truncate text-[11px] font-medium text-neutral-600 mb-1"
                                        >
                                          N° Carnet CONADIS
                                        </label>
                                        <input
                                          type="text"
                                          id="pasajero-conadis"
                                          placeholder="Ej: CONADIS-0456"
                                          value={pasajeroActual.carnetConadis}
                                          onChange={(e) =>
                                            actualizarPasajeroActivo({ carnetConadis: e.target.value })
                                          }
                                          className="h-9 w-full text-xs border border-neutral-200 rounded-lg px-2.5 bg-white"
                                        />
                                      </div>
                                    </div>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>

                          {pasajerosFiltro >= 2 && pasajeroActivoIdx < pasajerosFiltro - 1 && (
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => setPasajeroActivoIdx((idx) => Math.min(pasajerosFiltro - 1, idx + 1))}
                                className="text-xs font-semibold text-brand-700 hover:text-brand-800 hover:underline"
                              >
                                Siguiente: Pasajero {pasajeroActivoIdx + 2} →
                              </button>
                            </div>
                          )}

                          {/* Método de Pago */}
                          <div>
                            <label className="block text-xs font-medium text-neutral-600 mb-1.5">
                              Método de pago
                            </label>
                            <div className={`grid gap-2 ${opcionesMetodoPago.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
                              {opcionesMetodoPago.map((opcion) => (
                                <button
                                  key={opcion.value}
                                  type="button"
                                  onClick={() => {
                                    setMetodoPago(opcion.value);
                                    if (opcion.value === 'efectivo' || opcion.value === 'tarjeta') {
                                      setComprobanteFile(null);
                                      setComprobanteUrl('');
                                    }
                                  }}
                                  className={`py-2 px-2.5 text-xs font-semibold rounded-xl border transition-all ${
                                    metodoPago === opcion.value
                                      ? 'bg-brand-600 text-white border-brand-600 shadow-xs'
                                      : 'bg-white text-neutral-700 border-neutral-200 hover:bg-neutral-50'
                                  }`}
                                >
                                  {opcion.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          {metodoPago === 'tarjeta' && (
                            <div className="p-3.5 bg-neutral-50 rounded-xl border border-neutral-200 space-y-2.5 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-neutral-900">
                                  Pago con Tarjeta de Débito o Crédito
                                </span>
                                <span className="text-[10px] font-bold text-brand-700 bg-brand-50 px-2 py-0.5 rounded border border-brand-200">
                                  Aprobación inmediata
                                </span>
                              </div>

                              <div>
                                <label
                                  htmlFor="card-number"
                                  className="block text-[11px] font-semibold text-neutral-600 mb-1"
                                >
                                  Número de tarjeta
                                </label>
                                <input
                                  id="card-number"
                                  type="text"
                                  inputMode="numeric"
                                  maxLength={19}
                                  placeholder="4532 •••• •••• ••••"
                                  value={cardNumber}
                                  onChange={(e) => {
                                    const digits = e.target.value.replace(/\D/g, '').slice(0, 16);
                                    const formatted = digits.replace(/(\d{4})(?=\d)/g, '$1 ');
                                    setCardNumber(formatted);
                                  }}
                                  className="h-9 w-full text-xs border border-neutral-300 rounded-lg px-2.5 bg-white font-mono tracking-wider focus:ring-2 focus:ring-brand-500"
                                />
                              </div>

                              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 items-end">
                                <div className="min-w-0 sm:col-span-1">
                                  <label
                                    htmlFor="card-holder"
                                    className="block truncate text-[11px] font-semibold text-neutral-600 mb-1"
                                  >
                                    Titular
                                  </label>
                                  <input
                                    id="card-holder"
                                    type="text"
                                    placeholder="Nombre en tarjeta"
                                    value={cardHolder}
                                    onChange={(e) => setCardHolder(e.target.value)}
                                    className="h-9 w-full text-xs border border-neutral-300 rounded-lg px-2.5 bg-white focus:ring-2 focus:ring-brand-500"
                                  />
                                </div>

                                <div className="min-w-0">
                                  <label
                                    htmlFor="card-expiry"
                                    className="block truncate text-[11px] font-semibold text-neutral-600 mb-1"
                                  >
                                    Vencimiento (MM/AA)
                                  </label>
                                  <input
                                    id="card-expiry"
                                    type="text"
                                    inputMode="numeric"
                                    maxLength={5}
                                    placeholder="08/28"
                                    value={cardExpiry}
                                    onChange={(e) => {
                                      const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                                      const formatted =
                                        digits.length >= 3
                                          ? `${digits.slice(0, 2)}/${digits.slice(2)}`
                                          : digits;
                                      setCardExpiry(formatted);
                                    }}
                                    className="h-9 w-full text-xs border border-neutral-300 rounded-lg px-2.5 bg-white font-mono focus:ring-2 focus:ring-brand-500"
                                  />
                                </div>

                                <div className="min-w-0">
                                  <label
                                    htmlFor="card-cvv"
                                    className="block truncate text-[11px] font-semibold text-neutral-600 mb-1"
                                  >
                                    CVV
                                  </label>
                                  <input
                                    id="card-cvv"
                                    type="password"
                                    inputMode="numeric"
                                    maxLength={4}
                                    placeholder="123"
                                    value={cardCvv}
                                    onChange={(e) =>
                                      setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))
                                    }
                                    className="h-9 w-full text-xs border border-neutral-300 rounded-lg px-2.5 bg-white font-mono focus:ring-2 focus:ring-brand-500"
                                  />
                                </div>
                              </div>
                            </div>
                          )}

                          {(metodoPago === 'deposito' || metodoPago === 'transferencia') && (
                            <div className="p-3.5 bg-neutral-50 rounded-xl border border-neutral-200 text-xs text-neutral-800 space-y-2.5">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-neutral-900">
                                  Comprobante de {metodoPago === 'deposito' ? 'depósito' : 'transferencia'} bancario
                                </span>
                                <span className="text-[10px] font-bold text-warning-800 bg-warning-50 px-2 py-0.5 rounded border border-warning-200">
                                  Validación en ventanilla
                                </span>
                              </div>

                              <div className="bg-white p-2.5 rounded-lg border border-neutral-200 space-y-0.5 text-[11px] text-neutral-700">
                                <p>
                                  <strong>Banco Pichincha</strong> · Cta. Corriente:{' '}
                                  <span className="font-mono font-bold">2100456789</span>
                                </p>
                                <p>
                                  <strong>Beneficiario:</strong>{' '}
                                  {getCoop(selectedFrecuencia.cooperativaId)?.nombre ||
                                    'Cooperativa de Transportes'}{' '}
                                  (RUC: {getCoop(selectedFrecuencia.cooperativaId)?.ruc || '1890001234001'})
                                </p>
                              </div>

                              {esTaquilla ? (
                                <div className="bg-success-50 p-3 rounded-lg border border-success-200 text-xs text-success-800 flex items-start gap-2">
                                  <span className="text-base leading-none">✔</span>
                                  <div>
                                    <strong className="block text-success-900 font-bold">Verificación Inmediata en Ventanilla</strong>
                                    <span className="text-[11px] text-success-700">
                                      El oficinista comprueba la transferencia en caja al instante. No es necesario subir comprobante y el número de referencia es opcional.
                                    </span>
                                  </div>
                                </div>
                              ) : (
                                <div>
                                  <label
                                    htmlFor="comprobante-file-modal"
                                    className="block text-[11px] font-bold text-neutral-800 mb-1"
                                  >
                                    Subir comprobante de {metodoPago === 'deposito' ? 'depósito' : 'transferencia'} (PDF, PNG o JPG)
                                  </label>
                                  <input
                                    id="comprobante-file-modal"
                                    type="file"
                                    accept=".pdf, .png, .jpg, .jpeg"
                                    onChange={(e) => {
                                      const f = e.target.files?.[0] || null;
                                      setComprobanteFile(f);
                                    }}
                                    className="block w-full text-xs text-neutral-600 file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-brand-600 file:text-white hover:file:bg-brand-700 cursor-pointer bg-white border border-neutral-300 rounded-lg p-1"
                                  />
                                  {comprobanteFile && (
                                    <p className="text-[11px] text-success-700 font-semibold mt-1">
                                      ✔ Archivo adjunto: {comprobanteFile.name} (
                                      {(comprobanteFile.size / 1024).toFixed(1)} KB)
                                    </p>
                                  )}
                                </div>
                              )}

                              <div>
                                <label
                                  htmlFor="comprobante-num-modal"
                                  className="block text-[11px] font-semibold text-neutral-600 mb-0.5"
                                >
                                  {esTaquilla
                                    ? 'Número de comprobante / referencia (opcional en taquilla)'
                                    : 'Número de comprobante / referencia (opcional si subes el archivo)'}
                                </label>
                                <input
                                  id="comprobante-num-modal"
                                  type="text"
                                  placeholder={esTaquilla ? 'Opcional (ej: Ref #123456 o en blanco)' : 'Ej: Comprobante #00458912'}
                                  value={comprobanteUrl}
                                  onChange={(e) => setComprobanteUrl(e.target.value)}
                                  className="w-full text-xs border border-neutral-300 rounded-lg px-2.5 py-1.5 bg-white focus:ring-2 focus:ring-brand-500"
                                />
                              </div>
                            </div>
                          )}

                          {/* Desglose de Pago Dinámico por Tramo, Asiento y Pasajero */}
                          <div className="bg-neutral-50 p-4 rounded-xl border border-neutral-200/90 space-y-2 text-xs text-neutral-700">
                            <div className="flex justify-between">
                              <span>Tarifa base tramo ({nombreOrigen} → {nombreDestino}):</span>
                              <span className="font-semibold text-neutral-900">
                                ${precioBaseTramo.toFixed(2)}
                              </span>
                            </div>

                            {cotizacionReserva.items.length > 1 ? (
                              <div className="space-y-1 border-t border-neutral-200/70 pt-2">
                                {cotizacionReserva.items.map((item) => {
                                  const nombreCorto =
                                    item.pasajero.nombre.trim().split(' ').slice(0, 2).join(' ') ||
                                    `Pasajero ${item.indice + 1}`;
                                  const etiquetaTarifa =
                                    item.tarifa.tipoBeneficiario === 'general'
                                      ? 'General'
                                      : `${item.tarifa.tipoBeneficiario.replace('_', ' ')} (-50%)`;
                                  return (
                                    <div
                                      key={`resumen-item-${item.indice}`}
                                      className="flex items-center justify-between gap-2 text-[11px]"
                                    >
                                      <span className="truncate text-neutral-600">
                                        <strong className="text-neutral-800">
                                          {item.asiento !== null ? `#${item.asiento}` : `P${item.indice + 1}`}
                                          {item.esVip ? ' VIP' : ''}
                                        </strong>{' '}
                                        · {nombreCorto} ({etiquetaTarifa})
                                      </span>
                                      <span className="font-semibold text-neutral-900 shrink-0">
                                        ${item.tarifa.totalConVip.toFixed(2)}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="flex justify-between">
                                <span>Asiento:</span>
                                <span className="font-semibold text-neutral-900">
                                  {selectedSeats.length
                                    ? `#${selectedSeats[0]}${selectedBus?.asientosVIPNumeros?.includes(selectedSeats[0]) ? ' (VIP)' : ''}`
                                    : 'Selecciona 1 asiento'}
                                </span>
                              </div>
                            )}

                            {totalRecargoVip > 0 && (
                              <div className="flex justify-between text-accent-700">
                                <span>Recargo servicio VIP (+25%):</span>
                                <span>+${totalRecargoVip.toFixed(2)}</span>
                              </div>
                            )}
                            {totalDescuento > 0 && (
                              <div className="flex justify-between text-success-700 font-semibold bg-success-50 px-2.5 py-1 rounded-lg border border-success-200">
                                <span>Descuento legal ANT (50%):</span>
                                <span>-${totalDescuento.toFixed(2)}</span>
                              </div>
                            )}
                            <div className="flex justify-between text-sm font-extrabold text-neutral-900 border-t border-neutral-200 pt-2">
                              <span>Total a pagar:</span>
                              <span className="text-brand-700 text-base">${totalCompra.toFixed(2)}</span>
                            </div>
                            <div className="text-[10px] text-neutral-500">
                              {desgloseTarifa.justificacionLegal}
                            </div>
                          </div>

                          {metodoPago === 'efectivo' && (
                            <div className="p-3.5 bg-emerald-50 rounded-xl border border-emerald-200 text-xs text-emerald-900 space-y-1">
                              <div className="flex items-center justify-between">
                                <span className="font-bold">Cobro en Efectivo en Ventanilla</span>
                                <Badge variant="success">Emisión Inmediata</Badge>
                              </div>
                              <p className="text-[11px] text-emerald-800">
                                El cobro se realiza directamente en taquilla. Al emitir, el boleto pasa automáticamente a estado <strong>COMPLETADO (Aprobado)</strong> con su código QR listo para imprimir.
                              </p>
                            </div>
                          )}

                          <Button
                            type="submit"
                            variant="primary"
                            disabled={
                              submitting ||
                              selectedSeats.length !== pasajerosFiltro ||
                              !!errorTramo ||
                              loadingTramo ||
                              (pasajeroActual.cedula.trim().replace(/-/g, '').length === 10 &&
                                !cedulaInfoActual?.valida)
                            }
                            className="w-full py-3 text-base font-bold shadow-lg shadow-brand-700/20"
                          >
                            {submitting
                              ? 'Emitiendo Boletos...'
                              : `Confirmar ${pasajerosFiltro} boleto${pasajerosFiltro === 1 ? '' : 's'} ($${totalCompra.toFixed(2)})`}
                          </Button>
                        </form>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function BusquedaLoadingFallback() {
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 text-center">
      <div className="w-10 h-10 border-4 border-brand-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
      <p className="text-sm text-neutral-500 font-medium">Cargando frecuencias disponibles...</p>
    </div>
  );
}

export default function BusquedaPage() {
  return (
    <Suspense fallback={<BusquedaLoadingFallback />}>
      <BusquedaContent />
    </Suspense>
  );
}
