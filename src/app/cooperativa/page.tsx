'use client';

import React, { useState, useEffect } from 'react';
import { createClient } from '@/lib/supabase/client';
import { PerfilCooperativa } from './PerfilCooperativa';
import { dataService, parsearDuracionAMinutos } from '@/lib/services/dataService';
import { mostrarDuracionViaje } from '@/modules/busqueda';
import {
  generarHojaRutaPorGrupo,
  reemplazarBusEnHojaRuta,
  editarDetallesAsignacionHojaRuta,
  validarDeficitGrupo,
  construirMatrizHojaRuta,
  actualizarCeldaMatrizHojaRuta,
  validarDescansoCicloHoja,
} from '@/lib/services/hojasRutaService';
import type {
  CooperativaRow,
  BusRow,
  FrecuenciaRow,
  RutaRow,
  ParadaFrecuenciaRow,
  UsuarioRow,
  ResumenSuscripcionCoop,
  GrupoBusRow,
  HojaRutaGrupo,
  ValidacionDeficitGrupo,
} from '@/lib/types';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { IconBus, IconMapPin, IconClock, IconUsers } from '@/components/ui/Icons';
import BusCreationWizard from '@/components/bus/BusCreationWizard';
import ParadasFrecuenciaModal from '@/components/bus/ParadasFrecuenciaModal';

