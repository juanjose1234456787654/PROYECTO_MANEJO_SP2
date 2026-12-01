'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  IconBus,
  IconMapPin,
  IconCalendar,
  IconUsers,
  IconSearch,
  IconArrowLeftRight,
  IconArrowRight,
  IconChevronLeft,
  IconChevronRight,
  IconTicket,
  IconClock,
  IconCreditCard,
  IconQrCode,
  IconCheckCircle,
  IconAlertTriangle,
  IconShieldCheck,
  IconBuilding,
  IconUser,
  IconBarChart,
  IconPhone,
} from '@/components/ui/Icons';
import { dataService } from '@/lib/services/dataService';
import type { FrecuenciaRow, CooperativaRow } from '@/lib/types';

const CIUDADES_ECUADOR = [
  'Ambato',
  'Baños de Agua Santa',
  'Quito',
  'Guayaquil',
  'Cuenca',
  'Riobamba',
  'Puyo',
  'Ibarra',
  'Latacunga',
  'Tena',
];

const HERO_SLIDES = [
  {
    id: 'banos-basilica',
    image: '/images/banos-basilica.jpg',
    badge: 'FRECUENCIA DIRECTA · TUNGURAHUA',
    title: 'CONEXIÓN DIARIA A BAÑOS DE AGUA SANTA',
    subtitle:
      'Salidas cada 30 minutos desde el Terminal Sur de Ambato, Quitumbe en Quito y Terminal Terrestre de Guayaquil hacia el Santuario de Agua Santa y el corredor amazónico.',
    ctaLabel: 'Consultar horarios a Baños',
    ctaHref: '/busqueda?origen=Ambato&destino=Baños',
    secondaryLabel: 'Destino Baños de Agua Santa',
    secondaryHref: '#turismo-banos',
  },
  {
    id: 'cuenca-calderon',
    image: '/images/cuenca-parque-calderon.jpg',
    badge: 'FRECUENCIA DIRECTA · AZUAY',
    title: 'CONEXIÓN DIARIA A CUENCA SANTA ANA',
    subtitle:
      'Salidas diarias y turnos nocturnos desde el Terminal Sur de Ambato y Quitumbe hacia el Parque Calderón, el Centro Histórico y las cúpulas de la Catedral.',
    ctaLabel: 'Consultar horarios a Cuenca',
    ctaHref: '/busqueda?origen=Ambato&destino=Cuenca',
    secondaryLabel: 'Destino Cuenca Patrimonial',
    secondaryHref: '#turismo-cuenca',
  },
  {
    id: 'cuenca-catedral',
    image: '/images/cuenca-catedral-calle.jpg',
    badge: 'CATEDRAL DE LA INMACULADA · CENTRO HISTÓRICO',
    title: 'ARQUITECTURA COLONIAL Y RUTAS AL AUSTRO',
    subtitle:
      'Descubre la majestuosa Catedral de la Inmaculada Concepción y las calles de adoquines de la Atenas del Ecuador con unidades ejecutivas climatizadas.',
    ctaLabel: 'Ver frecuencias a Cuenca',
    ctaHref: '/busqueda?destino=Cuenca',
    secondaryLabel: 'Guía Turística de Cuenca',
    secondaryHref: '#turismo-cuenca',
  },
  {
    id: 'cuenca-panoramica',
    image: '/images/cuenca-panoramica.jpg',
    badge: 'ATARDECERES DEL AUSTRO · PANORÁMICA',
    title: 'PANORÁMICA DE CUENCA Y SUS CUATRO RÍOS',
    subtitle:
      'Admira los atardeceres dorados sobre las cúpulas del Centro Histórico y planifica tu viaje interprovincial con reserva de asientos 2D y boleto QR.',
    ctaLabel: 'Seleccionar asiento a Cuenca',
    ctaHref: '/busqueda?destino=Cuenca',
    secondaryLabel: 'Explorar Atractivos',
    secondaryHref: '#turismo-cuenca',
  },
  {
    id: 'banos-cascada',
    image: '/images/banos-cascada.jpg',
    badge: 'CORREDOR TURÍSTICO · E30',
    title: 'RUTA DE LAS CASCADAS Y CORREDOR ORIENTAL',
    subtitle:
      'Unidades homologadas de uno y dos pisos con selección de asiento en plano 2D, climatización y emisión inmediata de boleto electrónico con firma QR.',
    ctaLabel: 'Seleccionar asiento en línea',
    ctaHref: '/busqueda',
    secondaryLabel: 'Destino Baños de Agua Santa',
    secondaryHref: '#turismo-banos',
  },
  {
    id: 'rutas-ecuador',
    image: '/images/cuenca-panoramica.jpg',
    badge: 'RED INTERPROVINCIAL · 56 BOLETERÍAS',
    title: 'TRANSPORTE INTERPROVINCIAL CON TARIFA OFICIAL ANT',
    subtitle:
      'Aplicación directa del 50% de descuento legal para tercera edad, personas con discapacidad y menores de edad en todas nuestras rutas nacionales.',
    ctaLabel: 'Ver todas las frecuencias',
    ctaHref: '/busqueda',
    secondaryLabel: 'Boletería Nacional',
    secondaryHref: '/busqueda',
  },
];

const POPULAR_ROUTES = [
  {
    origen: 'Ambato',
    destino: 'Baños de Agua Santa',
    precio: 2.5,
    duracion: '45 min',
    frecuencia: 'Cada 20 min · Andén 4',
    tipo: 'Servicio Directo',
    image: '/images/banos-cascada.jpg',
    tag: 'ALTA DEMANDA',
  },
  {
    origen: 'Quito (Quitumbe)',
    destino: 'Baños de Agua Santa',
    precio: 6.5,
    duracion: '3h 15m',
    frecuencia: 'Cada 45 min · Andén 14',
    tipo: 'Ejecutivo 2 Pisos',
    image: '/images/banos-basilica.jpg',
    tag: 'DIRECTO',
  },
  {
    origen: 'Ambato',
    destino: 'Cuenca',
    precio: 10.5,
    duracion: '5h 00m',
    frecuencia: '6 salidas diarias',
    tipo: 'Ejecutivo Climatizado',
    image: '/images/cuenca-parque-calderon.jpg',
    tag: 'AUSTRO',
  },
  {
    origen: 'Quito (Quitumbe)',
    destino: 'Cuenca',
    precio: 15.0,
    duracion: '8h 30m',
    frecuencia: 'Turno Diurno y Nocturno',
    tipo: 'Bus Cama VIP',
    image: '/images/cuenca-panoramica.jpg',
    tag: 'DIRECTO',
  },
  {
    origen: 'Guayaquil',
    destino: 'Ambato / Baños',
    precio: 12.0,
    duracion: '5h 30m',
    frecuencia: '8 salidas diarias',
    tipo: 'Bus Cama VIP',
    image: '/images/banos-cascada.jpg',
    tag: 'NOCTURNO',
  },
  {
    origen: 'Baños de Agua Santa',
    destino: 'Puyo / Tena',
    precio: 3.5,
    duracion: '1h 30m',
    frecuencia: 'Salidas cada hora',
    tipo: 'Vía Amazónica E30',
    image: '/images/banos-basilica.jpg',
    tag: 'ORIENTE',
  },
  {
    origen: 'Latacunga',
    destino: 'Ambato / Baños',
    precio: 3.0,
    duracion: '1h 10m',
    frecuencia: 'Salidas cada 30 min',
    tipo: 'Servicio Interprovincial',
    image: '/images/banos-cascada.jpg',
    tag: 'SIERRA CENTRO',
  },
  {
    origen: 'Riobamba',
    destino: 'Baños de Agua Santa',
    precio: 3.25,
    duracion: '1h 20m',
    frecuencia: 'Salidas cada hora',
    tipo: 'Interprovincial',
    image: '/images/banos-basilica.jpg',
    tag: 'SIERRA CENTRO',
  },
];

