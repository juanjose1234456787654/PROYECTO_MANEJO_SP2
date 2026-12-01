/**
 * Valida un RUC ecuatoriano de 13 dígitos conforme a las reglas del SRI:
 * - Persona Natural (3er dígito 0..5): Módulo 10 en dígitos 0..9 + establecimiento 001..999.
 * - Sociedad Pública (3er dígito 6): Módulo 11 en dígitos 0..8 + establecimiento 0001..9999.
 * - Sociedad Privada / Cooperativa (3er dígito 9): Módulo 11 en dígitos 0..9 + establecimiento 001..999.
 */
export function validarRucCooperativa(valor: string): boolean {
  const ruc = valor.trim();
  if (!/^[0-9]{13}$/.test(ruc)) return false;

  const provincia = Number(ruc.slice(0, 2));
  const provinciaValida = (provincia >= 1 && provincia <= 24) || provincia === 30;
  if (!provinciaValida) return false;

  const tercerDigito = Number(ruc[2]);

  // Sociedad Privada / Cooperativa (3er dígito = 9, Módulo 11)
  if (tercerDigito === 9) {
    if (ruc.slice(10) === '000') return false;
    const coeficientes = [4, 3, 2, 7, 6, 5, 4, 3, 2];
    const suma = coeficientes.reduce((total, factor, i) => total + Number(ruc[i]) * factor, 0);
    const residuo = suma % 11;
    const verificador = residuo === 0 ? 0 : 11 - residuo;
    return verificador < 10 && verificador === Number(ruc[9]);
  }

  // Entidad / Sociedad Pública (3er dígito = 6, Módulo 11)
  if (tercerDigito === 6) {
    if (ruc.slice(9) === '0000') return false;
    const coeficientes = [3, 2, 7, 6, 5, 4, 3, 2];
    const suma = coeficientes.reduce((total, factor, i) => total + Number(ruc[i]) * factor, 0);
    const residuo = suma % 11;
    const verificador = residuo === 0 ? 0 : 11 - residuo;
    return verificador < 10 && verificador === Number(ruc[8]);
  }

  // Persona Natural (3er dígito 0..5, Módulo 10 sobre cédula + establecimiento)
  if (tercerDigito >= 0 && tercerDigito <= 5) {
    if (ruc.slice(10) === '000') return false;
    const coeficientes = [2, 1, 2, 1, 2, 1, 2, 1, 2];
    const suma = coeficientes.reduce((total, factor, i) => {
      const producto = Number(ruc[i]) * factor;
      return total + (producto >= 10 ? producto - 9 : producto);
    }, 0);
    const residuo = suma % 10;
    const verificador = residuo === 0 ? 0 : 10 - residuo;
    return verificador === Number(ruc[9]);
  }

  // 3er dígito 7 u 8 no es válido en el SRI de Ecuador
  return false;
}
