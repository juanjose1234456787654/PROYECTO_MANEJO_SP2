import { NextResponse, NextRequest } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import {
  parsearTokenQr,
  verificarFirmaHmac,
  evaluarEstadoBoleto,
} from '@/lib/services/qrService';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const rawToken = typeof body?.token === 'string' ? body.token.trim() : '';

    if (!rawToken) {
      return NextResponse.json(
        { success: false, statusType: 'INVALIDO', message: 'Boleto inválido: código vacío' },
        { status: 400 }
      );
    }

    const supabase = await createClient();
    let boletoEncontrado: {
      id: string;
      rutaId?: string;
      pasajeroId?: string | null;
      pasajeroNombre?: string | null;
      pasajeroCedula?: string | null;
      asiento: number | string;
      estado: string;
      codigoQr?: string | null;
      abordadoAt?: string | null;
    } | null = null;

    const tokenParseado = parsearTokenQr(rawToken);

    // Caso 1: Token con firma HMAC (6 partes separadas por "|")
    if (tokenParseado.tipo === 'HMAC' && tokenParseado.rawData && tokenParseado.hash && tokenParseado.boletoId) {
      const firmaValida = verificarFirmaHmac(tokenParseado.rawData, tokenParseado.hash);
      if (!firmaValida) {
        return NextResponse.json(
          { success: false, statusType: 'INVALIDO', message: 'BOLETO INVÁLIDO (Firma criptográfica incorrecta)' },
          { status: 400 }
        );
      }

      const { data } = await supabase
        .from('Boleto')
        .select('*')
        .eq('id', tokenParseado.boletoId)
        .maybeSingle();

      boletoEncontrado = data;
    } else {
      // Caso 2: Código directo de boleto (ej: ECU-BOL-... o bol-... o UUID de codigoQr)
      const { data: porCodigoQr } = await supabase
        .from('Boleto')
        .select('*')
        .ilike('codigoQr', rawToken)
        .maybeSingle();

      if (porCodigoQr) {
        boletoEncontrado = porCodigoQr;
      } else {
        const { data: porId } = await supabase
          .from('Boleto')
          .select('*')
          .ilike('id', rawToken)
          .maybeSingle();
        boletoEncontrado = porId;
      }
    }

    if (!boletoEncontrado) {
      return NextResponse.json(
        { success: false, statusType: 'NO_ENCONTRADO', message: 'BOLETO NO ENCONTRADO EN LA BASE DE DATOS' },
        { status: 404 }
      );
    }

    const evaluacion = evaluarEstadoBoleto(boletoEncontrado);
    if (!evaluacion.puedeAbordar) {
      return NextResponse.json(
        {
          success: false,
          statusType: evaluacion.statusType,
          message: evaluacion.motivo,
          boleto: boletoEncontrado,
        },
        { status: evaluacion.statusType === 'YA_USADO' ? 200 : 400 }
      );
    }

    const ahoraIso = new Date().toISOString();
    const { data: actualizado, error: updateError } = await supabase
      .from('Boleto')
      .update({ estado: 'EMBARCADO', abordadoAt: ahoraIso })
      .eq('id', boletoEncontrado.id)
      .select('*')
      .maybeSingle();

    if (updateError) {
      return NextResponse.json(
        { success: false, message: 'Error al registrar el abordaje del boleto' },
        { status: 500 }
      );
    }

    const boletoFinal = actualizado || {
      ...boletoEncontrado,
      estado: 'EMBARCADO',
      abordadoAt: ahoraIso,
    };

    return NextResponse.json(
      {
        success: true,
        statusType: 'ACCESO_PERMITIDO',
        message: 'ACCESO PERMITIDO – PASAJERO EMBARCADO',
        boleto: boletoFinal,
      },
      { status: 200 }
    );
  } catch {
    return NextResponse.json(
      { success: false, message: 'Error interno en el servidor de verificación' },
      { status: 500 }
    );
  }
}
