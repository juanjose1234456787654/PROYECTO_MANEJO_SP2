'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import type { RolUsuario } from '@/types/database.types';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import {
  IconBus,
  IconUser,
  IconChevronDown,
} from '@/components/ui/Icons';
import { dataService } from '@/lib/services/dataService';
import type { ConfiguracionAppRow } from '@/lib/types';
import NotificacionCampana from './NotificacionCampana';

interface NavItem {
  label: string;
  href: string;
  dropdown?: { label: string; href: string; desc?: string }[];
}

const PUBLIC_NAV_ITEMS: NavItem[] = [
  { label: 'Inicio', href: '/' },
  {
    label: 'Horarios',
    href: '/busqueda',
    dropdown: [
      { label: 'Buscador de Frecuencias', href: '/busqueda', desc: 'Salidas diarias y disponibilidad por andén' },
      { label: 'Frecuencias a Baños de Agua Santa', href: '/#turismo-banos', desc: 'Salidas directas cada 30 minutos' },
      { label: 'Rutas Interprovinciales', href: '/#rutas-populares', desc: 'Quito, Ambato, Guayaquil, Cuenca y Puyo' },
    ],
  },
  {
    label: 'Servicios',
    href: '/#como-comprar',
    dropdown: [
      { label: 'Selección de Asientos 2D', href: '/busqueda', desc: 'Unidades ejecutivas de uno y dos pisos' },
      { label: 'Boleto Electrónico QR', href: '/pasajero', desc: 'Descarga de comprobante en PDF y código de abordaje' },
      { label: 'Proceso de Compra en Línea', href: '/#como-comprar', desc: 'Emisión en 4 pasos sin filas en terminal' },
    ],
  },
  {
    label: 'Vías',
    href: '/#estado-vias',
    dropdown: [
      { label: 'Reporte Vial ECU 911 / MTOP', href: '/#estado-vias', desc: 'Habilitación actual de ejes viales' },
      { label: 'Corredor Ambato – Baños – Puyo', href: '/#estado-vias', desc: 'Estado de túneles y tránsito en ruta' },
    ],
  },
  {
    label: 'Agencias',
    href: '/#contacto-agencias',
    dropdown: [
      { label: 'Boleterías y Terminales', href: '/#contacto-agencias', desc: 'Baños, Ambato, Quito Quitumbe y Guayaquil' },
      { label: 'Atención al Pasajero', href: '/#nosotros-quejas', desc: 'Recepción de sugerencias y reclamos' },
      { label: 'Preguntas Frecuentes', href: '/#preguntas-frecuentes', desc: 'Equipaje, tarifas ANT y abordaje' },
    ],
  },
];

const NAV_ITEMS_BY_ROLE: Record<RolUsuario, NavItem[]> = {
  admin: [
    { label: 'Inicio', href: '/' },
    { label: 'Administración', href: '/admin' },
    { label: 'Cooperativas', href: '/cooperativa' },
    { label: 'Buses', href: '/cooperativa/diseno-buses' },
    { label: 'Reportes', href: '/reportes' },
    { label: 'Configuración', href: '/admin/configuracion' },
  ],
  cooperativa: [
    { label: 'Inicio', href: '/' },
    { label: 'Flota y Frecuencias', href: '/cooperativa' },
    { label: 'Diseño de Buses', href: '/cooperativa/diseno-buses' },
    { label: 'Buscador', href: '/busqueda' },
    { label: 'Reportes', href: '/reportes' },
  ],
  oficinista: [
    { label: 'Inicio', href: '/' },
    { label: 'Ventanilla', href: '/oficina' },
    { label: 'Taquilla Directa', href: '/busqueda?modo=taquilla' },
  ],
  chofer: [
    { label: 'Inicio', href: '/' },
    { label: 'Panel Chofer y QR', href: '/chofer' },
  ],
  usuario: [
    ...PUBLIC_NAV_ITEMS,
    { label: 'Mis Boletos', href: '/pasajero' },
    { label: 'Pagos', href: '/pagos' },
  ],
};