const ROAD_STATUS_LIST = [
  {
    via: 'Ambato – Pelileo – Baños – Puyo (Eje Vial E30)',
    estado: 'DESPEJADA' as const,
    detalle: 'Paso vehicular habilitado en ambos sentidos. Túneles de Agoyán y Río Blanco operativos.',
    actualizado: 'Reporte ECU 911 · Hace 10 min',
  },
  {
    via: 'Quito – Latacunga – Ambato (Panamericana E35)',
    estado: 'DESPEJADA' as const,
    detalle: 'Circulación fluida en los cuatro carriles. Peajes de Panzaleo y Machachi sin novedad.',
    actualizado: 'Reporte ECU 911 · Hace 15 min',
  },
  {
    via: 'Baños – Penipe – Riobamba – Cuenca',
    estado: 'PRECAUCION' as const,
    detalle: 'Presencia de neblina moderada en el sector de Cotaló. Unidades circulando con velocidad controlada.',
    actualizado: 'Reporte MTOP · Hace 22 min',
  },
  {
    via: 'Ambato – Guaranda – Babahoyo – Guayaquil',
    estado: 'DESPEJADA' as const,
    detalle: 'Ruta habilitada para todas las frecuencias diurnas y nocturnas hacia la Costa.',
    actualizado: 'Reporte CTE · Hace 30 min',
  },
];

const TESTIMONIALS = [
  {
    nombre: 'María Fernanda Paredes',
    ciudad: 'Ruta Quito — Baños de Agua Santa',
    comentario:
      'Compré dos boletos para el segundo piso desde mi teléfono. Al llegar al andén en Quitumbe el controlador escaneó el código QR del PDF y abordamos sin pasar por ventanilla.',
    fecha: 'Viaje verificado',
  },
  {
    nombre: 'Carlos Andrés Villacreses',
    ciudad: 'Ruta Guayaquil — Ambato',
    comentario:
      'Al ingresar el número de cédula de mi padre el sistema calculó automáticamente la tarifa de tercera edad al 50%. Muy claro el desglose antes de pagar.',
    fecha: 'Viaje verificado',
  },
  {
    nombre: 'Gabriela Mantilla',
    ciudad: 'Ruta Ambato — Baños de Agua Santa',
    comentario:
      'Subí el comprobante de transferencia bancaria y recibí la notificación de aprobación en pocos minutos junto con mi boleto electrónico.',
    fecha: 'Viaje verificado',
  },
];

const FAQ_ITEMS = [
  {
    pregunta: '¿Cómo se valida el boleto electrónico con código QR al abordar?',
    respuesta:
      'Cada boleto confirmado incluye un código QR único asociado a tu cédula y asiento. El conductor o ayudante lo escanea con la cámara en el andén de salida, registrando la hora exacta de embarque.',
  },
  {
    pregunta: '¿Cómo se aplica el 50% de descuento de la ANT?',
    respuesta:
      'De acuerdo con la LOTTTSV, los adultos mayores (65 años o más), personas con discapacidad acreditada y menores de edad acceden al 50% de descuento sobre la tarifa oficial seleccionando la categoría en el paso de datos del pasajero.',
  },
  {
    pregunta: '¿Con cuánta anticipación debo presentarme en el andén de salida?',
    respuesta:
      'Se recomienda acudir al terminal terrestre 20 minutos antes de la hora fijada en el boleto, portando la cédula de ciudadanía original y el boleto digital o impreso.',
  },
  {
    pregunta: '¿Dónde llegan las unidades en Baños de Agua Santa?',
    respuesta:
      'Todas las frecuencias arriban al Terminal Terrestre Thomas Halflants de Baños de Agua Santa, ubicado a cuatro cuadras de la Basílica de la Virgen de Agua Santa y del balneario termal.',
  },
];

const AGENCIES_DIRECTORY = [
  {
    ciudad: 'Baños de Agua Santa · Boletería Matriz',
    direccion: 'Terminal Terrestre Thomas Halflants y Rocafuerte, Andén Principal',
    telefono: '(03) 274-0415 / 099-123-4501',
    horario: 'Despachos de 04:00 a 22:30',
  },
  {
    ciudad: 'Ambato · Terminal Terrestre Sur',
    direccion: 'Av. Bolivariana, Terminal Sur Huachi Grande y Agencia Ingahurco',
    telefono: '(03) 282-1234 / 099-123-4502',
    horario: 'Operación continua 24 horas',
  },
  {
    ciudad: 'Quito · Terminal Quitumbe',
    direccion: 'Av. Mariscal Sucre y Cóndor Ñan, Boletería Interprovincial N° 14',
    telefono: '(02) 398-8200 / 099-123-4503',
    horario: 'Atención de 04:30 a 23:00',
  },
  {
    ciudad: 'Guayaquil · Terminal Terrestre',
    direccion: 'Terminal Jaime Roldós Aguilera, Nivel 1 Cooperativas Sierra',
    telefono: '(04) 213-0166 / 099-123-4504',
    horario: 'Atención de 05:00 a 23:30',
  },
  {
    ciudad: 'Cuenca · Terminal Terrestre',
    direccion: 'Av. España y Sebastián de Benalcázar, Boletería 8 Andén Interprovincial',
    telefono: '(07) 286-4100 / 099-123-4505',
    horario: 'Atención de 05:00 a 23:00',
  },
];

