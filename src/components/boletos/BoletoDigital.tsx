'use client';
import React, { useEffect, useState } from 'react';
import { QRCodeCanvas } from 'qrcode.react';
import {
  puedeGenerarOMostrarQr,
  validarAccesoQrBoleto,
} from '@/lib/services/reservaExpiracionService';

interface BoletoProps {
  boletoId: string;
  estado: string;
}

export default function BoletoDigital({ boletoId, estado }: BoletoProps) {
  const [tokenQr, setTokenQr] = useState<string>('');
  const [errorQr, setErrorQr] = useState<string | null>(null);
  const esValido = puedeGenerarOMostrarQr(estado);

  useEffect(() => {
    setTokenQr('');
    setErrorQr(null);
    if (!esValido) return;

    let cancelado = false;
    fetch(`/api/boletos/${boletoId}/qr`, { cache: 'no-store' })
      .then((res) => res.json())
      .then((data) => {
        if (cancelado) return;
        if (data.success && data.tokenQr) {
          setTokenQr(data.tokenQr);
        } else {
          setErrorQr(data.error || 'El QR permanece bloqueado hasta que el pago sea aprobado.');
        }
      })
      .catch(() => {
        if (!cancelado) setErrorQr('No se pudo verificar el estado del QR.');
      });

    return () => {
      cancelado = true;
    };
  }, [boletoId, esValido]);

  if (!esValido) {
    const validacion = validarAccesoQrBoleto({ estado });
    return (
      <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-center space-y-1">
        <p className="text-xs font-bold text-amber-900">Código QR Bloqueado</p>
        <p className="text-xs text-amber-800">
          {validacion.motivo || 'El QR estará disponible cuando el pago del boleto esté aprobado.'}
        </p>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center p-4 bg-white rounded shadow">
      <h3 className="text-lg font-bold mb-2">Boleto Digital</h3>
      {errorQr ? (
        <p className="text-xs text-red-700 font-semibold text-center">{errorQr}</p>
      ) : tokenQr ? (
        <QRCodeCanvas value={tokenQr} size={200} />
      ) : (
        <p className="text-xs text-neutral-500">Generando código QR seguro...</p>
      )}
    </div>
  );
}