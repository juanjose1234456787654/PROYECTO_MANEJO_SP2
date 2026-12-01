/**
 * Catálogo local de respaldo de Chasis (Marcas) y Carrocerías reales de buses en Ecuador.
 * Ticket: ECU-3 / Issue #67
 *
 * Se sincroniza dinámicamente con las tablas "MarcaBus" y "CarroceriaBus" en Supabase
 * desde BusCreationWizard, manteniendo este catálogo como respaldo local seguro.
 */

export interface ItemCatalogoFlota {
  id: string;
  nombre: string;
  descripcion?: string;
  paisOrigen?: string;
}

export const CATALOGO_MARCAS_BUSES: ItemCatalogoFlota[] = [
  { id: 'marca-hino-ak8jrsa', nombre: 'Hino AK8JRSA', descripcion: 'Chasis frontal interprovincial y cantonal', paisOrigen: 'Japón' },
  { id: 'marca-hino-rk8jsua', nombre: 'Hino RK8JSUA', descripcion: 'Chasis motor posterior interprovincial', paisOrigen: 'Japón' },
  { id: 'marca-hino-rm1essu', nombre: 'Hino RM1ESSU', descripcion: 'Chasis de larga distancia alto torque', paisOrigen: 'Japón' },
  { id: 'marca-mercedes-of1721', nombre: 'Mercedes-Benz OF-1721', descripcion: 'Chasis motor delantero BlueTec 5', paisOrigen: 'Alemania / Brasil' },
  { id: 'marca-mercedes-o500', nombre: 'Mercedes-Benz O-500 RS / RSD', descripcion: 'Chasis rutero de un piso y doble piso', paisOrigen: 'Alemania / Brasil' },
  { id: 'marca-scania-k360-k410', nombre: 'Scania K360 IB / K410', descripcion: 'Chasis interprovincial Euro 5 larga distancia', paisOrigen: 'Suecia' },
  { id: 'marca-volvo-b380r-b450r', nombre: 'Volvo B380R / B450R', descripcion: 'Chasis de alto rendimiento y suspensión electrónica', paisOrigen: 'Suecia' },
  { id: 'marca-yutong-zk6122h9', nombre: 'Yutong ZK6122H9', descripcion: 'Unidad integral interprovincial', paisOrigen: 'China' },
  { id: 'marca-kinglong-xmq6127', nombre: 'King Long XMQ6127', descripcion: 'Bus interprovincial de turismo y ruta', paisOrigen: 'China' },
  { id: 'marca-chevrolet-lv152-nqr', nombre: 'Chevrolet LV152 / NQR', descripcion: 'Chasis Isuzu para servicio intercantonal e interprovincial', paisOrigen: 'Japón / Ecuador' },
];

export const CATALOGO_CARROCERIAS_BUSES: ItemCatalogoFlota[] = [
  { id: 'carroceria-marcopolo-g7', nombre: 'Marcopolo Paradiso G7 1200 / 1800 DD', descripcion: 'Carrocería interprovincial de un piso y doble piso', paisOrigen: 'Brasil' },
  { id: 'carroceria-marcopolo-g8', nombre: 'Marcopolo Paradiso G8', descripcion: 'Generación 8 aerodinámica de larga distancia', paisOrigen: 'Brasil' },
  { id: 'carroceria-cepeda', nombre: 'Carrocerías Cepeda (Ambato)', descripcion: 'Industria carrocera ambateña interprovincial', paisOrigen: 'Ecuador (Ambato)' },
  { id: 'carroceria-varma', nombre: 'Carrocerías Varma (Ambato)', descripcion: 'Carrocerías interprovinciales de acero y fibra', paisOrigen: 'Ecuador (Ambato)' },
  { id: 'carroceria-picosa', nombre: 'Carrocerías Picosa (Ambato)', descripcion: 'Fabricante tungurahuense de buses ruteros', paisOrigen: 'Ecuador (Ambato)' },
  { id: 'carroceria-miravalle', nombre: 'Carrocerías Miravalle (Ambato)', descripcion: 'Carrocerías ejecutivas e interprovinciales', paisOrigen: 'Ecuador (Ambato)' },
  { id: 'carroceria-alvarez', nombre: 'Carrocerías Álvarez (Ambato)', descripcion: 'Tradición carrocera ambateña para transporte público', paisOrigen: 'Ecuador (Ambato)' },
  { id: 'carroceria-imce', nombre: 'Carrocerías IMCE (Ambato)', descripcion: 'Carrocerías metálicas reforzadas para sierra y costa', paisOrigen: 'Ecuador (Ambato)' },
  { id: 'carroceria-busscar-vissta', nombre: 'Busscar Vissta Buss DD / NB1', descripcion: 'Modelos ejecutivos de uno y dos pisos', paisOrigen: 'Brasil' },
  { id: 'carroceria-irizar-i6-i8', nombre: 'Irizar i6 / i8', descripcion: 'Carrocería de lujo para rutas interprovinciales', paisOrigen: 'España / Brasil' },
];

/**
 * Obtiene la lista de marcas de buses disponibles.
 */
export function obtenerCatalogoMarcas(): ItemCatalogoFlota[] {
  return CATALOGO_MARCAS_BUSES;
}

/**
 * Obtiene la lista de carrocerías de buses disponibles.
 */
export function obtenerCatalogoCarrocerias(): ItemCatalogoFlota[] {
  return CATALOGO_CARROCERIAS_BUSES;
}