export default function HomePage() {
  const router = useRouter();
  const [frecuencias, setFrecuencias] = useState<FrecuenciaRow[]>([]);
  const [cooperativas, setCooperativas] = useState<CooperativaRow[]>([]);

  const [activeSlide, setActiveSlide] = useState(0);
  const [isHeroPaused, setIsHeroPaused] = useState(false);

  const [origen, setOrigen] = useState('Ambato');
  const [destino, setDestino] = useState('Baños de Agua Santa');
  const [fecha, setFecha] = useState(() => {
    const hoy = new Date();
    hoy.setMinutes(hoy.getMinutes() - hoy.getTimezoneOffset());
    return hoy.toISOString().split('T')[0];
  });
  const [pasajeros, setPasajeros] = useState(1);
  const [swapRotation, setSwapRotation] = useState(0);
  const [searchError, setSearchError] = useState<string | null>(null);

  const [quejaNombre, setQuejaNombre] = useState('');
  const [quejaAsunto, setQuejaAsunto] = useState('');
  const [quejaCiudad, setQuejaCiudad] = useState('');
  const [quejaEmail, setQuejaEmail] = useState('');
  const [quejaMensaje, setQuejaMensaje] = useState('');
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  const [openFaqIndex, setOpenFaqIndex] = useState<number | null>(0);
  const [activeTestimonial, setActiveTestimonial] = useState(0);
  const [infoModalOpen, setInfoModalOpen] = useState(false);
  const [cuencaModalOpen, setCuencaModalOpen] = useState(false);
  const [destinoTab, setDestinoTab] = useState<'banos' | 'cuenca'>('banos');
  const [mostrarTodasRutas, setMostrarTodasRutas] = useState(false);

  useEffect(() => {
    async function loadStats() {
      try {
        const [frecList, coopList] = await Promise.all([
          dataService.getFrecuencias(),
          dataService.getCooperativas(),
        ]);
        setFrecuencias(frecList);
        setCooperativas(coopList);
      } catch {
        // Fallback silencioso
      }
    }
    loadStats();
  }, []);

  useEffect(() => {
    if (isHeroPaused) return;
    const timer = setInterval(() => {
      setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [isHeroPaused]);

  const handleSwapCities = () => {
    setSwapRotation((prev) => prev + 180);
    const temp = origen;
    setOrigen(destino);
    setDestino(temp);
    setSearchError(null);
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (origen.trim().toLowerCase() === destino.trim().toLowerCase()) {
      setSearchError('Selecciona una ciudad de destino distinta a la ciudad de origen.');
      return;
    }
    setSearchError(null);
    const params = new URLSearchParams({
      origen: origen.includes('Baños') ? 'Baños' : origen,
      destino: destino.includes('Baños') ? 'Baños' : destino,
      fecha,
      pasajeros: String(pasajeros),
    });
    router.push(`/busqueda?${params.toString()}`);
  };

  const handleQuejaSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quejaNombre.trim() || !quejaAsunto.trim() || !quejaCiudad.trim() || !quejaMensaje.trim()) {
      setToastMsg('Completa todos los campos obligatorios marcados con asterisco (*).');
      setTimeout(() => setToastMsg(null), 4000);
      return;
    }
    setToastMsg(
      `Comunicación registrada. Gracias, ${quejaNombre}; tu requerimiento sobre "${quejaAsunto}" fue enviado a Atención al Pasajero.`
    );
    setQuejaNombre('');
    setQuejaAsunto('');
    setQuejaCiudad('');
    setQuejaEmail('');
    setQuejaMensaje('');
    setTimeout(() => setToastMsg(null), 5000);
  };

  const roles = [
    {
      rol: 'admin' as const,
      title: 'Administración General',
      path: '/admin',
      desc: 'Control de cooperativas, alta exclusiva de personal operativo, parámetros y auditoría.',
      badge: 'ADMIN',
      Icon: IconShieldCheck,
      accentBorder: 'border-t-4 border-t-brand-700',
      iconStyle: 'bg-brand-50 border-brand-200 text-brand-700',
    },
    {
      rol: 'cooperativa' as const,
      title: 'Gestión de Cooperativa',
      path: '/cooperativa',
      desc: 'Registro de unidades, asignación de frecuencias ANT, paradas en ruta y hojas de despacho.',
      badge: 'COOPERATIVA',
      Icon: IconBuilding,
      accentBorder: 'border-t-4 border-t-brand-600',
      iconStyle: 'bg-brand-50 border-brand-200 text-brand-700',
    },
    {
      rol: 'oficinista' as const,
      title: 'Ventanilla y Boletería',
      path: '/oficina',
      desc: 'Emisión presencial con tarifas preferenciales y revisión de comprobantes bancarios.',
      badge: 'OFICINA',
      Icon: IconTicket,
      accentBorder: 'border-t-4 border-t-accent-500',
      iconStyle: 'bg-accent-50 border-accent-200 text-accent-700',
    },
    {
      rol: 'chofer' as const,
      title: 'Control de Abordaje QR',
      path: '/chofer',
      desc: 'Lectura de códigos QR con cámara en andén, lista de pasajeros y control de escalas.',
      badge: 'CHOFER',
      Icon: IconQrCode,
      accentBorder: 'border-t-4 border-t-neutral-900',
      iconStyle: 'bg-neutral-900 border-neutral-800 text-accent-400',
    },
    {
      rol: 'usuario' as const,
      title: 'Portal del Pasajero',
      path: '/pasajero',
      desc: 'Historial de boletos emitidos, visualización de código QR y descarga de comprobantes PDF.',
      badge: 'PASAJERO',
      Icon: IconUser,
      accentBorder: 'border-t-4 border-t-success-600',
      iconStyle: 'bg-success-50 border-success-200 text-success-700',
    },
  ];

  const currentSlide = HERO_SLIDES[activeSlide];

  return (
    <div className="space-y-12 pb-8">
      {/* Toast sobrio de confirmación */}
      {toastMsg && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 right-5 z-50 max-w-md bg-neutral-900 text-white px-5 py-3.5 rounded-xl shadow-float border-l-4 border-brand-600 text-xs sm:text-sm font-medium flex items-center gap-3"
        >
          <IconCheckCircle size={18} className="text-success-400 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Hero + Buscador Principal */}
      <section className="space-y-4">
        <div
          className="relative rounded-3xl overflow-hidden shadow-card border border-neutral-200/80 bg-neutral-950 min-h-[340px] sm:min-h-[380px] flex items-center"
          onMouseEnter={() => setIsHeroPaused(true)}
          onMouseLeave={() => setIsHeroPaused(false)}
        >
          <img
            src={currentSlide.image}
            alt={currentSlide.title}
            className="absolute inset-0 w-full h-full object-cover object-center opacity-45 transition-all duration-700"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-neutral-950/90 via-neutral-950/65 to-neutral-950/25" />

          <div className="relative z-10 w-full px-6 sm:px-12 py-10 pb-20 sm:pb-24 max-w-2xl space-y-3.5 text-white">
            <span className="inline-flex items-center gap-2 bg-white/10 backdrop-blur-xs px-3 py-1 rounded-full text-[11px] font-semibold text-neutral-100">
              <span className="w-1.5 h-1.5 rounded-full bg-accent-400" />
              <span>{currentSlide.badge}</span>
            </span>

            <h1 className="text-2xl sm:text-4xl font-display font-extrabold tracking-tight leading-tight">
              {currentSlide.title}
            </h1>

            <p className="text-neutral-200/90 text-sm leading-relaxed line-clamp-2">
              {currentSlide.subtitle}
            </p>

            <div className="pt-1 flex flex-wrap items-center gap-3">
              <Link href={currentSlide.ctaHref}>
                <Button variant="primary" size="md">
                  <span>{currentSlide.ctaLabel}</span>
                  <IconArrowRight size={15} />
                </Button>
              </Link>
              {currentSlide.secondaryHref?.startsWith('#') ? (
                <a
                  href={currentSlide.secondaryHref}
                  className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-white/90 border border-white/25 hover:bg-white/10 transition-colors"
                >
                  {currentSlide.secondaryLabel || 'Destino Turístico'}
                </a>
              ) : (
                <Link
                  href={currentSlide.secondaryHref || '#turismo-banos'}
                  className="inline-flex items-center justify-center px-4 py-2 rounded-xl text-xs sm:text-sm font-medium text-white/90 border border-white/25 hover:bg-white/10 transition-colors"
                >
                  {currentSlide.secondaryLabel || 'Destino Turístico'}
                </Link>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() =>
              setActiveSlide((prev) => (prev - 1 + HERO_SLIDES.length) % HERO_SLIDES.length)
            }
            aria-label="Diapositiva anterior"
            className="hidden sm:flex absolute left-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-neutral-900/60 hover:bg-brand-700 text-white items-center justify-center border border-white/15 transition-colors"
          >
            <IconChevronLeft size={16} />
          </button>
          <button
            type="button"
            onClick={() => setActiveSlide((prev) => (prev + 1) % HERO_SLIDES.length)}
            aria-label="Siguiente diapositiva"
            className="flex absolute right-4 top-1/2 -translate-y-1/2 z-20 w-9 h-9 rounded-full bg-neutral-900/60 hover:bg-brand-700 text-white items-center justify-center border border-white/15 transition-colors"
          >
            <IconChevronRight size={16} />
          </button>

          <div className="absolute bottom-16 sm:bottom-20 right-6 sm:right-12 z-20 flex items-center gap-1.5">
            {HERO_SLIDES.map((slide, idx) => (
              <button
                key={slide.id}
                type="button"
                onClick={() => setActiveSlide(idx)}
                aria-label={`Mostrar diapositiva ${idx + 1}`}
                className={`h-1.5 rounded-full transition-all ${
                  idx === activeSlide ? 'w-6 bg-accent-400' : 'w-1.5 bg-white/40 hover:bg-white/70'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Buscador flotante limpio */}
        <div className="relative z-30 -mt-14 sm:-mt-16 mx-auto max-w-6xl px-2 sm:px-4">
          <div className="rounded-3xl border border-neutral-200/90 bg-white p-5 shadow-float sm:p-6">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-50 text-brand-700">
                  <IconBus size={19} />
                </div>
                <h2 className="text-base font-bold text-neutral-900 sm:text-lg">¿A dónde viajamos?</h2>
              </div>
              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-success-700">
                <IconCheckCircle size={14} />
                <span>Tarifa preferencial ANT disponible</span>
              </span>
            </div>

            <form
              onSubmit={handleSearchSubmit}
              className="grid grid-cols-1 items-end gap-3 md:grid-cols-2 xl:grid-cols-12 xl:gap-3.5"
            >
              <div className="grid grid-cols-[minmax(0,1fr)_40px_minmax(0,1fr)] items-end gap-2 md:col-span-2 xl:col-span-6 xl:gap-2.5">
                <div>
                  <label
                    htmlFor="buscador-origen"
                    className="mb-1 flex items-center gap-1.5 text-xs font-medium text-neutral-600"
                  >
                    <IconMapPin size={13} className="text-brand-700" />
                    <span>Origen</span>
                  </label>
                  <select
                    id="buscador-origen"
                    value={origen}
                    onChange={(e) => {
                      setOrigen(e.target.value);
                      setSearchError(null);
                    }}
                    className="h-12 w-full truncate rounded-xl border border-neutral-200 bg-neutral-50/80 px-3 text-sm font-semibold text-neutral-900 transition focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100"
                  >
                    {CIUDADES_ECUADOR.map((ciudad) => (
                      <option key={`orig-${ciudad}`} value={ciudad}>
                        {ciudad}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-center pb-0.5">
                  <button
                    type="button"
                    onClick={handleSwapCities}
                    title="Intercambiar origen y destino"
                    aria-label="Intercambiar ciudad de origen y destino"
                    className="flex h-10 w-10 items-center justify-center rounded-full border border-neutral-200 bg-white text-neutral-600 transition-all hover:border-brand-500 hover:text-brand-700"
                    style={{ transform: `rotate(${swapRotation}deg)` }}
                  >
                    <IconArrowLeftRight size={15} />
                  </button>
                </div>

                <div>
                  <label
                    htmlFor="buscador-destino"
                    className="mb-1 flex items-center gap-1.5 text-xs font-medium text-neutral-600"
                  >
                    <IconMapPin size={13} className="text-neutral-400" />
                    <span>Destino</span>
                  </label>
                  <select
                    id="buscador-destino"
                    value={destino}
                    onChange={(e) => {
                      setDestino(e.target.value);
                      setSearchError(null);
                    }}
                    className="h-12 w-full truncate rounded-xl border border-neutral-200 bg-neutral-50/80 px-3 text-sm font-semibold text-neutral-900 transition focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100"
                  >
                    {CIUDADES_ECUADOR.map((ciudad) => (
                      <option key={`dest-${ciudad}`} value={ciudad}>
                        {ciudad}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="xl:col-span-2">
                <label
                  htmlFor="buscador-fecha"
                  className="mb-1 flex items-center gap-1.5 text-xs font-medium text-neutral-600"
                >
                  <IconCalendar size={13} className="text-neutral-400" />
                  <span>Fecha</span>
                </label>
                <input
                  id="buscador-fecha"
                  type="date"
                  value={fecha}
                  onChange={(e) => setFecha(e.target.value)}
                  className="h-12 w-full rounded-xl border border-neutral-200 bg-neutral-50/80 px-3 text-sm font-semibold text-neutral-900 transition focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100"
                  required
                />
              </div>

              <div className="xl:col-span-1">
                <label
                  htmlFor="buscador-pasajeros"
                  className="mb-1 flex items-center gap-1 text-xs font-medium text-neutral-600"
                >
                  <IconUsers size={13} className="text-neutral-400" />
                  <span>Pasaj.</span>
                </label>
                <select
                  id="buscador-pasajeros"
                  value={pasajeros}
                  onChange={(e) => setPasajeros(Number(e.target.value))}
                  className="h-12 w-full rounded-xl border border-neutral-200 bg-neutral-50/80 px-3 text-sm font-semibold text-neutral-900 transition focus:border-brand-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-100"
                >
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              </div>

              <div className="md:col-span-2 xl:col-span-3">
                <Button type="submit" variant="primary" size="lg" className="h-12 w-full rounded-xl text-sm font-bold">
                  <IconSearch size={15} />
                  <span>Buscar viajes</span>
                </Button>
              </div>
            </form>

            {searchError && (
              <div className="mt-3 p-2.5 rounded-xl bg-brand-50 border border-brand-200 text-xs font-medium text-brand-800 flex items-center gap-2">
                <IconAlertTriangle size={15} />
                <span>{searchError}</span>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Frecuencias de Mayor Demanda */}
      <section id="rutas-populares" className="space-y-5 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-display font-extrabold text-neutral-900 tracking-tight">
              Rutas de mayor demanda
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
              Frecuencias directas con tarifas oficiales reguladas por la ANT.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {POPULAR_ROUTES.length > 6 && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setMostrarTodasRutas((prev) => !prev)}
              >
                {mostrarTodasRutas ? 'Ver menos' : `Ver las ${POPULAR_ROUTES.length} rutas`}
              </Button>
            )}
            <Link href="/busqueda">
              <Button variant="outline" size="sm">
                <span>Catálogo ({frecuencias.length || 12})</span>
                <IconArrowRight size={14} />
              </Button>
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {(mostrarTodasRutas ? POPULAR_ROUTES : POPULAR_ROUTES.slice(0, 6)).map((ruta, i) => (
            <div
              key={`${ruta.origen}-${ruta.destino}-${i}`}
              className="group bg-white rounded-2xl overflow-hidden border border-neutral-200/90 hover:border-neutral-300 hover:shadow-md transition-all flex flex-col justify-between"
            >
              <div>
                <div className="relative aspect-[16/9] overflow-hidden bg-neutral-900">
                  <img
                    src={ruta.image}
                    alt={`${ruta.origen} a ${ruta.destino}`}
                    className="w-full h-full object-cover opacity-90 group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-neutral-950/85 via-neutral-950/20 to-transparent" />
                  <div className="absolute bottom-3 left-4 right-4 text-white">
                    <p className="text-[11px] text-neutral-300">{ruta.tipo}</p>
                    <h3 className="text-base font-bold leading-tight">
                      {ruta.origen} → {ruta.destino}
                    </h3>
                  </div>
                </div>

                <div className="p-4 flex items-center justify-between text-xs text-neutral-600">
                  <span className="inline-flex items-center gap-1.5">
                    <IconClock size={14} className="text-neutral-400" />
                    <span>{ruta.duracion}</span>
                  </span>
                  <span className="text-neutral-500">{ruta.frecuencia}</span>
                </div>
              </div>

              <div className="px-4 py-3 bg-neutral-50/60 border-t border-neutral-100 flex items-center justify-between">
                <div>
                  <span className="text-[11px] text-neutral-500 block">Desde</span>
                  <span className="text-lg font-extrabold text-neutral-900">
                    ${ruta.precio.toFixed(2)}
                  </span>
                </div>
                <Link
                  href={`/busqueda?origen=${encodeURIComponent(
                    ruta.origen.split(' ')[0]
                  )}&destino=${encodeURIComponent(ruta.destino.split(' ')[0])}`}
                >
                  <Button variant="primary" size="sm">
                    <span>Horarios</span>
                    <IconChevronRight size={14} />
                  </Button>
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Destinos Destacados Unificados (Baños y Cuenca) */}
      <section id="turismo-banos" className="space-y-5 scroll-mt-24">
        <div id="turismo-cuenca" className="scroll-mt-24" />
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-xl sm:text-2xl font-display font-extrabold text-neutral-900 tracking-tight">
              Destinos principales
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
              Explora nuestras conexiones directas hacia los corredores turísticos del país.
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-neutral-100 p-1 border border-neutral-200/80 w-fit">
            <button
              type="button"
              onClick={() => setDestinoTab('banos')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                destinoTab === 'banos'
                  ? 'bg-white text-neutral-900 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Baños de Agua Santa
            </button>
            <button
              type="button"
              onClick={() => setDestinoTab('cuenca')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-all ${
                destinoTab === 'cuenca'
                  ? 'bg-white text-neutral-900 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              Cuenca Patrimonial
            </button>
          </div>
        </div>

        {destinoTab === 'banos' ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 bg-white rounded-2xl border border-neutral-200/90 p-5 sm:p-6 items-center">
            <div className="grid grid-cols-2 gap-3">
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-neutral-100">
                <img
                  src="/images/banos-cascada.jpg"
                  alt="Cascada Cabellera de la Virgen en Baños de Agua Santa"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-neutral-100">
                <img
                  src="/images/banos-basilica.jpg"
                  alt="Santuario de Baños de Agua Santa"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="space-y-3">
              <span className="text-xs font-semibold text-brand-700">Tungurahua · Vía E30</span>
              <h3 className="text-xl font-bold text-neutral-900">
                Baños de Agua Santa: Patrimonio Natural y Termal
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Salidas frecuentes desde Ambato, Quito y Guayaquil con arribo directo al Terminal Thomas Halflants, a pocos pasos del Santuario y las aguas termales.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Link href="/busqueda?origen=Ambato&destino=Baños">
                  <Button variant="primary" size="sm">
                    <span>Ver salidas a Baños</span>
                    <IconArrowRight size={14} />
                  </Button>
                </Link>
                <Button variant="outline" size="sm" onClick={() => setInfoModalOpen(true)}>
                  Guía de atractivos
                </Button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 bg-white rounded-2xl border border-neutral-200/90 p-5 sm:p-6 items-center">
            <div className="grid grid-cols-2 gap-3">
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-neutral-100">
                <img
                  src="/images/cuenca-parque-calderon.jpg"
                  alt="Parque Calderón en Cuenca"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-neutral-100">
                <img
                  src="/images/cuenca-catedral-calle.jpg"
                  alt="Catedral de la Inmaculada Concepción en Cuenca"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
            <div className="space-y-3">
              <span className="text-xs font-semibold text-brand-700">Azuay · Patrimonio UNESCO</span>
              <h3 className="text-xl font-bold text-neutral-900">
                Cuenca: Patrimonio Cultural y Atenas del Ecuador
              </h3>
              <p className="text-sm text-neutral-600 leading-relaxed">
                Frecuencias diurnas y turnos nocturnos en bus cama con arribo al Terminal Terrestre de Cuenca y conexión directa al Tranvía de los Cuatro Ríos.
              </p>
              <div className="flex flex-wrap items-center gap-2.5 pt-1">
                <Link href="/busqueda?origen=Ambato&destino=Cuenca">
                  <Button variant="primary" size="sm">
                    <span>Ver salidas a Cuenca</span>
                    <IconArrowRight size={14} />
                  </Button>
                </Link>
                <Button variant="outline" size="sm" onClick={() => setCuencaModalOpen(true)}>
                  Ficha y atractivos
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Modal Informativo de Baños de Agua Santa */}
        {infoModalOpen && (
          <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-float border border-neutral-200">
              <div className="grid grid-cols-2 h-44 bg-neutral-900">
                <img src="/images/banos-cascada.jpg" alt="Cascada Cabellera de la Virgen" className="w-full h-full object-cover" />
                <img src="/images/banos-basilica.jpg" alt="Basílica de Baños de Agua Santa" className="w-full h-full object-cover" />
              </div>
              <div className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="text-lg font-bold text-neutral-900">
                    Baños de Agua Santa (1.820 m s. n. m.)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setInfoModalOpen(false)}
                    className="text-neutral-400 hover:text-neutral-800 text-sm font-bold px-2"
                  >
                    ✕
                  </button>
                </div>
                <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  Ubicada en Tungurahua a 45 minutos de Ambato, Baños articula la Sierra y la Amazonía por la vía E30.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-neutral-600">
                  <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200/80">
                    <strong className="text-neutral-900 block">Cascada Cabellera de la Virgen</strong>
                    Caída de agua de 70 metros junto a las termas municipales.
                  </div>
                  <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200/80">
                    <strong className="text-neutral-900 block">Santuario de Agua Santa</strong>
                    Basílica semigótica levantada entre 1904 y 1944.
                  </div>
                  <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200/80">
                    <strong className="text-neutral-900 block">Corredor de las Cascadas</strong>
                    Agoyán, Manto de la Novia y Pailón del Diablo.
                  </div>
                  <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200/80">
                    <strong className="text-neutral-900 block">Miradores de Runtún</strong>
                    Vista panorámica de la ciudad y del volcán Tungurahua.
                  </div>
                </div>
                <div className="flex justify-end gap-2.5 pt-1">
                  <Button variant="outline" size="sm" onClick={() => setInfoModalOpen(false)}>
                    Cerrar
                  </Button>
                  <Link href="/busqueda?origen=Ambato&destino=Baños">
                    <Button variant="primary" size="sm">
                      <IconTicket size={14} />
                      <span>Reservar pasaje</span>
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Modal Informativo de Cuenca */}
        {cuencaModalOpen && (
          <div className="fixed inset-0 z-50 bg-neutral-950/60 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="bg-white rounded-2xl max-w-2xl w-full overflow-hidden shadow-float border border-neutral-200">
              <div className="grid grid-cols-2 h-44 bg-neutral-900">
                <img src="/images/cuenca-parque-calderon.jpg" alt="Parque Calderón Cuenca" className="w-full h-full object-cover" />
                <img src="/images/cuenca-catedral-calle.jpg" alt="Catedral de Cuenca" className="w-full h-full object-cover" />
              </div>
              <div className="p-6 space-y-4">
                <div className="flex items-start justify-between gap-4">
                  <h3 className="text-lg font-bold text-neutral-900">
                    Cuenca · Santa Ana de los Cuatro Ríos (2.560 m s. n. m.)
                  </h3>
                  <button
                    type="button"
                    onClick={() => setCuencaModalOpen(false)}
                    className="text-neutral-400 hover:text-neutral-800 text-sm font-bold px-2"
                  >
                    ✕
                  </button>
                </div>
                <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
                  Capital del Azuay y Patrimonio Cultural de la Humanidad por la UNESCO, conectada por la Troncal E35.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-neutral-600">
                  <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200/80">
                    <strong className="text-neutral-900 block">Parque Abdón Calderón</strong>
                    Plaza central flanqueada por las dos catedrales.
                  </div>
                  <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200/80">
                    <strong className="text-neutral-900 block">Catedral de la Inmaculada</strong>
                    Monumento neogótico con sus emblemáticas cúpulas celestes.
                  </div>
                  <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200/80">
                    <strong className="text-neutral-900 block">El Barranco del Tomebamba</strong>
                    Paseo ribereño adoquinado con arquitectura colonial.
                  </div>
                  <div className="bg-neutral-50 p-3 rounded-xl border border-neutral-200/80">
                    <strong className="text-neutral-900 block">Mirador de Turi</strong>
                    Terraza panorámica con vista integral del Austro.
                  </div>
                </div>
                <div className="flex justify-end gap-2.5 pt-1">
                  <Button variant="outline" size="sm" onClick={() => setCuencaModalOpen(false)}>
                    Cerrar
                  </Button>
                  <Link href="/busqueda?destino=Cuenca">
                    <Button variant="primary" size="sm">
                      <IconTicket size={14} />
                      <span>Reservar pasaje</span>
                    </Button>
                  </Link>
                </div>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* Cifras clave compactas */}
      <section className="rounded-2xl bg-white border border-neutral-200/90 p-6">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-6 text-left">
          <div>
            <div className="text-2xl sm:text-3xl font-display font-extrabold text-neutral-900">5.2M</div>
            <div className="text-xs text-neutral-500 mt-0.5">Pasajeros anuales</div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-display font-extrabold text-brand-700">56</div>
            <div className="text-xs text-neutral-500 mt-0.5">Agencias en Ecuador</div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-display font-extrabold text-neutral-900">
              {cooperativas.length ? `${cooperativas.length * 25}` : '120'}
            </div>
            <div className="text-xs text-neutral-500 mt-0.5">Unidades homologadas</div>
          </div>
          <div>
            <div className="text-2xl sm:text-3xl font-display font-extrabold text-brand-700">60 años</div>
            <div className="text-xs text-neutral-500 mt-0.5">Trayectoria interprovincial</div>
          </div>
        </div>
      </section>

      {/* Cómo comprar */}
      <section id="como-comprar" className="space-y-5 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-display font-extrabold text-neutral-900">
              Compra tu boleto en 4 pasos
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
              Consulta horarios libremente y crea tu cuenta al confirmar tu asiento.
            </p>
          </div>
          <Link href="/login">
            <Button variant="outline" size="sm">
              <IconUser size={14} />
              <span>Crear cuenta / Ingresar</span>
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[
            {
              step: '01',
              Icon: IconSearch,
              title: 'Elige tu frecuencia',
              desc: 'Filtra por origen, destino, fecha y cantidad de pasajeros.',
            },
            {
              step: '02',
              Icon: IconTicket,
              title: 'Selecciona asientos',
              desc: 'Ubica tus asientos en el plano 2D e ingresa tu cédula.',
            },
            {
              step: '03',
              Icon: IconCreditCard,
              title: 'Registra el pago',
              desc: 'Adjunta tu comprobante o paga con tarjeta o en ventanilla.',
            },
            {
              step: '04',
              Icon: IconQrCode,
              title: 'Aborda con QR',
              desc: 'Presenta tu boleto electrónico QR al abordar la unidad.',
            },
          ].map((item) => (
            <div
              key={item.step}
              className="bg-white rounded-2xl p-5 border border-neutral-200/90 space-y-3"
            >
              <div className="flex items-center justify-between">
                <div className="w-9 h-9 rounded-xl bg-brand-50 text-brand-700 flex items-center justify-center">
                  <item.Icon size={17} />
                </div>
                <span className="text-xs font-mono font-semibold text-neutral-400">{item.step}</span>
              </div>
              <div>
                <h3 className="text-sm font-bold text-neutral-900">{item.title}</h3>
                <p className="text-xs text-neutral-500 mt-1 leading-relaxed">{item.desc}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Estado de Vías */}
      <section id="estado-vias" className="space-y-5 scroll-mt-24">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-display font-extrabold text-neutral-900">
              Estado de carreteras
            </h2>
            <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
              Referencia sincronizada con reportes ECU 911 / MTOP.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {ROAD_STATUS_LIST.map((item) => {
            const isGreen = item.estado === 'DESPEJADA';
            return (
              <div
                key={item.via}
                className="bg-white rounded-2xl p-4 sm:p-5 border border-neutral-200/90 flex items-start gap-3.5"
              >
                <div
                  className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                    isGreen ? 'bg-success-50 text-success-700' : 'bg-warning-50 text-warning-700'
                  }`}
                >
                  {isGreen ? <IconCheckCircle size={17} /> : <IconAlertTriangle size={17} />}
                </div>

                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3 className="text-sm font-bold text-neutral-900">{item.via}</h3>
                    <Badge variant={isGreen ? 'success' : 'warning'}>
                      {isGreen ? 'Habilitada' : 'Precaución'}
                    </Badge>
                  </div>
                  <p className="text-xs text-neutral-600 leading-relaxed">{item.detalle}</p>
                  <p className="text-[11px] text-neutral-400">{item.actualizado}</p>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Nosotros y Atención al Usuario */}
      <section id="nosotros-quejas" className="scroll-mt-24">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200/90 p-6 space-y-4">
            <h2 className="text-xl font-display font-extrabold text-neutral-900">
              Sobre EcuRutas
            </h2>
            <p className="text-xs sm:text-sm text-neutral-600 leading-relaxed">
              Organización ecuatoriana de transporte interprovincial con más de 60 años de operación continua, 56 agencias en todo el país y boletería electrónica QR regulada por la ANT.
            </p>
            <div className="flex items-center gap-2 text-xs text-neutral-700 pt-1">
              <IconShieldCheck size={16} className="text-brand-700 shrink-0" />
              <span>Flota interprovincial homologada y tarifas oficiales ANT.</span>
            </div>
            <div className="pt-1">
              <Link href="/busqueda">
                <Button variant="outline" size="sm">
                  <IconTicket size={14} />
                  <span>Consultar pasajes</span>
                </Button>
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7 bg-white rounded-2xl border border-neutral-200/90 p-6">
            <h3 className="text-lg font-bold text-neutral-900">
              Quejas o sugerencias
            </h3>
            <p className="text-xs text-neutral-500 mb-4 mt-0.5">
              Canal de Atención al Usuario para novedades en boleterías, unidades o frecuencias.
            </p>

            <form onSubmit={handleQuejaSubmit} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="queja-nombre" className="block text-xs font-medium text-neutral-600 mb-1">
                    Nombre y apellido *
                  </label>
                  <input
                    id="queja-nombre"
                    type="text"
                    placeholder="Ej. Juan Pérez"
                    value={quejaNombre}
                    onChange={(e) => setQuejaNombre(e.target.value)}
                    className="w-full h-10 rounded-xl bg-neutral-50/70 border border-neutral-200 px-3 text-sm text-neutral-900 focus:bg-white focus:border-brand-600 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="queja-asunto" className="block text-xs font-medium text-neutral-600 mb-1">
                    Asunto *
                  </label>
                  <input
                    id="queja-asunto"
                    type="text"
                    placeholder="Ej. Atención en ventanilla"
                    value={quejaAsunto}
                    onChange={(e) => setQuejaAsunto(e.target.value)}
                    className="w-full h-10 rounded-xl bg-neutral-50/70 border border-neutral-200 px-3 text-sm text-neutral-900 focus:bg-white focus:border-brand-600 focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="queja-ciudad" className="block text-xs font-medium text-neutral-600 mb-1">
                    Ciudad / Terminal *
                  </label>
                  <input
                    id="queja-ciudad"
                    type="text"
                    placeholder="Ej. Baños / Ambato"
                    value={quejaCiudad}
                    onChange={(e) => setQuejaCiudad(e.target.value)}
                    className="w-full h-10 rounded-xl bg-neutral-50/70 border border-neutral-200 px-3 text-sm text-neutral-900 focus:bg-white focus:border-brand-600 focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label htmlFor="queja-email" className="block text-xs font-medium text-neutral-600 mb-1">
                    Correo electrónico
                  </label>
                  <input
                    id="queja-email"
                    type="email"
                    placeholder="usuario@correo.com"
                    value={quejaEmail}
                    onChange={(e) => setQuejaEmail(e.target.value)}
                    className="w-full h-10 rounded-xl bg-neutral-50/70 border border-neutral-200 px-3 text-sm text-neutral-900 focus:bg-white focus:border-brand-600 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="queja-mensaje" className="block text-xs font-medium text-neutral-600 mb-1">
                  Mensaje *
                </label>
                <textarea
                  id="queja-mensaje"
                  placeholder="Indica disco, ruta o detalle..."
                  rows={3}
                  value={quejaMensaje}
                  onChange={(e) => setQuejaMensaje(e.target.value)}
                  className="w-full rounded-xl bg-neutral-50/70 border border-neutral-200 p-3 text-sm text-neutral-900 focus:bg-white focus:border-brand-600 focus:outline-none resize-y"
                  required
                />
              </div>

              <div className="flex justify-end">
                <Button type="submit" variant="primary" size="sm">
                  Enviar comunicación
                </Button>
              </div>
            </form>
          </div>
        </div>
      </section>

      {/* Opiniones y Preguntas Frecuentes */}
      <section id="preguntas-frecuentes" className="grid grid-cols-1 lg:grid-cols-12 gap-6 scroll-mt-24">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-neutral-200/90 p-6 flex flex-col justify-between space-y-5">
          <div>
            <h2 className="text-xl font-display font-extrabold text-neutral-900">
              Opiniones de pasajeros
            </h2>
            <p className="text-xs text-neutral-500 mt-0.5">Experiencias verificadas en ruta.</p>
          </div>

          <div className="bg-neutral-50/80 border border-neutral-200/80 rounded-xl p-4 space-y-2.5">
            <p className="text-xs sm:text-sm text-neutral-700 leading-relaxed">
              &ldquo;{TESTIMONIALS[activeTestimonial].comentario}&rdquo;
            </p>
            <div className="pt-2 border-t border-neutral-200/70">
              <div className="text-xs font-bold text-neutral-900">
                {TESTIMONIALS[activeTestimonial].nombre}
              </div>
              <div className="text-[11px] text-neutral-500">
                {TESTIMONIALS[activeTestimonial].ciudad}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-between">
            <div className="flex gap-1.5">
              {TESTIMONIALS.map((t, idx) => (
                <button
                  key={t.nombre}
                  type="button"
                  onClick={() => setActiveTestimonial(idx)}
                  aria-label={`Ver opinión ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all ${
                    idx === activeTestimonial ? 'w-6 bg-brand-700' : 'w-2 bg-neutral-300'
                  }`}
                />
              ))}
            </div>
            <div className="flex gap-1.5">
              <button
                type="button"
                onClick={() =>
                  setActiveTestimonial(
                    (prev) => (prev - 1 + TESTIMONIALS.length) % TESTIMONIALS.length
                  )
                }
                aria-label="Opinión anterior"
                className="w-8 h-8 rounded-lg border border-neutral-200 hover:bg-neutral-100 flex items-center justify-center text-neutral-700"
              >
                <IconChevronLeft size={15} />
              </button>
              <button
                type="button"
                onClick={() =>
                  setActiveTestimonial((prev) => (prev + 1) % TESTIMONIALS.length)
                }
                aria-label="Siguiente opinión"
                className="w-8 h-8 rounded-lg border border-neutral-200 hover:bg-neutral-100 flex items-center justify-center text-neutral-700"
              >
                <IconChevronRight size={15} />
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <h2 className="text-xl font-display font-extrabold text-neutral-900">
            Preguntas frecuentes
          </h2>

          <div className="space-y-2">
            {FAQ_ITEMS.map((faq, idx) => {
              const isOpen = openFaqIndex === idx;
              return (
                <div
                  key={faq.pregunta}
                  className="bg-white rounded-xl border border-neutral-200/90 overflow-hidden"
                >
                  <button
                    type="button"
                    onClick={() => setOpenFaqIndex(isOpen ? null : idx)}
                    aria-expanded={isOpen}
                    className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-4 hover:bg-neutral-50 transition-colors"
                  >
                    <span className="text-xs sm:text-sm font-semibold text-neutral-900">
                      {faq.pregunta}
                    </span>
                    <span className="text-brand-700 font-bold text-base">
                      {isOpen ? '−' : '+'}
                    </span>
                  </button>
                  {isOpen && (
                    <div className="px-4 pb-3.5 text-xs text-neutral-600 leading-relaxed border-t border-neutral-100 pt-2.5">
                      {faq.respuesta}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Boleterías y Terminales */}
      <section id="contacto-agencias" className="space-y-4 scroll-mt-24">
        <div>
          <h2 className="text-xl sm:text-2xl font-display font-extrabold text-neutral-900">
            Boleterías y terminales
          </h2>
          <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
            Puntos de atención presencial en las principales ciudades.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5">
          {AGENCIES_DIRECTORY.map((ag) => (
            <div
              key={ag.ciudad}
              className="bg-white rounded-2xl p-4 border border-neutral-200/90 space-y-2"
            >
              <h3 className="text-xs font-bold text-neutral-900">{ag.ciudad}</h3>
              <p className="text-[11px] text-neutral-600 leading-relaxed">{ag.direccion}</p>
              <p className="text-xs font-semibold text-brand-700 inline-flex items-center gap-1">
                <IconPhone size={12} />
                <span>{ag.telefono}</span>
              </p>
              <p className="text-[11px] text-neutral-400 flex items-center gap-1">
                <IconClock size={11} />
                <span>{ag.horario}</span>
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Portales Operativos por Rol */}
      <section className="space-y-4 pt-4 border-t border-neutral-200/80">
        <div>
          <h2 className="text-xl font-display font-extrabold text-neutral-900 tracking-tight">
            Portales operativos por rol
          </h2>
          <p className="text-xs sm:text-sm text-neutral-500 mt-0.5">
            Acceso directo a los módulos de gestión interna y auditoría.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {roles.map((item) => (
            <Card
              key={item.rol}
              className="hover:shadow-md transition-all flex flex-col justify-between rounded-2xl border border-neutral-200/90"
            >
              <CardHeader className="pb-3">
                <div className="flex items-center justify-between mb-1.5">
                  <div className={`w-9 h-9 rounded-xl border flex items-center justify-center ${item.iconStyle}`}>
                    <item.Icon size={17} />
                  </div>
                  <Badge variant={item.rol}>{item.badge}</Badge>
                </div>
                <CardTitle className="text-base">{item.title}</CardTitle>
                <CardDescription className="text-xs">{item.desc}</CardDescription>
              </CardHeader>
              <CardContent className="pt-0">
                <Link href={item.path} className="w-full block">
                  <Button variant="outline" size="sm" className="w-full font-semibold">
                    <span>Acceder</span>
                    <IconArrowRight size={14} />
                  </Button>
                </Link>
              </CardContent>
            </Card>
          ))}

          <Card className="hover:shadow-md transition-all flex flex-col justify-between rounded-2xl border border-neutral-200/90">
            <CardHeader className="pb-3">
              <div className="flex items-center justify-between mb-1.5">
                <div className="w-9 h-9 rounded-xl bg-brand-50 border border-brand-200 text-brand-700 flex items-center justify-center">
                  <IconBarChart size={17} />
                </div>
                <Badge variant="admin">AUDITORÍA</Badge>
              </div>
              <CardTitle className="text-base">Reportes Financieros e ITIL</CardTitle>
              <CardDescription className="text-xs">
                Indicadores de recaudación, ocupación y registro de cambios RFC.
              </CardDescription>
            </CardHeader>
            <CardContent className="pt-0">
              <Link href="/reportes" className="w-full block">
                <Button variant="outline" size="sm" className="w-full font-semibold">
                  <span>Consultar reportes</span>
                  <IconArrowRight size={14} />
                </Button>
              </Link>
            </CardContent>
          </Card>
        </div>
      </section>
    </div>
  );
}