export function Navbar() {
  const router = useRouter();
  const pathname = usePathname();
  const supabase = createClient();

  const [email, setEmail] = useState<string | null>(null);
  const [rol, setRol] = useState<RolUsuario | null>(null);
  const [loading, setLoading] = useState(true);
  const [appConfig, setAppConfig] = useState<ConfiguracionAppRow | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);

  useEffect(() => {
    const onScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMobileMenuOpen(false);
    setOpenDropdown(null);
  }, [pathname]);

  useEffect(() => {
    async function loadUserData() {
      try {
        const {
          data: { user },
        } = await supabase.auth.getUser();

        if (!user) {
          setEmail(null);
          setRol(null);
          return;
        }

        setEmail(user.email || null);

        let { data: usuario } = await supabase
          .from('Usuario')
          .select('rol')
          .eq('id', user.id)
          .maybeSingle();

        if (!usuario && user.email) {
          const byEmail = await supabase
            .from('Usuario')
            .select('rol')
            .eq('email', user.email)
            .maybeSingle();
          usuario = byEmail.data;
        }

        const rawRol =
          (usuario as { rol?: string } | null)?.rol ||
          (user.user_metadata?.rol as string | undefined) ||
          null;

        if (rawRol) {
          const normalizedRol: RolUsuario =
            rawRol === 'personal_bus'
              ? 'chofer'
              : rawRol === 'cliente'
                ? 'usuario'
                : (rawRol as RolUsuario);
          setRol(normalizedRol);
        }
      } catch (err) {
        console.error('Error al cargar sesión en Navbar:', err);
      } finally {
        setLoading(false);
      }
    }

    loadUserData();
  }, [supabase, pathname]);

  useEffect(() => {
    let active = true;
    dataService.getConfig().then((config) => {
      if (active) setAppConfig(config);
    });
    const updateConfig = (event: Event) => {
      const detail = (event as CustomEvent<ConfiguracionAppRow>).detail;
      if (detail) setAppConfig(detail);
    };
    window.addEventListener('app-config-updated', updateConfig);
    return () => {
      active = false;
      window.removeEventListener('app-config-updated', updateConfig);
    };
  }, []);

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setEmail(null);
    setRol(null);
    router.push('/login');
    router.refresh();
  };

  const navLinks = rol ? NAV_ITEMS_BY_ROLE[rol] || PUBLIC_NAV_ITEMS : PUBLIC_NAV_ITEMS;

  return (
    <header
      className={`sticky top-0 z-50 transition-all duration-200 ${
        isScrolled
          ? 'bg-white/95 backdrop-blur-md shadow-sm border-b border-neutral-200/80'
          : 'bg-white border-b border-neutral-200/80'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
        {/* Marca */}
        <Link href="/" className="flex items-center gap-2.5 shrink-0 focus:outline-none">
          {appConfig?.logoUrl ? (
            <img
              src={appConfig.logoUrl}
              alt={appConfig.nombreApp}
              className="h-9 max-w-40 object-contain"
            />
          ) : (
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center text-white bg-brand-700">
                <IconBus size={18} />
              </div>
              <span className="font-display font-extrabold text-lg sm:text-xl tracking-tight text-neutral-900">
                {appConfig?.nombreApp ? appConfig.nombreApp.split(' ')[0] : 'EcuRutas'}
              </span>
            </div>
          )}
        </Link>

        {/* Navegación principal limpia */}
        <nav className="hidden lg:flex items-center gap-1" aria-label="Navegación principal">
          {navLinks.map((item, idx) => {
            const isActive =
              item.href === '/'
                ? pathname === '/'
                : pathname === item.href || pathname.startsWith(`${item.href}/`);
            const hasDropdown = Boolean(item.dropdown && item.dropdown.length > 0);

            return (
              <div
                key={`${item.label}-${idx}`}
                className="relative"
                onMouseEnter={() => hasDropdown && setOpenDropdown(item.label)}
                onMouseLeave={() => hasDropdown && setOpenDropdown(null)}
              >
                <Link
                  href={item.href}
                  className={`inline-flex items-center gap-1 px-3 py-2 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
                    isActive
                      ? 'text-brand-700 bg-brand-50/70 font-semibold'
                      : 'text-neutral-600 hover:text-neutral-900 hover:bg-neutral-100/70'
                  }`}
                >
                  <span>{item.label}</span>
                  {hasDropdown && <IconChevronDown size={13} className="opacity-60" />}
                </Link>

                {hasDropdown && openDropdown === item.label && (
                  <div className="absolute left-0 top-full pt-1.5 w-64 z-50">
                    <div className="bg-white rounded-xl shadow-float border border-neutral-200/90 py-1.5 text-neutral-800 overflow-hidden">
                      {item.dropdown!.map((sub) => (
                        <Link
                          key={sub.label}
                          href={sub.href}
                          onClick={() => setOpenDropdown(null)}
                          className="block px-4 py-2.5 hover:bg-neutral-50 transition-colors group"
                        >
                          <div className="text-xs font-semibold text-neutral-900 group-hover:text-brand-700">
                            {sub.label}
                          </div>
                          {sub.desc && (
                            <div className="text-[11px] text-neutral-500 mt-0.5 leading-snug">
                              {sub.desc}
                            </div>
                          )}
                        </Link>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Acciones de sesión */}
        <div className="flex items-center gap-2.5 shrink-0">
          {!rol && (
            <Link
              href="/busqueda"
              className="hidden sm:inline-flex items-center px-3.5 py-2 text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl transition-colors"
            >
              Buscar pasajes
            </Link>
          )}

          {loading ? (
            <div className="h-8 w-24 bg-neutral-100 animate-pulse rounded-lg" />
          ) : rol && email ? (
            <div className="flex items-center gap-2">
              <NotificacionCampana />

              <div className="hidden xl:flex items-center gap-2 pl-2 border-l border-neutral-200">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-white bg-brand-700 font-semibold text-xs"
                  title={email}
                >
                  {email.charAt(0).toUpperCase()}
                </div>
                <Badge variant={rol}>{rol}</Badge>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={handleLogout}
                className="text-xs"
              >
                Salir
              </Button>
            </div>
          ) : (
            <Link href="/login">
              <Button variant="outline" size="sm" className="text-xs">
                <IconUser size={14} />
                <span>Ingresar</span>
              </Button>
            </Link>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Cerrar menú principal' : 'Abrir menú principal'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden inline-flex items-center justify-center p-2 rounded-lg text-neutral-700 hover:bg-neutral-100"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M6 18L18 6M6 6l12 12" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.75} d="M4 6h16M4 12h16M4 18h16" />
              )}
            </svg>
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <div className="lg:hidden bg-white border-t border-neutral-100 shadow-float px-4 pt-3 pb-5 space-y-3">
          {rol && email && (
            <div className="flex items-center justify-between pb-2.5 border-b border-neutral-100">
              <span className="text-xs font-medium text-neutral-600 truncate">{email}</span>
              <Badge variant={rol}>{rol}</Badge>
            </div>
          )}

          <div className="grid grid-cols-1 gap-1">
            {navLinks.map((item) => (
              <div key={item.label} className="space-y-1">
                <Link
                  href={item.href}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 rounded-lg text-sm font-semibold text-neutral-800 hover:bg-neutral-50"
                >
                  {item.label}
                </Link>
                {item.dropdown && (
                  <div className="pl-4 space-y-1 border-l border-neutral-200 ml-3">
                    {item.dropdown.map((sub) => (
                      <Link
                        key={sub.label}
                        href={sub.href}
                        onClick={() => setMobileMenuOpen(false)}
                        className="block py-1 text-xs font-medium text-neutral-500 hover:text-brand-700"
                      >
                        {sub.label}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="pt-2">
            <Link
              href="/busqueda"
              onClick={() => setMobileMenuOpen(false)}
              className="w-full inline-flex items-center justify-center px-4 py-2.5 text-xs font-semibold text-white bg-brand-700 hover:bg-brand-800 rounded-xl"
            >
              Buscar pasajes en línea
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
