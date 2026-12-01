'use client';

import React, { useEffect, useState } from 'react';
import { IconArrowUp, IconMessageCircle } from '@/components/ui/Icons';

export function FloatingActions() {
  const [scrollProgress, setScrollProgress] = useState(0);
  const [showBackToTop, setShowBackToTop] = useState(false);

  useEffect(() => {
    const handleScroll = () => {
      const scrollTop = window.scrollY;
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const progress = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 0;
      setScrollProgress(progress);
      setShowBackToTop(scrollTop > 320);
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <>
      <div
        className="fixed top-0 left-0 right-0 h-0.5 z-[60] bg-transparent pointer-events-none"
        aria-hidden="true"
      >
        <div
          className="h-full bg-brand-700/80 transition-all duration-150"
          style={{ width: `${scrollProgress}%` }}
        />
      </div>

      <div className="fixed bottom-4 right-4 z-40 flex flex-col items-end gap-2">
        {showBackToTop && (
          <button
            type="button"
            onClick={scrollToTop}
            aria-label="Volver al inicio de la página"
            title="Volver arriba"
            className="w-10 h-10 rounded-full bg-white/95 text-neutral-700 border border-neutral-200 shadow-sm hover:border-brand-300 hover:text-brand-700 transition-all flex items-center justify-center active:scale-95"
          >
            <IconArrowUp size={16} />
          </button>
        )}

        <a
          href="https://wa.me/593991234567?text=Hola%20EcuRutas%2C%20solicito%20informaci%C3%B3n%20sobre%20frecuencias%20y%20boletos"
          target="_blank"
          rel="noreferrer"
          aria-label="Atención al pasajero por WhatsApp"
          title="Atención por WhatsApp"
          className="w-11 h-11 rounded-full flex items-center justify-center bg-brand-700 hover:bg-brand-800 text-white shadow-md transition-all active:scale-95"
        >
          <IconMessageCircle size={18} />
        </a>
      </div>
    </>
  );
}
