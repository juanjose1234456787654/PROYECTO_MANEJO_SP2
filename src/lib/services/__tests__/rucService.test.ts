import { validarRucCooperativa } from '../rucService';

export function ejecutarPruebasRucCooperativa() {
  const casos: [string, boolean, string][] = [
    ['1791234561001', true, 'RUC de sociedad con modulo 11 valido'],
    ['1890005558001', true, 'RUC de cooperativa Tungurahua con modulo 11 valido'],
    ['1760001550001', true, 'RUC de entidad publica con modulo 11 valido'],
    ['1800000018001', true, 'RUC de persona natural con modulo 10 valido'],
    ['1890005555001', false, 'RUC de sociedad con digito verificador 5 en lugar de 8'],
    ['1791234562001', false, 'Digito verificador incorrecto'],
    ['179123456100', false, 'Longitud menor a 13 digitos'],
    ['1791234561A01', false, 'Caracter no numerico'],
    ['0091234564001', false, 'Provincia fuera de rango'],
    ['1781234563001', false, 'Tipo de contribuyente invalido (tercer digito 8)'],
    ['1791234561000', false, 'Codigo de establecimiento 000'],
  ];
  const resultados = casos.map(([ruc, esperado, detalle]) => ({
    pasa: validarRucCooperativa(ruc) === esperado,
    detalle,
  }));
  const exitosas = resultados.filter(({ pasa }) => pasa).length;

  return {
    exitosas,
    fallidas: resultados.length - exitosas,
    detalles: resultados.map(({ pasa, detalle }) => (pasa ? 'PASS ' : 'FAIL ') + detalle),
  };
}