export default function CooperativaPage() {
  const [activeTab, setActiveTab] = useState<'grupos' | 'buses' | 'frecuencias' | 'rutas' | 'hojas_ruta' | 'perfil'>('buses');
  const [cooperativas, setCooperativas] = useState<CooperativaRow[]>([]);
  const [selectedCoopId, setSelectedCoopId] = useState<string>('');
  const [buses, setBuses] = useState<BusRow[]>([]);
  const [frecuencias, setFrecuencias] = useState<FrecuenciaRow[]>([]);
  const [paradas, setParadas] = useState<ParadaFrecuenciaRow[]>([]);
  const [rutas, setRutas] = useState<RutaRow[]>([]);
  const [usuarios, setUsuarios] = useState<UsuarioRow[]>([]);
  const [resumenPlan, setResumenPlan] = useState<ResumenSuscripcionCoop | null>(null);
  const [planMensaje, setPlanMensaje] = useState<{ tipo: 'ok' | 'err'; msg: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorAcceso, setErrorAcceso] = useState<string | null>(null);
  const [accesoGlobal, setAccesoGlobal] = useState(false);

  // ECU-1: Grupos de Buses y Hojas de Ruta controladas
  const [grupos, setGrupos] = useState<GrupoBusRow[]>([]);
  const [selectedGrupoId, setSelectedGrupoId] = useState<string>('');
  const [grupoNombre, setGrupoNombre] = useState('');
  const [grupoDescripcion, setGrupoDescripcion] = useState('');
  const [editingGrupoId, setEditingGrupoId] = useState<string | null>(null);
  const [grupoMensaje, setGrupoMensaje] = useState<string | null>(null);

  const [fechaInicioGrupo, setFechaInicioGrupo] = useState<string>(new Date().toISOString().split('T')[0]);
  const [diasCicloGrupo, setDiasCicloGrupo] = useState<number>(5);
  const [vistaHoja, setVistaHoja] = useState<'matriz' | 'tablero' | 'tabla'>('matriz');
  const [hojaGrupo, setHojaGrupo] = useState<HojaRutaGrupo | null>(null);
  const [hojasGuardadas, setHojasGuardadas] = useState<HojaRutaGrupo[]>([]);
  const [cargandoHojas, setCargandoHojas] = useState(false);
  const [guardandoHoja, setGuardandoHoja] = useState(false);
  const [hojaDirty, setHojaDirty] = useState(false);
  const [alertasDescansoAnt, setAlertasDescansoAnt] = useState<string[]>([]);
  const [celdaEditando, setCeldaEditando] = useState<{
    diaFecha: string;
    diaEtiqueta: string;
    busId: string;
    busNumero: number;
    placa: string;
    frecuenciaIdActual: string | null;
  } | null>(null);
  const [validacionGrupo, setValidacionGrupo] = useState<ValidacionDeficitGrupo | null>(null);
  const [aprobandoHoja, setAprobandoHoja] = useState(false);
  const [syncMensaje, setSyncMensaje] = useState<string | null>(null);

  const [showBusModal, setShowBusModal] = useState(false);
  const [busModalKey, setBusModalKey] = useState<number>(Date.now());
  const [showFrecModal, setShowFrecModal] = useState(false);
  const [showRutaModal, setShowRutaModal] = useState(false);

  // Estados de gestión de flota y paradas (ECU-3 / #67)
  const [busToEdit, setBusToEdit] = useState<BusRow | null>(null);
  const [frecuenciaParaParadas, setFrecuenciaParaParadas] = useState<FrecuenciaRow | null>(null);
  const [warningModal, setWarningModal] = useState<{
    titulo: string;
    mensaje: string;
    onConfirm: () => void;
  } | null>(null);

  const [frecOrigen, setFrecOrigen] = useState('');
  const [frecDestino, setFrecDestino] = useState('');
  const [frecHora, setFrecHora] = useState('07:00');
  const [frecResolucion, setFrecResolucion] = useState('');
  const [frecDuracion, setFrecDuracion] = useState('2h 30m');
  const [frecPrecio, setFrecPrecio] = useState(5.0);
  const [frecGrupoId, setFrecGrupoId] = useState('');
  const [frecError, setFrecError] = useState<string | null>(null);
  const [savingFrec, setSavingFrec] = useState(false);

  // Form Ruta
  const [rutaFecha, setRutaFecha] = useState(new Date().toISOString().split('T')[0]);
  const [rutaFrecId, setRutaFrecId] = useState('');
  const [rutaBusId, setRutaBusId] = useState('');
  const [rutaChoferId, setRutaChoferId] = useState('');

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const supabase = createClient();
        const { data: { user } } = await supabase.auth.getUser();
        if (!user) throw new Error('Inicia sesión para acceder al panel.');

        const { data: perfil, error: errorPerfil } = await supabase.from('Usuario')
          .select('rol, activo, cooperativaId').eq('id', user.id).maybeSingle();
        const global = perfil?.rol === 'admin' && user.app_metadata.rol === 'superadmin';
        const idAsignado = perfil?.cooperativaId;
        if (errorPerfil || !perfil?.activo || (!global && (perfil.rol !== 'cooperativa' || !idAsignado))) {
          throw new Error('Tu cuenta no tiene acceso a una cooperativa.');
        }

        const consulta = supabase.from('Cooperativa').select('*');
        const { data: coops, error: errorCoop } = await (global ? consulta : consulta.eq('id', idAsignado!));
        if (errorCoop || !coops?.length) throw new Error('No se pudo cargar tu cooperativa.');
        setAccesoGlobal(global);

        const alcance = global ? undefined : coops[0].id;
        let usuariosQuery = supabase.from('Usuario').select('*').order('nombre');
        if (alcance) usuariosQuery = usuariosQuery.eq('cooperativaId', alcance);
        const [flota, frecuenciasVisibles, equipo, grpList] = await Promise.all([
          dataService.fetchBuses(alcance),
          dataService.fetchFrecuencias({ cooperativaId: alcance }),
          usuariosQuery,
          dataService.getGruposBus(),
        ]);
        if (flota.error || frecuenciasVisibles.error || equipo.error) {
          throw new Error('No se pudieron cargar la flota, las frecuencias o el equipo.');
        }

        const frecuenciaIds = (frecuenciasVisibles.data ?? []).map(({ id }) => id);
        const paradasQuery = supabase.from('ParadaFrecuencia').select('*').order('orden');
        const rutasQuery = supabase.from('Ruta').select('*').order('fecha', { ascending: false });
        const [paradasVisibles, rutasVisibles] = frecuenciaIds.length
          ? await Promise.all([
              paradasQuery.in('frecuenciaId', frecuenciaIds),
              rutasQuery.in('frecuenciaId', frecuenciaIds),
            ])
          : [{ data: [], error: null }, { data: [], error: null }];
        if (paradasVisibles.error || rutasVisibles.error) {
          throw new Error('No se pudieron cargar las paradas o las rutas.');
        }

        setCooperativas(coops);
        setSelectedCoopId(coops[0].id);
        setBuses(flota.data ?? []);
        setFrecuencias(frecuenciasVisibles.data ?? []);
        setParadas(paradasVisibles.data ?? []);
        setRutas(rutasVisibles.data ?? []);
        setUsuarios(equipo.data ?? []);
        setGrupos(grpList);
        if (grpList.length > 0) setSelectedGrupoId(grpList[0].id);
      } catch (err) {
        setErrorAcceso(err instanceof Error ? err.message : 'No se pudo cargar el panel.');
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, []);

  const currentCoop = cooperativas.find((c) => c.id === selectedCoopId);
  const coopBuses = buses.filter((b) => b.cooperativaId === selectedCoopId);
  const coopFrecuencias = frecuencias.filter((f) => f.cooperativaId === selectedCoopId);
  const coopRutas = rutas.filter((r) =>
    coopFrecuencias.some((f) => f.id === r.frecuenciaId)
  );
  const choferes = usuarios.filter((u) => u.rol === 'chofer' && u.cooperativaId === selectedCoopId);

  // ECU-1: Derivados del grupo seleccionado
  const selectedGrupo = grupos.find((g) => g.id === selectedGrupoId) ?? null;
  const busesDelGrupo = coopBuses.filter((b) => b.grupoBusId === selectedGrupoId);
  const frecuenciasDelGrupo = coopFrecuencias.filter((f) => f.grupoFrecuenciaId === selectedGrupoId);
  const estadoDeficitActual = selectedGrupoId
    ? validarDeficitGrupo(busesDelGrupo, frecuenciasDelGrupo)
    : null;

  const handleSaveGrupo = async (e: React.FormEvent) => {
    e.preventDefault();
    setGrupoMensaje(null);
    if (editingGrupoId) {
      const res = await dataService.updateGrupoBus(editingGrupoId, {
        nombre: grupoNombre,
        descripcion: grupoDescripcion,
      });
      if (res.data) {
        setGrupos((prev) => prev.map((g) => (g.id === editingGrupoId ? res.data! : g)));
        setEditingGrupoId(null);
        setGrupoNombre('');
        setGrupoDescripcion('');
        setGrupoMensaje(`Grupo "${res.data.nombre}" actualizado correctamente.`);
      } else {
        setGrupoMensaje(`Error: ${res.error}`);
      }
      return;
    }

    const res = await dataService.createGrupoBus({
      nombre: grupoNombre,
      descripcion: grupoDescripcion,
    });
    if (res.data) {
      setGrupos((prev) => [...prev, res.data!]);
      setSelectedGrupoId(res.data.id);
      setGrupoNombre('');
      setGrupoDescripcion('');
      setGrupoMensaje(`Grupo "${res.data.nombre}" creado correctamente.`);
    } else {
      setGrupoMensaje(`Error: ${res.error}`);
    }
  };

  const handleDeleteGrupo = async (grupo: GrupoBusRow) => {
    const res = await dataService.deleteGrupoBus(grupo.id);
    if (!res.error) {
      setGrupos((prev) => prev.filter((g) => g.id !== grupo.id));
      setBuses((prev) => prev.map((b) => (b.grupoBusId === grupo.id ? { ...b, grupoBusId: null } : b)));
      setFrecuencias((prev) =>
        prev.map((f) => (f.grupoFrecuenciaId === grupo.id ? { ...f, grupoFrecuenciaId: null } : f))
      );
      if (selectedGrupoId === grupo.id) {
        setSelectedGrupoId('');
        setHojaGrupo(null);
      }
      setGrupoMensaje(`Grupo "${grupo.nombre}" eliminado.`);
    } else {
      setGrupoMensaje(`Error: ${res.error}`);
    }
  };

  useEffect(() => {
    if (!selectedCoopId) return;
    let vigente = true;
    setValidacionGrupo(null);
    setSyncMensaje(null);
    setGrupoMensaje(null);
    setHojaDirty(false);
    setAlertasDescansoAnt([]);
    dataService.getResumenSuscripcionCooperativa(selectedCoopId).then(setResumenPlan);

    async function cargarHojasGuardadas() {
      setCargandoHojas(true);
      const res = await dataService.getHojasRutaByCooperativa(selectedCoopId);
      if (!vigente) return;
      const lista = res.data ?? [];
      setHojasGuardadas(lista);
      if (lista.length > 0) {
        const activa = lista[0];
        setHojaGrupo(activa);
        setSelectedGrupoId(activa.grupoId);
        setFechaInicioGrupo(activa.fechaInicio);
        setDiasCicloGrupo(activa.diasGenerados);
      } else {
        setHojaGrupo(null);
      }
      setCargandoHojas(false);
    }

    void cargarHojasGuardadas();
    return () => {
      vigente = false;
    };
  }, [selectedCoopId]);

  const handleToggleBusGrupo = async (bus: BusRow) => {
    if (!selectedGrupoId) return;
    setGrupoMensaje(null);
    const nuevoGrupoId = bus.grupoBusId === selectedGrupoId ? null : selectedGrupoId;
    const res = await dataService.asignarBusAGrupo(bus.id, nuevoGrupoId);
    if (res.data) {
      setBuses((prev) => prev.map((b) => (b.id === bus.id ? res.data! : b)));
      setGrupoMensaje(
        nuevoGrupoId
          ? `Unidad #${bus.numero} asignada al grupo.`
          : `Unidad #${bus.numero} retirada del grupo.`
      );
    } else {
      setGrupoMensaje(`Error al actualizar grupo del bus: ${res.error || 'No se pudo guardar el cambio.'}`);
    }
  };

  const handleToggleFrecuenciaGrupo = async (frec: FrecuenciaRow) => {
    if (!selectedGrupoId) return;
    setGrupoMensaje(null);
    const nuevoGrupoId = frec.grupoFrecuenciaId === selectedGrupoId ? null : selectedGrupoId;
    const res = await dataService.asignarFrecuenciaAGrupo(frec.id, nuevoGrupoId);
    if (res.data) {
      setFrecuencias((prev) => prev.map((f) => (f.id === frec.id ? res.data! : f)));
      setGrupoMensaje(
        nuevoGrupoId
          ? `Frecuencia ${frec.origen} ➔ ${frec.destino} (${frec.hora}) asignada al grupo.`
          : `Frecuencia ${frec.origen} ➔ ${frec.destino} (${frec.hora}) retirada del grupo.`
      );
    } else {
      setGrupoMensaje(
        `Error al asignar frecuencia al grupo: ${res.error || 'Verifica la sincronización de GrupoFrecuencia y tus permisos.'}`
      );
    }
  };

  const handleGenerarHojaGrupo = async () => {
    setSyncMensaje(null);
    setAlertasDescansoAnt([]);
    if (!selectedGrupo) {
      setSyncMensaje('Error: Seleccione primero un Grupo de Buses.');
      return;
    }

    const resultado = generarHojaRutaPorGrupo({
      grupoId: selectedGrupo.id,
      grupoNombre: selectedGrupo.nombre,
      cooperativaId: selectedCoopId,
      fechaInicio: fechaInicioGrupo,
      dias: diasCicloGrupo,
      buses: busesDelGrupo,
      frecuencias: frecuenciasDelGrupo,
      choferes,
    });

    setValidacionGrupo(resultado.validacion);
    setHojaGrupo(resultado.hoja);
    setHojaDirty(false);
    if (!resultado.hoja) {
      setSyncMensaje(`Error: ${resultado.validacion.mensaje}`);
      return;
    }

    const resGuardado = await dataService.guardarHojaRuta(resultado.hoja);
    setHojasGuardadas((prev) => [
      resultado.hoja!,
      ...prev.filter((item) => item.id !== resultado.hoja!.id),
    ]);
    if (resGuardado.error) {
      setSyncMensaje(
        `Hoja de Ruta generada y respaldada localmente (aviso BD: ${resGuardado.error}).`
      );
    } else {
      setSyncMensaje(
        `Hoja de Ruta generada y guardada en base de datos para "${selectedGrupo.nombre}".`
      );
    }
  };

  const handleGuardarEdicionHoja = async () => {
    if (!hojaGrupo || guardandoHoja) return;
    setGuardandoHoja(true);
    setSyncMensaje(null);
    try {
      const res = await dataService.guardarEdicionHojaRuta(hojaGrupo);
      setHojasGuardadas((prev) => [
        hojaGrupo,
        ...prev.filter((item) => item.id !== hojaGrupo.id),
      ]);
      setHojaDirty(false);
      if (res.error) {
        setSyncMensaje(
          `Cambios respaldados localmente (aviso BD: ${res.error}).`
        );
      } else {
        setSyncMensaje('Cambios de la Hoja de Ruta guardados correctamente en base de datos.');
      }
    } finally {
      setGuardandoHoja(false);
    }
  };

  const handleAplicarEdicionCelda = (
    accion: 'PARADA' | 'ASIGNAR_FRECUENCIA' | 'CAMBIAR_BUS',
    opciones?: { frecuenciaId?: string; nuevoBusId?: string }
  ) => {
    if (!hojaGrupo || !celdaEditando) return;
    const busesActivosGrupo =
      busesDelGrupo.filter((b) => b.activo).length > 0
        ? busesDelGrupo
        : coopBuses.filter((b) => b.activo);

    const frecuencia = opciones?.frecuenciaId
      ? coopFrecuencias.find((f) => f.id === opciones.frecuenciaId)
      : undefined;
    const nuevoBus = opciones?.nuevoBusId
      ? busesActivosGrupo.find((b) => b.id === opciones.nuevoBusId)
      : undefined;

    const actualizada = actualizarCeldaMatrizHojaRuta({
      hoja: hojaGrupo,
      diaFecha: celdaEditando.diaFecha,
      busId: celdaEditando.busId,
      accion,
      frecuencia,
      nuevoBus,
      todosBusesGrupo: busesActivosGrupo,
    });

    setHojaGrupo(actualizada);
    setHojaDirty(true);
    const checkAnt = validarDescansoCicloHoja(actualizada, busesActivosGrupo);
    setAlertasDescansoAnt(checkAnt.alertas);
    setCeldaEditando(null);
  };

  const handleCambiarBusHoja = (diaFecha: string, frecuenciaId: string, nuevoBusId: string) => {
    if (!hojaGrupo) return;
    const busesHabilitadosCoop = coopBuses.filter((b) => b.activo);
    const nuevoBus = busesHabilitadosCoop.find((b) => b.id === nuevoBusId);
    if (!nuevoBus) return;
    const actualizada = reemplazarBusEnHojaRuta(
      hojaGrupo,
      diaFecha,
      frecuenciaId,
      nuevoBus,
      busesHabilitadosCoop
    );
    setHojaGrupo(actualizada);
    setHojaDirty(true);
    const checkAnt = validarDescansoCicloHoja(actualizada, busesDelGrupo);
    setAlertasDescansoAnt(checkAnt.alertas);
  };

  const handleEditarDetalleHoja = (
    diaFecha: string,
    frecuenciaId: string,
    cambios: { origen?: string; destino?: string; hora?: string; fecha?: string }
  ) => {
    if (!hojaGrupo) return;
    setHojaGrupo(editarDetallesAsignacionHojaRuta(hojaGrupo, diaFecha, frecuenciaId, cambios));
    setHojaDirty(true);
  };

  const handleAprobarHojaGrupo = async () => {
    if (!hojaGrupo || hojaGrupo.estado === 'APROBADA') return;
    try {
      setAprobandoHoja(true);
      setSyncMensaje(null);
      const res = await dataService.aprobarHojaRutaGrupo(hojaGrupo);
      if (res.data) {
        setHojaGrupo(res.data.hojaAprobada);
        setHojaDirty(false);
        setHojasGuardadas((prev) => [
          res.data!.hojaAprobada,
          ...prev.filter((item) => item.id !== res.data!.hojaAprobada.id),
        ]);
        setSyncMensaje(
          `Hoja de Ruta APROBADA y guardada. Se publicaron ${res.data.rutasPublicadas} ruta(s) para la venta (${res.data.rutasOmitidas} ya existían para esa fecha).`
        );
        const frecuenciaIds = coopFrecuencias.map(({ id }) => id);
        if (frecuenciaIds.length) {
          const { data, error } = await createClient().from('Ruta').select('*').in('frecuenciaId', frecuenciaIds);
          if (error) {
            setSyncMensaje('Las rutas se sincronizaron, pero no se pudo refrescar la lista.');
            return;
          }
          setRutas((prev) => [
            ...prev.filter((ruta) => !frecuenciaIds.includes(ruta.frecuenciaId)),
            ...(data ?? []),
          ]);
        }
      } else {
        setSyncMensaje(`Error al aprobar la hoja de ruta: ${res.error}`);
      }
    } catch {
      setSyncMensaje('Error al conectar con la base de datos.');
    } finally {
      setAprobandoHoja(false);
    }
  };

  // Guardar nueva frecuencia
  const handleCreateFrecuencia = async (e: React.FormEvent) => {
    e.preventDefault();
    setFrecError(null);

    const origenLimpio = frecOrigen.trim();
    const destinoLimpio = frecDestino.trim();
    const precioNumerico = Number(frecPrecio);

    if (!selectedCoopId) {
      setFrecError('No hay una cooperativa activa seleccionada.');
      return;
    }
    if (!origenLimpio || !destinoLimpio) {
      setFrecError('Ingresa tanto la ciudad de origen como la de destino.');
      return;
    }
    if (origenLimpio.toLowerCase() === destinoLimpio.toLowerCase()) {
      setFrecError('La ciudad de origen y la de destino deben ser diferentes.');
      return;
    }
    if (!Number.isFinite(precioNumerico) || precioNumerico <= 0) {
      setFrecError('La tarifa base debe ser mayor a $0.00.');
      return;
    }

    const duracionTexto = frecDuracion.trim() || '150';
    const duracionParseada = parsearDuracionAMinutos(duracionTexto);
    if (duracionParseada.error || duracionParseada.minutos === null) {
      setFrecError(
        duracionParseada.error ||
          'Formato de duración inválido. Usa minutos enteros (ej. 450) o expresiones como 7h 30m, 7h, 45m o 07:30.'
      );
      return;
    }

    setSavingFrec(true);
    try {
      const res = await dataService.insertFrecuencia({
        cooperativaId: selectedCoopId,
        grupoFrecuenciaId: frecGrupoId || null,
        resolucionANT:
          frecResolucion.trim() || `ANT-2026-${Math.floor(Math.random() * 9000 + 1000)}`,
        origen: origenLimpio,
        destino: destinoLimpio,
        hora: frecHora,
        tipoViaje: 'Directo Interprovincial',
        activa: true,
        duracion: String(duracionParseada.minutos),
        precioBase: precioNumerico,
        preciosPorTramo: null,
      });

      if (res.error || !res.data) {
        setFrecError(
          res.error || 'No se pudo registrar la frecuencia. Verifica los datos y tus permisos.'
        );
        return;
      }

      setFrecuencias((prev) => [res.data!, ...prev]);
      setShowFrecModal(false);
      setFrecOrigen('');
      setFrecDestino('');
      setFrecResolucion('');
      setFrecDuracion('2h 30m');
      setFrecPrecio(5.0);
      setFrecGrupoId('');
      setFrecError(null);
    } catch (err) {
      setFrecError(
        err instanceof Error ? err.message : 'Error inesperado al crear la frecuencia.'
      );
    } finally {
      setSavingFrec(false);
    }
  };

  // Programar ruta
  const handleCreateRuta = async (e: React.FormEvent) => {
    e.preventDefault();
    const frecObj = frecuencias.find((f) => f.id === rutaFrecId);
    const newRuta = await dataService.createRuta({
      frecuenciaId: rutaFrecId,
      fecha: rutaFecha,
      busId: rutaBusId || null,
      estado: 'programada',
      inicio: null,
      completada: false,
      precio: frecObj ? frecObj.precioBase : 5.0,
      choferId: rutaChoferId || null,
    });
    setRutas((prev) => [newRuta, ...prev]);
    setShowRutaModal(false);
  };

  const handleNuevoBus = () => {
    setBusToEdit(null);
    setBusModalKey(Date.now());
    setShowBusModal(true);
  };

  const handleEditarBus = (bus: BusRow) => {
    setBusToEdit(bus);
    setBusModalKey(Date.now());
    setShowBusModal(true);
  };

  const handleToggleBusStatus = async (bus: BusRow) => {
    if (bus.activo) {
      // Intentando mandar a taller o deshabilitar: verificar hojas de ruta activas
      const verificacion = await dataService.verificarBusEnHojasRuta(bus.id);
      if (verificacion.enUso) {
        setWarningModal({
          titulo: `Atención: Unidad #${bus.numero} en uso operativo`,
          mensaje: `La unidad #${bus.numero} (${bus.placa}) se encuentra asignada a ${verificacion.rutasActivas} viaje(s) programado(s) o en curso a partir de hoy. Si la pone en taller o la deshabilita, esos despachos quedarán sin unidad asignada. ¿Desea continuar de todas formas?`,
          onConfirm: async () => {
            await dataService.toggleBusStatus(bus.id, false);
            setBuses((prev) =>
              prev.map((b) => (b.id === bus.id ? { ...b, activo: false } : b))
            );
            setWarningModal(null);
          },
        });
        return;
      }
    }

    const updatedStatus = !bus.activo;
    await dataService.toggleBusStatus(bus.id, updatedStatus);
    setBuses((prev) =>
      prev.map((b) => (b.id === bus.id ? { ...b, activo: updatedStatus } : b))
    );
  };

  const handleToggleFrecuencia = async (frec: FrecuenciaRow) => {
    if (frec.activa) {
      // Intentando deshabilitar frecuencia: verificar salidas programadas
      const verificacion = await dataService.verificarFrecuenciaEnHojasRuta(frec.id);
      if (verificacion.enUso) {
        setWarningModal({
          titulo: `Atención: Frecuencia con viajes programados`,
          mensaje: `La frecuencia ${frec.origen} ➔ ${frec.destino} (${frec.hora}) cuenta con ${verificacion.rutasActivas} salida(s) activa(s) o programada(s) a partir de hoy. Si la deshabilita, se suspenderá la asignación de turnos. ¿Desea continuar?`,
          onConfirm: async () => {
            await dataService.toggleFrecuenciaActiva(frec.id, false);
            setFrecuencias((prev) =>
              prev.map((f) => (f.id === frec.id ? { ...f, activa: false } : f))
            );
            setWarningModal(null);
          },
        });
        return;
      }
    }

    const updatedStatus = !frec.activa;
    await dataService.toggleFrecuenciaActiva(frec.id, updatedStatus);
    setFrecuencias((prev) =>
      prev.map((f) => (f.id === frec.id ? { ...f, activa: updatedStatus } : f))
    );
  };

  if (loading) return <p role="status">Cargando cooperativa…</p>;
  if (errorAcceso) return <p role="alert" className="text-danger-800">{errorAcceso}</p>;

  return (
    <div className="space-y-6 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
      {/* Encabezado */}
      <div className="flex flex-col md:flex-row items-start md:items-end justify-between gap-4 border-b border-neutral-200/80 pb-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-neutral-900 tracking-tight">
              Panel de Cooperativa
            </h1>
            <Badge variant="cooperativa">Cooperativa</Badge>
          </div>
          <p className="text-xs sm:text-sm text-neutral-500 mt-1">
            Gestión de grupos, flota de buses, frecuencias ANT, hojas de ruta y perfil operativo.
          </p>
        </div>

        {/* Selector de Cooperativa */}
        <div className="flex items-center gap-2.5">
          <label className="text-xs font-medium text-neutral-500">Cooperativa:</label>
          {accesoGlobal ? (
            <select
              value={selectedCoopId}
              onChange={(e) => setSelectedCoopId(e.target.value)}
              className="text-sm border border-neutral-200 rounded-xl px-3 py-2 bg-white font-semibold text-neutral-900 focus:border-brand-500 focus:ring-2 focus:ring-brand-100"
            >
              {cooperativas.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-sm font-semibold text-neutral-900">{currentCoop?.nombre}</span>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white p-4 rounded-2xl border border-neutral-200/90 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-neutral-500">Flota registrada</div>
            <div className="text-xl sm:text-2xl font-extrabold text-neutral-900 mt-0.5">{coopBuses.length}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center">
            <IconBus size={19} />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-neutral-200/90 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-neutral-500">Frecuencias</div>
            <div className="text-xl sm:text-2xl font-extrabold text-neutral-900 mt-0.5">{coopFrecuencias.length}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-success-50 text-success-700 flex items-center justify-center">
            <IconMapPin size={19} />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-neutral-200/90 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-neutral-500">Viajes programados</div>
            <div className="text-xl sm:text-2xl font-extrabold text-neutral-900 mt-0.5">{coopRutas.length}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center">
            <IconClock size={19} />
          </div>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-neutral-200/90 flex items-center justify-between">
          <div>
            <div className="text-xs font-medium text-neutral-500">Choferes</div>
            <div className="text-xl sm:text-2xl font-extrabold text-neutral-900 mt-0.5">{choferes.length}</div>
          </div>
          <div className="w-10 h-10 rounded-xl bg-accent-50 text-accent-700 flex items-center justify-center">
            <IconUsers size={19} />
          </div>
        </div>
      </div>

      {/* Selector de Pestañas */}
      <div className="flex flex-wrap gap-1.5 rounded-xl bg-neutral-100 p-1 border border-neutral-200/80 w-fit max-w-full overflow-x-auto">
        <button
          onClick={() => setActiveTab('grupos')}
          className={`px-3.5 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-all whitespace-nowrap ${
            activeTab === 'grupos'
              ? 'bg-white text-neutral-900 shadow-xs'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Grupos ({grupos.length})
        </button>
        <button
          onClick={() => setActiveTab('buses')}
          className={`px-3.5 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-all whitespace-nowrap ${
            activeTab === 'buses'
              ? 'bg-white text-neutral-900 shadow-xs'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Flota ({coopBuses.length})
        </button>
        <button
          onClick={() => setActiveTab('frecuencias')}
          className={`px-3.5 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-all whitespace-nowrap ${
            activeTab === 'frecuencias'
              ? 'bg-white text-neutral-900 shadow-xs'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Frecuencias ({coopFrecuencias.length})
        </button>
        <button
          onClick={() => setActiveTab('rutas')}
          className={`px-3.5 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-all whitespace-nowrap ${
            activeTab === 'rutas'
              ? 'bg-white text-neutral-900 shadow-xs'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Viajes ({coopRutas.length})
        </button>
        <button
          onClick={() => setActiveTab('hojas_ruta')}
          className={`px-3.5 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-all whitespace-nowrap ${
            activeTab === 'hojas_ruta'
              ? 'bg-white text-neutral-900 shadow-xs'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Hojas de Ruta
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('perfil')}
          className={`px-3.5 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-all whitespace-nowrap ${
            activeTab === 'perfil'
              ? 'bg-white text-neutral-900 shadow-xs'
              : 'text-neutral-600 hover:text-neutral-900'
          }`}
        >
          Perfil
        </button>
      </div>

      {activeTab === 'perfil' && currentCoop && (
        <PerfilCooperativa
          key={currentCoop.id}
          cooperativa={currentCoop}
          onGuardado={(actualizada) =>
            setCooperativas((prev) => prev.map((coop) => coop.id === actualizada.id ? actualizada : coop))
          }
        />
      )}

      {/* CONTENIDO PESTAÑA 0: GRUPOS DE BUSES (ECU-1) */}
      {activeTab === 'grupos' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Formulario CRUD de Grupo */}
            <Card className="border border-neutral-200 shadow-sm">
              <CardHeader>
                <CardTitle className="text-base font-black text-neutral-900">
                  {editingGrupoId ? 'Editar Grupo de Buses' : 'Nuevo Grupo de Buses'}
                </CardTitle>
                <CardDescription className="text-xs">
                  Agrupa unidades y frecuencias (ej. Urbanos, Interprovinciales).
                </CardDescription>
              </CardHeader>
              <CardContent>
                <form onSubmit={handleSaveGrupo} className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">
                      Nombre del Grupo
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Ej: Grupo Interprovinciales"
                      value={grupoNombre}
                      onChange={(e) => setGrupoNombre(e.target.value)}
                      className="w-full text-sm border border-neutral-300 rounded-lg px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">
                      Descripción
                    </label>
                    <input
                      type="text"
                      placeholder="Ej: Rutas Quito - Ambato - Cuenca"
                      value={grupoDescripcion}
                      onChange={(e) => setGrupoDescripcion(e.target.value)}
                      className="w-full text-sm border border-neutral-300 rounded-lg px-3 py-2"
                    />
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button type="submit" variant="primary" size="sm" className="w-full">
                      {editingGrupoId ? 'Guardar Cambios' : 'Crear Grupo'}
                    </Button>
                    {editingGrupoId && (
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingGrupoId(null);
                          setGrupoNombre('');
                          setGrupoDescripcion('');
                        }}
                      >
                        Cancelar
                      </Button>
                    )}
                  </div>
                </form>

                {grupoMensaje && (
                  <div
                    className={`mt-3 p-2.5 rounded-lg text-xs font-bold ${
                      grupoMensaje.startsWith('Error')
                        ? 'bg-brand-50 text-brand-800 border border-brand-200'
                        : 'bg-success-50 text-success-800 border border-success-200'
                    }`}
                  >
                    {grupoMensaje}
                  </div>
                )}

                <div className="mt-5 space-y-2">
                  <div className="text-xs font-bold uppercase text-neutral-500">
                    Grupos Registrados ({grupos.length})
                  </div>
                  {grupos.length === 0 ? (
                    <p className="text-xs text-neutral-500">No hay grupos creados aún.</p>
                  ) : (
                    grupos.map((g) => (
                      <div
                        key={g.id}
                        onClick={() => setSelectedGrupoId(g.id)}
                        className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between gap-2 ${
                          selectedGrupoId === g.id
                            ? 'border-brand-600 bg-brand-50/60'
                            : 'border-neutral-200 hover:bg-neutral-50'
                        }`}
                      >
                        <div>
                          <div className="text-sm font-bold text-neutral-900">{g.nombre}</div>
                          {g.descripcion && (
                            <div className="text-xs text-neutral-500">{g.descripcion}</div>
                          )}
                        </div>
                        <div className="flex items-center gap-1">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              setEditingGrupoId(g.id);
                              setGrupoNombre(g.nombre);
                              setGrupoDescripcion(g.descripcion ?? '');
                            }}
                          >
                            Editar
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={(ev) => {
                              ev.stopPropagation();
                              handleDeleteGrupo(g);
                            }}
                          >
                            Eliminar
                          </Button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Asignación de Buses y Frecuencias al Grupo */}
            <div className="lg:col-span-2 space-y-4">
              {selectedGrupo ? (
                <>
                  {estadoDeficitActual && (
                    <div
                      className={`p-4 rounded-2xl border text-xs font-bold flex flex-col sm:flex-row sm:items-center justify-between gap-2 ${
                        estadoDeficitActual.valido
                          ? 'bg-success-50 text-success-900 border-success-200'
                          : 'bg-warning-50 text-warning-900 border-warning-200'
                      }`}
                    >
                      <span>{estadoDeficitActual.mensaje}</span>
                      <Badge variant={estadoDeficitActual.valido ? 'success' : 'warning'}>
                        {estadoDeficitActual.totalBusesHabilitados} buses /{' '}
                        {estadoDeficitActual.totalFrecuencias} frec. (mín.{' '}
                        {estadoDeficitActual.minimoRequerido})
                      </Badge>
                    </div>
                  )}

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <Card className="border border-neutral-200 shadow-sm">
                      <CardHeader>
                        <CardTitle className="text-sm font-black text-neutral-900">
                          Buses en «{selectedGrupo.nombre}» ({busesDelGrupo.length})
                        </CardTitle>
                        <CardDescription className="text-xs">
                          Marca los buses que operan en este grupo.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-2 max-h-80 overflow-y-auto">
                        {coopBuses.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-4 text-center text-xs text-neutral-500">
                            Esta cooperativa aún no tiene unidades registradas. Agrega buses en la pestaña{' '}
                            <strong className="text-neutral-700">Flota / Buses</strong> para asignarlos a este grupo.
                          </div>
                        ) : (
                          coopBuses.map((bus) => {
                            const asignado = bus.grupoBusId === selectedGrupo.id;
                            return (
                              <label
                                key={bus.id}
                                className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer text-xs ${
                                  asignado
                                    ? 'border-brand-500 bg-brand-50/50'
                                    : 'border-neutral-200 hover:bg-neutral-50'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={asignado}
                                    onChange={() => handleToggleBusGrupo(bus)}
                                    className="rounded border-neutral-300"
                                  />
                                  <span className="font-bold text-neutral-900">
                                    Disco #{bus.numero} ({bus.placa})
                                  </span>
                                </div>
                                <Badge variant={bus.activo ? 'success' : 'neutral'}>
                                  {bus.activo ? 'Habilitado' : 'Inhabilitado'}
                                </Badge>
                              </label>
                            );
                          })
                        )}
                      </CardContent>
                    </Card>

                    <Card className="border border-neutral-200 shadow-sm">
                      <CardHeader>
                        <CardTitle className="text-sm font-black text-neutral-900">
                          Frecuencias en «{selectedGrupo.nombre}» ({frecuenciasDelGrupo.length})
                        </CardTitle>
                        <CardDescription className="text-xs">
                          1 frecuencia por día por ruta. Selecciona las del grupo.
                        </CardDescription>
                      </CardHeader>
                      <CardContent className="space-y-2 max-h-80 overflow-y-auto">
                        {coopFrecuencias.length === 0 ? (
                          <div className="rounded-xl border border-dashed border-neutral-200 bg-neutral-50 p-4 text-center text-xs text-neutral-500">
                            Esta cooperativa aún no tiene frecuencias ANT registradas. Crea al menos una en la pestaña{' '}
                            <strong className="text-neutral-700">Frecuencias ANT</strong> y asígnala a este grupo.
                          </div>
                        ) : (
                          coopFrecuencias.map((frec) => {
                            const asignada = frec.grupoFrecuenciaId === selectedGrupo.id;
                            return (
                              <label
                                key={frec.id}
                                className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer text-xs ${
                                  asignada
                                    ? 'border-brand-500 bg-brand-50/50'
                                    : 'border-neutral-200 hover:bg-neutral-50'
                                }`}
                              >
                                <div className="flex items-center gap-2">
                                  <input
                                    type="checkbox"
                                    checked={asignada}
                                    onChange={() => handleToggleFrecuenciaGrupo(frec)}
                                    className="rounded border-neutral-300"
                                  />
                                  <div>
                                    <div className="font-bold text-neutral-900">
                                      {frec.origen} ➔ {frec.destino}
                                    </div>
                                    <div className="text-neutral-500">Salida diaria: {frec.hora}</div>
                                  </div>
                                </div>
                                <Badge variant={frec.activa ? 'success' : 'neutral'}>
                                  {frec.activa ? 'Activa' : 'Inactiva'}
                                </Badge>
                              </label>
                            );
                          })
                        )}
                      </CardContent>
                    </Card>
                  </div>
                </>
              ) : (
                <Card className="border border-neutral-200 shadow-sm p-8 text-center text-sm text-neutral-500">
                  Crea o selecciona un grupo a la izquierda para asignar buses y frecuencias.
                </Card>
              )}
            </div>
          </div>
        </div>
      )}

      {/* CONTENIDO PESTAÑA 1: BUSES */}
      {activeTab === 'buses' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold text-neutral-900">
              Unidades de {currentCoop?.nombre || 'la Cooperativa'}
            </h2>
            <Button variant="primary" size="sm" onClick={handleNuevoBus}>
              + Agregar Nueva Unidad
            </Button>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-neutral-50 text-neutral-600 uppercase border-b border-neutral-200">
                  <tr>
                    <th className="py-3 px-4">Disco #</th>
                    <th className="py-3 px-4">Placa</th>
                    <th className="py-3 px-4">Modalidad</th>
                    <th className="py-3 px-4">Marca / Chasis</th>
                    <th className="py-3 px-4">Carrocería</th>
                    <th className="py-3 px-4 text-center">Capacidad</th>
                    <th className="py-3 px-4 text-center">Asientos VIP</th>
                    <th className="py-3 px-4 text-center">Estado</th>
                    <th className="py-3 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 font-medium">
                  {coopBuses.map((bus) => (
                    <tr key={bus.id} className="hover:bg-neutral-50/60">
                      <td className="py-3 px-4 font-black text-neutral-900 text-sm">#{bus.numero}</td>
                      <td className="py-3 px-4 font-mono font-bold text-brand-800">{bus.placa}</td>
                      <td className="py-3 px-4">
                        <Badge variant={bus.tipoBus === 'URBANO' ? 'neutral' : 'cooperativa'}>
                          {bus.tipoBus || 'INTERPROVINCIAL'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-neutral-700">{bus.marca} {bus.chasis}</td>
                      <td className="py-3 px-4 text-neutral-600">{bus.carroceria || 'Estándar'}</td>
                      <td className="py-3 px-4 text-center font-bold">{bus.capacidad} asientos</td>
                      <td className="py-3 px-4 text-center">
                        {bus.asientosVIP && bus.asientosVIP > 0 ? (
                          <span className="bg-amber-100 text-amber-800 px-2 py-0.5 rounded-full font-bold">
                            ⭐ {bus.asientosVIP} VIP
                          </span>
                        ) : (
                          <span className="text-neutral-400 font-semibold">0</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge variant={bus.activo ? 'success' : 'danger'}>
                          {bus.activo ? 'OPERATIVO' : 'EN TALLER'}
                        </Badge>
                      </td>
                      <td className="py-3 px-4 text-right space-x-1.5">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleEditarBus(bus)}
                          className="text-[11px] py-1 px-2.5"
                        >
                          Editar
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleToggleBusStatus(bus)}
                          className={`text-[11px] py-1 px-2.5 ${
                            bus.activo ? 'text-amber-700 hover:bg-amber-50' : 'text-emerald-700 hover:bg-emerald-50'
                          }`}
                        >
                          {bus.activo ? 'Poner en Taller' : 'Habilitar Unidad'}
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CONTENIDO PESTAÑA 2: FRECUENCIAS */}
      {activeTab === 'frecuencias' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold text-neutral-900">
              Itinerarios y Frecuencias Autorizadas
            </h2>
            <Button variant="primary" size="sm" onClick={() => setShowFrecModal(true)}>
              + Nueva Frecuencia
            </Button>
          </div>

          <div className="bg-white p-4 rounded-2xl border border-neutral-200 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 text-sm font-bold text-neutral-900">
                <span>
                  Membresía de Rutas Destacadas:{' '}
                  {resumenPlan?.plan ? `Plan ${resumenPlan.plan.nombre}` : 'Sin plan asignado'}
                </span>
                <Badge
                  variant={
                    resumenPlan?.vigente
                      ? 'success'
                      : resumenPlan?.estadoEfectivo === 'VENCIDA'
                        ? 'warning'
                        : 'danger'
                  }
                >
                  {resumenPlan?.estadoEfectivo || 'SIN_PLAN'}
                </Badge>
              </div>
              <p className="text-xs text-neutral-500">
                {resumenPlan?.vigente && resumenPlan.suscripcion
                  ? `Cupo utilizado: ${resumenPlan.rutasDestacadasUsadas} / ${resumenPlan.cupoMaximo} rutas · Vigente hasta ${resumenPlan.suscripcion.fechaVencimiento}`
                  : 'Solicita al SuperAdmin activar o renovar un plan mensual (Normal, Plus o Premium) tras confirmar el pago externo.'}
              </p>
            </div>
            {planMensaje && (
              <div
                className={`text-xs font-bold px-3 py-1.5 rounded-xl border ${
                  planMensaje.tipo === 'ok'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-red-50 text-red-800 border-red-200'
                }`}
              >
                {planMensaje.msg}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {coopFrecuencias.map((frec) => {
              const paradasFrec = paradas.filter((p) => p.frecuenciaId === frec.id);
              const esDestacada =
                resumenPlan?.frecuenciaIdsDestacadas.includes(frec.id) ?? false;
              return (
                <Card key={frec.id} className="border border-neutral-200 shadow-sm flex flex-col justify-between">
                  <CardHeader className="bg-neutral-50 border-b border-neutral-100">
                    <div className="flex justify-between items-center text-xs">
                      <span className="font-mono text-neutral-500">{frec.resolucionANT}</span>
                      <div className="flex items-center gap-1.5">
                        {esDestacada && <Badge variant="warning">★ Destacada</Badge>}
                        <Badge variant={frec.activa ? 'success' : 'danger'}>
                          {frec.activa ? 'ACTIVA' : 'INACTIVA'}
                        </Badge>
                      </div>
                    </div>
                    <CardTitle className="text-base font-black text-neutral-900 mt-1">
                      {frec.origen} ➔ {frec.destino}
                    </CardTitle>
                    <CardDescription className="text-xs">
                      Salida diaria: <strong className="text-neutral-900">{frec.hora}</strong> (Duración: {mostrarDuracionViaje(frec.duracion)})
                    </CardDescription>
                  </CardHeader>
                  <CardContent className="pt-3 space-y-3">
                    <div className="flex justify-between items-center text-xs">
                      <span className="text-neutral-600 font-semibold">Tarifa Base:</span>
                      <span className="text-base font-black text-brand-700">${frec.precioBase.toFixed(2)}</span>
                    </div>

                    {paradasFrec.length > 0 && (
                      <div className="bg-brand-50/70 p-2.5 rounded-xl border border-brand-100 text-xs text-brand-900">
                        <div className="font-bold mb-1">Paradas Intermedias ({paradasFrec.length}):</div>
                        <div className="space-y-0.5 text-[11px] text-neutral-700">
                          {paradasFrec.map((p) => (
                            <div key={p.id} className="flex justify-between">
                              <span>• {p.ciudad}</span>
                              <span className="text-neutral-400">Escala #{p.orden}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <Button
                      variant={esDestacada ? 'outline' : 'primary'}
                      size="sm"
                      className="w-full"
                      onClick={async () => {
                        setPlanMensaje(null);
                        const res = await dataService.toggleRutaDestacada({
                          rolEjecutor: 'cooperativa',
                          cooperativaUsuarioId: selectedCoopId,
                          cooperativaId: frec.cooperativaId,
                          frecuenciaId: frec.id,
                        });
                        if (res.error || !res.data) {
                          setPlanMensaje({
                            tipo: 'err',
                            msg: res.error || 'No se pudo actualizar la ruta destacada.',
                          });
                        } else {
                          setPlanMensaje({ tipo: 'ok', msg: res.data.mensaje });
                          setResumenPlan(
                            await dataService.getResumenSuscripcionCooperativa(selectedCoopId)
                          );
                        }
                      }}
                    >
                      {esDestacada ? 'Quitar de Destacadas' : '★ Destacar Ruta'}
                    </Button>

                    <div className="pt-3 flex items-center justify-between border-t border-neutral-100 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setFrecuenciaParaParadas(frec)}
                        className="text-xs flex-1 py-1"
                      >
                        🚏 Gestionar Paradas
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleToggleFrecuencia(frec)}
                        className={`text-xs py-1 ${
                          frec.activa
                            ? 'text-red-600 hover:bg-red-50 hover:border-red-200'
                            : 'text-emerald-600 hover:bg-emerald-50 hover:border-emerald-200'
                        }`}
                      >
                        {frec.activa ? 'Deshabilitar' : 'Habilitar'}
                      </Button>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      )}

      {/* CONTENIDO PESTAÑA 3: RUTAS Y DESPACHOS */}
      {activeTab === 'rutas' && (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h2 className="text-lg font-bold text-neutral-900">
              Despachos Programados y Hojas de Ruta
            </h2>
            <Button variant="primary" size="sm" onClick={() => setShowRutaModal(true)}>
              + Programar Nuevo Despacho
            </Button>
          </div>

          <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden">
            <table className="w-full text-left text-xs">
              <thead className="bg-neutral-50 text-neutral-600 uppercase border-b border-neutral-200">
                <tr>
                  <th className="py-3 px-4">Fecha</th>
                  <th className="py-3 px-4">Ruta / Frecuencia</th>
                  <th className="py-3 px-4">Hora</th>
                  <th className="py-3 px-4">Bus Asignado</th>
                  <th className="py-3 px-4">Conductor</th>
                  <th className="py-3 px-4 text-center">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100 font-medium">
                {coopRutas.map((ruta) => {
                  const frec = frecuencias.find((f) => f.id === ruta.frecuenciaId);
                  const bus = buses.find((b) => b.id === ruta.busId);
                  const chofer = usuarios.find((u) => u.id === ruta.choferId);

                  return (
                    <tr key={ruta.id} className="hover:bg-neutral-50/60">
                      <td className="py-3 px-4 font-bold text-neutral-900">{ruta.fecha}</td>
                      <td className="py-3 px-4 font-semibold text-brand-900">
                        {frec?.origen} ➔ {frec?.destino}
                      </td>
                      <td className="py-3 px-4 font-bold">{frec?.hora || '08:00'}</td>
                      <td className="py-3 px-4 font-mono font-bold text-neutral-800">
                        {bus ? `Bus #${bus.numero} (${bus.placa})` : 'Sin asignar'}
                      </td>
                      <td className="py-3 px-4 text-neutral-700">
                        {chofer?.nombre || 'Chofer de Turno'}
                      </td>
                      <td className="py-3 px-4 text-center">
                        <Badge
                          variant={
                            ruta.estado === 'en_curso'
                              ? 'warning'
                              : ruta.estado === 'completada'
                              ? 'success'
                              : 'cooperativa'
                          }
                        >
                          {ruta.estado.toUpperCase()}
                        </Badge>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CONTENIDO PESTAÑA 4: HOJAS DE RUTA Y DÍAS DE PARADA ANT (ACTIVIDAD 3) */}
      {activeTab === 'hojas_ruta' && (
        <div className="space-y-6">
          {/* Flujo: Grupo de Buses -> Fecha de Inicio -> Generar */}
          <div className="bg-white p-5 rounded-2xl shadow-sm border border-neutral-200 space-y-4">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-lg font-black text-neutral-900">
                  Generación de Hojas de Ruta por Grupo
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">
                  Selecciona un grupo de buses y la fecha de inicio. El sistema rota los buses garantizando mínimo 2 días de parada por ciclo.
                </p>
              </div>
              {hojaGrupo && (
                <Badge variant={hojaGrupo.estado === 'APROBADA' ? 'success' : 'warning'}>
                  ESTADO: {hojaGrupo.estado}
                </Badge>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">
                  Grupo de Buses
                </label>
                <select
                  value={selectedGrupoId}
                  onChange={(e) => {
                    const nuevoId = e.target.value;
                    setSelectedGrupoId(nuevoId);
                    setValidacionGrupo(null);
                    setHojaDirty(false);
                    setAlertasDescansoAnt([]);
                    const guardadaGrupo = hojasGuardadas.find((h) => h.grupoId === nuevoId) ?? null;
                    setHojaGrupo(guardadaGrupo);
                    if (guardadaGrupo) {
                      setFechaInicioGrupo(guardadaGrupo.fechaInicio);
                      setDiasCicloGrupo(guardadaGrupo.diasGenerados);
                    }
                  }}
                  className="w-full text-sm border border-neutral-300 rounded-xl px-3 py-2 bg-white"
                >
                  <option value="">-- Seleccionar grupo --</option>
                  {grupos.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.nombre}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">
                  Fecha de Inicio
                </label>
                <input
                  type="date"
                  value={fechaInicioGrupo}
                  onChange={(e) => setFechaInicioGrupo(e.target.value)}
                  className="w-full text-sm border border-neutral-300 rounded-xl px-3 py-2 bg-white"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">
                  Días a Programar
                </label>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={diasCicloGrupo}
                  onChange={(e) => setDiasCicloGrupo(Math.max(1, Number(e.target.value) || 1))}
                  className="w-full text-sm border border-neutral-300 rounded-xl px-3 py-2 bg-white"
                />
              </div>

              <div className="flex gap-2">
                <Button
                  variant="primary"
                  size="sm"
                  onClick={handleGenerarHojaGrupo}
                  className="w-full"
                >
                  Generar Hoja de Ruta
                </Button>
                {hojaGrupo && hojaGrupo.estado === 'BORRADOR' && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={handleAprobarHojaGrupo}
                    disabled={aprobandoHoja}
                    className="w-full bg-success-600 hover:bg-success-700 text-white"
                  >
                    {aprobandoHoja ? 'Publicando...' : 'Publicar / Aprobar'}
                  </Button>
                )}
              </div>
            </div>

            {hojasGuardadas.length > 0 && (
              <div className="pt-3 border-t border-neutral-100 flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-bold text-neutral-600">
                  Hojas de Ruta guardadas ({hojasGuardadas.length}):
                </div>
                <select
                  value={hojaGrupo?.id || ''}
                  onChange={(e) => {
                    const encontrada = hojasGuardadas.find((h) => h.id === e.target.value);
                    if (encontrada) {
                      setHojaGrupo(encontrada);
                      setSelectedGrupoId(encontrada.grupoId);
                      setFechaInicioGrupo(encontrada.fechaInicio);
                      setDiasCicloGrupo(encontrada.diasGenerados);
                      setHojaDirty(false);
                      setAlertasDescansoAnt([]);
                    }
                  }}
                  className="text-xs font-semibold border border-neutral-300 rounded-xl px-3 py-1.5 bg-neutral-50 max-w-full"
                >
                  {hojasGuardadas.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.grupoNombre} · Inicio {h.fechaInicio} ({h.diasGenerados} días) [{h.estado}]
                    </option>
                  ))}
                </select>
              </div>
            )}
            {cargandoHojas && (
              <div className="text-[11px] text-neutral-400">
                Cargando hojas de ruta guardadas...
              </div>
            )}
          </div>

          {alertasDescansoAnt.length > 0 && (
            <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 text-xs text-amber-950 space-y-1 print:hidden">
              <div className="font-black">Alerta Regla ANT (Descanso mínimo de 2 días por ciclo):</div>
              {alertasDescansoAnt.map((alerta) => (
                <div key={alerta}>• {alerta}</div>
              ))}
            </div>
          )}

          {syncMensaje && (
            <div
              className={`p-4 rounded-xl text-xs font-bold flex items-center justify-between ${
                syncMensaje.includes('Error') || syncMensaje.includes('Déficit')
                  ? 'bg-brand-50 text-brand-800 border border-brand-200'
                  : 'bg-success-50 text-success-800 border border-success-200'
              }`}
            >
              <span>{syncMensaje}</span>
              <button onClick={() => setSyncMensaje(null)} className="text-sm font-black ml-4">
                ✕
              </button>
            </div>
          )}

          {validacionGrupo && !validacionGrupo.valido && (
            <div className="bg-warning-50 border border-warning-300 rounded-2xl p-5 text-sm text-warning-900">
              <div className="font-black mb-1">No se pudo generar la hoja de ruta</div>
              <p className="text-xs">{validacionGrupo.mensaje}</p>
            </div>
          )}

          {hojaGrupo && (() => {
            const matrizHoja = construirMatrizHojaRuta(
              hojaGrupo,
              busesDelGrupo,
              frecuenciasDelGrupo
            );
            const primeraFecha = matrizHoja.columnasDias[0]?.fechaFormateada ?? hojaGrupo.fechaInicio;
            const ultimaFecha =
              matrizHoja.columnasDias[matrizHoja.columnasDias.length - 1]?.fechaFormateada ??
              hojaGrupo.fechaInicio;
            return (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 bg-white p-3 rounded-2xl border border-neutral-200 print:hidden">
                <div className="text-xs font-bold text-neutral-600">
                  {hojaGrupo.estado === 'BORRADOR'
                    ? 'Modo Borrador: puedes revisar la rotación diagonal o editar turnos en Tablero/Tabla antes de aprobar.'
                    : 'Hoja de Ruta APROBADA y publicada para la venta.'}
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant={vistaHoja === 'matriz' ? 'primary' : 'outline'}
                    onClick={() => setVistaHoja('matriz')}
                  >
                    Matriz Buses × Días
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={vistaHoja === 'tablero' ? 'primary' : 'outline'}
                    onClick={() => setVistaHoja('tablero')}
                  >
                    Vista Tablero
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={vistaHoja === 'tabla' ? 'primary' : 'outline'}
                    onClick={() => setVistaHoja('tabla')}
                  >
                    Vista Tabla
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant={hojaDirty ? 'primary' : 'outline'}
                    disabled={guardandoHoja}
                    onClick={handleGuardarEdicionHoja}
                    className={
                      hojaDirty
                        ? 'bg-emerald-600 hover:bg-emerald-700 text-white font-bold'
                        : 'border-emerald-300 text-emerald-800 hover:bg-emerald-50 font-bold'
                    }
                  >
                    {guardandoHoja
                      ? 'Guardando...'
                      : hojaDirty
                      ? 'Guardar Cambios *'
                      : 'Guardar Cambios'}
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => window.print()}
                    className="border-neutral-300 font-bold text-neutral-800 hover:bg-neutral-100"
                  >
                    🖨️ Imprimir Hoja de Ruta
                  </Button>
                </div>
              </div>

              <div
                id="hoja-ruta-imprimible"
                className={vistaHoja === 'matriz' ? 'block' : 'hidden print:block'}
              >
                <div className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden print:rounded-none print:border-0 print:shadow-none">
                  {/* Encabezado institucional exclusivo para impresión / PDF horizontal */}
                  <div className="hidden print:block pb-3 mb-3 border-b-2 border-neutral-900">
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="text-base font-black uppercase tracking-tight text-neutral-900">
                          {currentCoop?.nombre || 'Cooperativa de Transporte'}
                        </div>
                        <div className="text-[11px] text-neutral-700 mt-0.5">
                          {currentCoop?.ruc ? `RUC: ${currentCoop.ruc}` : 'Transporte Interprovincial Autorizado'}
                          {currentCoop?.direccion ? ` · ${currentCoop.direccion}` : ''}
                          {currentCoop?.telefono ? ` · Tel: ${currentCoop.telefono}` : ''}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="text-xs font-black uppercase text-neutral-900">
                          Hoja de Ruta Operativa (ANT)
                        </div>
                        <div className="text-[11px] font-bold text-neutral-700">
                          Estado: {hojaGrupo.estado}
                        </div>
                      </div>
                    </div>
                    <div className="grid grid-cols-4 gap-3 mt-2.5 pt-2 border-t border-neutral-300 text-[10px]">
                      <div>
                        <span className="font-bold uppercase text-neutral-500 block">Grupo de Buses</span>
                        <span className="font-black text-neutral-900">{hojaGrupo.grupoNombre}</span>
                      </div>
                      <div>
                        <span className="font-bold uppercase text-neutral-500 block">Rango Programado</span>
                        <span className="font-black text-neutral-900">
                          {primeraFecha} — {ultimaFecha} ({matrizHoja.columnasDias.length} días)
                        </span>
                      </div>
                      <div>
                        <span className="font-bold uppercase text-neutral-500 block">Flota / Frecuencias</span>
                        <span className="font-black text-neutral-900">
                          {hojaGrupo.validacion.totalBusesHabilitados} buses · {hojaGrupo.validacion.totalFrecuencias} frec. activas
                        </span>
                      </div>
                      <div>
                        <span className="font-bold uppercase text-neutral-500 block">Regla ANT Aplicada</span>
                        <span className="font-black text-neutral-900">
                          N ≥ F + 2 ({hojaGrupo.validacion.diasParadaPorCiclo} día(s) parada/ciclo)
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="px-4 py-3 border-b border-neutral-200 bg-neutral-50 flex flex-wrap items-center justify-between gap-2 print:hidden">
                    <div>
                      <div className="text-sm font-black text-neutral-900">
                        Matriz de Rotación Diagonal — {hojaGrupo.grupoNombre}
                      </div>
                      <p className="text-[11px] text-neutral-500">
                        Rotación cíclica en escalera ({matrizHoja.filasBuses.length} buses × {matrizHoja.columnasDias.length} días) · Regla ANT: mínimo {hojaGrupo.validacion.diasParadaPorCiclo} día(s) de parada por ciclo.
                      </p>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] font-bold">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 border border-brand-200 px-2.5 py-0.5 text-brand-900">
                        <span className="h-2 w-2 rounded-full bg-brand-600" />
                        Turno asignado
                      </span>
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-amber-900">
                        <span className="h-2 w-2 rounded-full bg-amber-500" />
                        PARADA / DESCANSO
                      </span>
                    </div>
                  </div>
                  <div className="overflow-x-auto hoja-ruta-print-table-wrap">
                    <table className="w-full text-left border-collapse text-xs hoja-ruta-print-table">
                      <thead>
                        <tr className="bg-neutral-100 text-neutral-700 border-b border-neutral-200">
                          <th className="sticky left-0 z-10 bg-neutral-100 py-3 px-3 font-black uppercase tracking-wide border-r border-neutral-200 min-w-[140px] print:static print:min-w-0">
                            Bus / Unidad
                          </th>
                          {matrizHoja.columnasDias.map((col) => (
                            <th
                              key={col.fecha}
                              className="py-2.5 px-3 font-black border-r border-neutral-200 last:border-r-0 min-w-[155px] text-center print:min-w-0"
                            >
                              <div className="text-neutral-900">Día {col.diaNumero}</div>
                              <div className="text-[11px] font-semibold text-neutral-600">
                                {col.diaSemana} · {col.fechaFormateada}
                              </div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-200">
                        {matrizHoja.filasBuses.map((fila) => (
                          <tr key={fila.busId} className="hover:bg-neutral-50/60">
                            <td className="sticky left-0 z-10 bg-white py-3 px-3 border-r border-neutral-200 align-middle print:static">
                              <div className="font-black text-neutral-900">Disco #{fila.busNumero}</div>
                              <div className="font-mono text-[11px] text-neutral-500">{fila.placa}</div>
                            </td>
                            {fila.celdas.map((celda, idxDia) => {
                              const col = matrizHoja.columnasDias[idxDia];
                              if (celda.tipo === 'PARADA') {
                                return (
                                  <td
                                    key={`${fila.busId}-${col.fecha}`}
                                    onClick={() =>
                                      setCeldaEditando({
                                        diaFecha: col.fecha,
                                        diaEtiqueta: `Día ${col.diaNumero} (${col.diaSemana} ${col.fechaFormateada})`,
                                        busId: fila.busId,
                                        busNumero: fila.busNumero,
                                        placa: fila.placa,
                                        frecuenciaIdActual: null,
                                      })
                                    }
                                    title="Haz clic para asignar un turno a este bus"
                                    className="p-2 border-r border-neutral-200 last:border-r-0 align-middle text-center bg-amber-50/40 cursor-pointer hover:bg-amber-100/60 transition-colors"
                                  >
                                    <div className="rounded-xl border border-dashed border-amber-300 bg-amber-50 px-2 py-2.5 print:rounded-md print:py-1.5">
                                      <div className="text-[10px] font-black uppercase tracking-wider text-amber-800">
                                        PARADA / DESCANSO
                                      </div>
                                      <div className="text-[10px] text-amber-700/80 mt-0.5 print:hidden">
                                        Clic para editar
                                      </div>
                                    </div>
                                  </td>
                                );
                              }

                              return (
                                <td
                                  key={`${fila.busId}-${col.fecha}`}
                                  onClick={() =>
                                    setCeldaEditando({
                                      diaFecha: col.fecha,
                                      diaEtiqueta: `Día ${col.diaNumero} (${col.diaSemana} ${col.fechaFormateada})`,
                                      busId: fila.busId,
                                      busNumero: fila.busNumero,
                                      placa: fila.placa,
                                      frecuenciaIdActual: celda.asignacion.frecuenciaId,
                                    })
                                  }
                                  title="Haz clic para cambiar frecuencia, bus o marcar parada"
                                  className="p-2 border-r border-neutral-200 last:border-r-0 align-top bg-brand-50/30 cursor-pointer hover:bg-brand-100/50 transition-colors"
                                >
                                  <div className="rounded-xl border border-brand-200 bg-white p-2 shadow-xs space-y-1 print:rounded-md print:p-1.5 print:shadow-none">
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="inline-flex items-center rounded-md bg-brand-700 px-1.5 py-0.5 text-[10px] font-black text-white">
                                        {celda.asignacion.hora}
                                      </span>
                                      {celda.resolucionANT && (
                                        <span className="font-mono text-[9px] text-neutral-500 truncate max-w-[95px]" title={celda.resolucionANT}>
                                          {celda.resolucionANT}
                                        </span>
                                      )}
                                    </div>
                                    <div className="font-bold text-neutral-900 leading-tight text-[11px]">
                                      {celda.asignacion.origen} → {celda.asignacion.destino}
                                    </div>
                                    <div className="text-[9px] font-semibold text-brand-700/80 print:hidden">
                                      Editar turno
                                    </div>
                                  </div>
                                </td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* Pie de firmas exclusivo para impresión */}
                  <div className="hidden print:grid grid-cols-2 gap-16 mt-10 pt-4 px-4 text-center text-[11px] text-neutral-800">
                    <div>
                      <div className="border-t border-neutral-800 pt-1.5 font-bold">
                        Responsable de Despacho / Operaciones
                      </div>
                      <div className="text-[10px] text-neutral-500">Firma y sello</div>
                    </div>
                    <div>
                      <div className="border-t border-neutral-800 pt-1.5 font-bold">
                        Gerencia / Administración — {currentCoop?.nombre || 'Cooperativa'}
                      </div>
                      <div className="text-[10px] text-neutral-500">Visto bueno y autorización ANT</div>
                    </div>
                  </div>
                </div>
              </div>

              {vistaHoja === 'matriz' ? null : vistaHoja === 'tablero' ? (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {hojaGrupo.dias.map((dia) => (
                    <div
                      key={dia.fecha}
                      className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden flex flex-col"
                    >
                      <div className="px-4 py-3 border-b border-neutral-200 bg-neutral-50 flex items-center justify-between">
                        <div className="text-sm font-black text-neutral-900">
                          Día {dia.diaNumero} — {dia.fecha}
                        </div>
                        <Badge variant="neutral">{dia.asignaciones.length} turnos</Badge>
                      </div>

                      <div className="p-3 space-y-3 flex-1">
                        {dia.asignaciones.map((asig) => (
                          <div
                            key={`${dia.fecha}-${asig.frecuenciaId}`}
                            className="p-3 rounded-xl border border-neutral-200 bg-neutral-50/50 space-y-2 text-xs"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <input
                                type="date"
                                value={asig.fecha || dia.fecha}
                                disabled={hojaGrupo.estado === 'APROBADA'}
                                onChange={(e) =>
                                  handleEditarDetalleHoja(dia.fecha, asig.frecuenciaId, {
                                    fecha: e.target.value,
                                  })
                                }
                                className="text-[11px] font-bold border border-neutral-300 rounded px-2 py-1 bg-white disabled:bg-neutral-100"
                              />
                              <input
                                type="time"
                                value={asig.hora}
                                disabled={hojaGrupo.estado === 'APROBADA'}
                                onChange={(e) =>
                                  handleEditarDetalleHoja(dia.fecha, asig.frecuenciaId, {
                                    hora: e.target.value,
                                  })
                                }
                                className="text-[11px] font-bold border border-neutral-300 rounded px-2 py-1 bg-white disabled:bg-neutral-100"
                              />
                            </div>

                            <div className="grid grid-cols-2 gap-1.5">
                              <input
                                type="text"
                                value={asig.origen}
                                disabled={hojaGrupo.estado === 'APROBADA'}
                                onChange={(e) =>
                                  handleEditarDetalleHoja(dia.fecha, asig.frecuenciaId, {
                                    origen: e.target.value,
                                  })
                                }
                                placeholder="Origen"
                                className="text-xs font-bold border border-neutral-300 rounded px-2 py-1 bg-white disabled:bg-neutral-100"
                              />
                              <input
                                type="text"
                                value={asig.destino}
                                disabled={hojaGrupo.estado === 'APROBADA'}
                                onChange={(e) =>
                                  handleEditarDetalleHoja(dia.fecha, asig.frecuenciaId, {
                                    destino: e.target.value,
                                  })
                                }
                                placeholder="Destino"
                                className="text-xs font-bold border border-neutral-300 rounded px-2 py-1 bg-white disabled:bg-neutral-100"
                              />
                            </div>

                            <div>
                              <select
                                value={asig.busId}
                                disabled={hojaGrupo.estado === 'APROBADA'}
                                onChange={(e) =>
                                  handleCambiarBusHoja(dia.fecha, asig.frecuenciaId, e.target.value)
                                }
                                className="w-full text-xs font-bold border border-neutral-300 rounded-lg px-2.5 py-1.5 bg-white disabled:bg-neutral-100"
                              >
                                {coopBuses
                                  .filter((b) => b.activo)
                                  .map((b) => {
                                    const enParada = dia.busesEnParada.some((p) => p.busId === b.id);
                                    return (
                                      <option key={b.id} value={b.id}>
                                        Disco #{b.numero} - {b.placa}
                                        {enParada ? ' (En parada)' : ''}
                                      </option>
                                    );
                                  })}
                              </select>
                            </div>
                          </div>
                        ))}
                      </div>

                      <div className="px-4 py-2.5 border-t border-neutral-200 bg-warning-50/70 text-[11px] text-warning-900 font-semibold">
                        En parada:{' '}
                        {dia.busesEnParada.length > 0
                          ? dia.busesEnParada.map((b) => `#${b.numeroBus} (${b.placa})`).join(', ')
                          : 'Ninguno'}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                hojaGrupo.dias.map((dia) => (
                  <div
                    key={dia.fecha}
                    className="bg-white rounded-2xl shadow-sm border border-neutral-200 overflow-hidden"
                  >
                    <div className="px-5 py-3 border-b border-neutral-200 bg-neutral-50 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <div className="text-sm font-black text-neutral-900">
                        Día {dia.diaNumero} — {dia.fecha}
                      </div>
                      <div className="text-xs text-neutral-600">
                        En parada:{' '}
                        {dia.busesEnParada.length > 0
                          ? dia.busesEnParada.map((b) => `Disco #${b.numeroBus} (${b.placa})`).join(', ')
                          : 'Ninguno'}
                      </div>
                    </div>

                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-xs">
                        <thead className="bg-neutral-50 text-neutral-600 uppercase border-b border-neutral-200">
                          <tr>
                            <th className="py-3 px-4">Fecha</th>
                            <th className="py-3 px-4">Hora</th>
                            <th className="py-3 px-4">Origen</th>
                            <th className="py-3 px-4">Destino</th>
                            <th className="py-3 px-4">Bus Asignado (ComboBox)</th>
                            <th className="py-3 px-4 text-center">Capacidad</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-neutral-100 font-medium">
                          {dia.asignaciones.map((asig) => (
                            <tr key={`${dia.fecha}-${asig.frecuenciaId}`} className="hover:bg-neutral-50/60">
                              <td className="py-2.5 px-4">
                                <input
                                  type="date"
                                  value={asig.fecha || dia.fecha}
                                  disabled={hojaGrupo.estado === 'APROBADA'}
                                  onChange={(e) =>
                                    handleEditarDetalleHoja(dia.fecha, asig.frecuenciaId, {
                                      fecha: e.target.value,
                                    })
                                  }
                                  className="text-xs font-bold border border-neutral-300 rounded px-2 py-1 bg-white disabled:bg-neutral-100"
                                />
                              </td>
                              <td className="py-2.5 px-4">
                                <input
                                  type="time"
                                  value={asig.hora}
                                  disabled={hojaGrupo.estado === 'APROBADA'}
                                  onChange={(e) =>
                                    handleEditarDetalleHoja(dia.fecha, asig.frecuenciaId, {
                                      hora: e.target.value,
                                    })
                                  }
                                  className="text-xs font-bold border border-neutral-300 rounded px-2 py-1 bg-white disabled:bg-neutral-100"
                                />
                              </td>
                              <td className="py-2.5 px-4">
                                <input
                                  type="text"
                                  value={asig.origen}
                                  disabled={hojaGrupo.estado === 'APROBADA'}
                                  onChange={(e) =>
                                    handleEditarDetalleHoja(dia.fecha, asig.frecuenciaId, {
                                      origen: e.target.value,
                                    })
                                  }
                                  className="text-xs font-bold border border-neutral-300 rounded px-2 py-1 bg-white disabled:bg-neutral-100 w-28"
                                />
                              </td>
                              <td className="py-2.5 px-4">
                                <input
                                  type="text"
                                  value={asig.destino}
                                  disabled={hojaGrupo.estado === 'APROBADA'}
                                  onChange={(e) =>
                                    handleEditarDetalleHoja(dia.fecha, asig.frecuenciaId, {
                                      destino: e.target.value,
                                    })
                                  }
                                  className="text-xs font-bold border border-neutral-300 rounded px-2 py-1 bg-white disabled:bg-neutral-100 w-28"
                                />
                              </td>
                              <td className="py-2.5 px-4">
                                <select
                                  value={asig.busId}
                                  disabled={hojaGrupo.estado === 'APROBADA'}
                                  onChange={(e) =>
                                    handleCambiarBusHoja(dia.fecha, asig.frecuenciaId, e.target.value)
                                  }
                                  className="text-xs font-bold border border-neutral-300 rounded-lg px-2.5 py-1.5 bg-white disabled:bg-neutral-100"
                                >
                                  {coopBuses
                                    .filter((b) => b.activo)
                                    .map((b) => {
                                      const enParada = dia.busesEnParada.some((p) => p.busId === b.id);
                                      return (
                                        <option key={b.id} value={b.id}>
                                          Disco #{b.numero} - {b.placa}
                                          {enParada ? ' (En parada)' : ''}
                                        </option>
                                      );
                                    })}
                                </select>
                                {asig.editadoManual && (
                                  <span className="ml-2 text-[11px] font-bold text-brand-700">
                                    Editado
                                  </span>
                                )}
                              </td>
                              <td className="py-2.5 px-4 text-center">{asig.capacidad} pasj.</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                ))
              )}
            </div>
            );
          })()}
        </div>
      )}

      {/* Modal Editar Celda de Hoja de Ruta (Matriz Buses × Días) */}
      {celdaEditando && hojaGrupo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 print:hidden">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-lg font-black text-neutral-900">
                  Editar Turno — Disco #{celdaEditando.busNumero}
                </h3>
                <p className="text-xs text-neutral-500">
                  Placa {celdaEditando.placa} · {celdaEditando.diaEtiqueta}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCeldaEditando(null)}
                className="text-neutral-400 hover:text-neutral-700 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">
                  Asignar o cambiar frecuencia
                </label>
                <div className="space-y-1.5 max-h-44 overflow-y-auto">
                  {coopFrecuencias
                    .filter((f) => f.activa)
                    .map((frec) => {
                      const esActual = celdaEditando.frecuenciaIdActual === frec.id;
                      return (
                        <button
                          key={frec.id}
                          type="button"
                          onClick={() =>
                            handleAplicarEdicionCelda('ASIGNAR_FRECUENCIA', {
                              frecuenciaId: frec.id,
                            })
                          }
                          className={`w-full text-left px-3 py-2 rounded-xl border text-xs transition-colors flex items-center justify-between ${
                            esActual
                              ? 'border-brand-500 bg-brand-50 text-brand-900 font-bold'
                              : 'border-neutral-200 hover:bg-neutral-50 text-neutral-800'
                          }`}
                        >
                          <span>
                            <strong>{frec.hora}</strong> · {frec.origen} → {frec.destino}
                          </span>
                          {esActual && <span className="text-[10px] font-black">Actual</span>}
                        </button>
                      );
                    })}
                </div>
              </div>

              {celdaEditando.frecuenciaIdActual && (
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">
                    Intercambiar con otro bus del grupo
                  </label>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      if (e.target.value) {
                        handleAplicarEdicionCelda('CAMBIAR_BUS', {
                          nuevoBusId: e.target.value,
                        });
                      }
                    }}
                    className="w-full text-xs border border-neutral-300 rounded-xl px-3 py-2 bg-white"
                  >
                    <option value="">-- Seleccionar bus para intercambio --</option>
                    {(busesDelGrupo.filter((b) => b.activo).length > 0
                      ? busesDelGrupo.filter((b) => b.activo)
                      : coopBuses.filter((b) => b.activo)
                    )
                      .filter((b) => b.id !== celdaEditando.busId)
                      .map((b) => (
                        <option key={b.id} value={b.id}>
                          Disco #{b.numero} ({b.placa})
                        </option>
                      ))}
                  </select>
                </div>
              )}

              <div className="pt-2 border-t border-neutral-100 flex gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => handleAplicarEdicionCelda('PARADA')}
                  className="w-full border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100 font-bold"
                >
                  Marcar como PARADA / DESCANSO
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setCeldaEditando(null)}
                >
                  Cerrar
                </Button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal / Wizard de Registro y Edición de Bus (ECU-3 / #67) */}
      {showBusModal && (
        <BusCreationWizard
          key={busToEdit ? `edit-${busToEdit.id}` : `nuevo-${busModalKey}`}
          cooperativaId={selectedCoopId}
          busToEdit={busToEdit}
          isOpen={showBusModal}
          onClose={() => {
            setShowBusModal(false);
            setBusToEdit(null);
            setBusModalKey(Date.now());
          }}
          onSuccess={(savedBus) => {
            setBuses((prev) => {
              const index = prev.findIndex((b) => b.id === savedBus.id);
              if (index >= 0) {
                const copia = [...prev];
                copia[index] = savedBus;
                return copia;
              }
              return [savedBus, ...prev];
            });
            setShowBusModal(false);
            setBusToEdit(null);
            setBusModalKey(Date.now());
          }}
        />
      )}

      {/* Modal Registrar Frecuencia */}
      {showFrecModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-xl font-black text-neutral-900 mb-4">Nueva Frecuencia ANT</h3>
            {frecError && (
              <div className="mb-3 rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">
                {frecError}
              </div>
            )}
            <form onSubmit={handleCreateFrecuencia} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Origen</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Ambato"
                    value={frecOrigen}
                    onChange={(e) => setFrecOrigen(e.target.value)}
                    className="w-full text-sm border border-neutral-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Destino</label>
                  <input
                    type="text"
                    required
                    placeholder="Ej: Quito"
                    value={frecDestino}
                    onChange={(e) => setFrecDestino(e.target.value)}
                    className="w-full text-sm border border-neutral-300 rounded-lg px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Hora Salida</label>
                  <input
                    type="time"
                    required
                    value={frecHora}
                    onChange={(e) => setFrecHora(e.target.value)}
                    className="w-full text-sm border border-neutral-300 rounded-lg px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Precio Base ($)</label>
                  <input
                    type="number"
                    min="0.25"
                    step="0.25"
                    required
                    value={frecPrecio}
                    onChange={(e) => setFrecPrecio(Number(e.target.value))}
                    className="w-full text-sm border border-neutral-300 rounded-lg px-3 py-2"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Duración Estimada</label>
                  <input
                    type="text"
                    placeholder="Ej: 7h 30m, 450 o 07:30"
                    value={frecDuracion}
                    onChange={(e) => setFrecDuracion(e.target.value)}
                    className="w-full text-sm border border-neutral-300 rounded-lg px-3 py-2"
                  />
                  {(() => {
                    const preview = parsearDuracionAMinutos(frecDuracion);
                    if (!frecDuracion.trim()) {
                      return (
                        <p className="mt-1 text-[10px] text-neutral-400">
                          Acepta minutos (450) o 7h 30m, 7h, 45m, 07:30.
                        </p>
                      );
                    }
                    return preview.error ? (
                      <p className="mt-1 text-[10px] font-semibold text-red-600">
                        {preview.error}
                      </p>
                    ) : (
                      <p className="mt-1 text-[10px] font-semibold text-emerald-700">
                        Se guardará como {preview.minutos} min.
                      </p>
                    );
                  })()}
                </div>
                <div>
                  <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Grupo (Hojas de Ruta)</label>
                  <select
                    value={frecGrupoId}
                    onChange={(e) => setFrecGrupoId(e.target.value)}
                    className="w-full text-sm border border-neutral-300 rounded-lg px-3 py-2 bg-white"
                  >
                    <option value="">Sin asignar aún</option>
                    {grupos.map((g) => (
                      <option key={g.id} value={g.id}>
                        {g.nombre}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Resolución ANT</label>
                <input
                  type="text"
                  placeholder="Ej: ANT-2026-EXP-1140"
                  value={frecResolucion}
                  onChange={(e) => setFrecResolucion(e.target.value)}
                  className="w-full text-sm border border-neutral-300 rounded-lg px-3 py-2 font-mono"
                />
              </div>

              <div className="flex gap-2 pt-4">
                <Button type="submit" variant="primary" className="w-full" disabled={savingFrec}>
                  {savingFrec ? 'Guardando...' : 'Crear Frecuencia'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  disabled={savingFrec}
                  onClick={() => {
                    setShowFrecModal(false);
                    setFrecError(null);
                  }}
                >
                  Cancelar
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Programar Despacho */}
      {showRutaModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-xl font-black text-neutral-900 mb-4">Programar Viaje</h3>
            <form onSubmit={handleCreateRuta} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Fecha de Salida</label>
                <input
                  type="date"
                  required
                  value={rutaFecha}
                  onChange={(e) => setRutaFecha(e.target.value)}
                  className="w-full text-sm border border-neutral-300 rounded-lg px-3 py-2"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Frecuencia</label>
                <select
                  required
                  value={rutaFrecId}
                  onChange={(e) => setRutaFrecId(e.target.value)}
                  className="w-full text-sm border border-neutral-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="">Selecciona una frecuencia autorizada</option>
                  {coopFrecuencias
                    .filter((f) => f.activa)
                    .map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.origen} ➔ {f.destino} ({f.hora})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Bus Asignado</label>
                <select
                  required
                  value={rutaBusId}
                  onChange={(e) => setRutaBusId(e.target.value)}
                  className="w-full text-sm border border-neutral-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="">Selecciona una unidad de transporte</option>
                  {coopBuses
                    .filter((b) => b.activo)
                    .map((b) => (
                      <option key={b.id} value={b.id}>
                        Disco #{b.numero} - {b.placa} ({b.capacidad} asientos - {b.tipoBus || 'INTERPROVINCIAL'})
                      </option>
                    ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-neutral-700 uppercase mb-1">Chofer Designado</label>
                <select
                  value={rutaChoferId}
                  onChange={(e) => setRutaChoferId(e.target.value)}
                  className="w-full text-sm border border-neutral-300 rounded-lg px-3 py-2 bg-white"
                >
                  <option value="">Selecciona un chofer o conductor asignado</option>
                  {choferes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nombre} (CI: {c.cedula})
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex gap-2 pt-4">
                <Button type="submit" variant="primary" className="w-full">
                  Confirmar Despacho
                </Button>
                <Button type="button" variant="outline" onClick={() => setShowRutaModal(false)}>
                  Cancelar
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal de Gestión de Paradas Intermedias (ECU-3 / #67) */}
      {Boolean(frecuenciaParaParadas) && (
        <ParadasFrecuenciaModal
          key={'paradas-' + frecuenciaParaParadas?.id}
          frecuencia={frecuenciaParaParadas}
          isOpen={Boolean(frecuenciaParaParadas)}
          onClose={() => setFrecuenciaParaParadas(null)}
          onParadasUpdated={(frecId, nuevasParadas) => {
            setParadas((prev) => [
              ...prev.filter((p) => p.frecuenciaId !== frecId),
              ...nuevasParadas,
            ]);
          }}
        />
      )}

      {/* Modal de Advertencia Operativa ANT (ECU-3 / #67) */}
      {warningModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4 animate-in fade-in duration-150">
          <div className="bg-white rounded-3xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 text-amber-600">
              <span className="text-3xl">⚠️</span>
              <div>
                <span className="text-[10px] font-black uppercase text-amber-700 tracking-wider">
                  Impacto Operativo Detectado
                </span>
                <h3 className="text-base font-black text-neutral-900 leading-tight">
                  {warningModal.titulo}
                </h3>
              </div>
            </div>

            <p className="text-xs text-neutral-600 leading-relaxed bg-amber-50/60 p-3 rounded-2xl border border-amber-200/70">
              {warningModal.mensaje}
            </p>

            <div className="flex justify-end gap-2 pt-2 border-t border-neutral-100">
              <Button variant="outline" size="sm" onClick={() => setWarningModal(null)}>
                Cancelar Operación
              </Button>
              <Button
                variant="danger"
                size="sm"
                onClick={warningModal.onConfirm}
                className="bg-red-600 hover:bg-red-700 text-white font-bold"
              >
                Confirmar y Deshabilitar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
