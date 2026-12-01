export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type RolUsuario = 'admin' | 'cooperativa' | 'oficinista' | 'usuario' | 'chofer';

export type Database = {
  public: {
    Tables: {
      GrupoBus: {
        Row: {
          id: string;
          nombre: string;
          descripcion: string | null;
        };
        Insert: {
          id?: string;
          nombre: string;
          descripcion?: string | null;
        };
        Update: {
          id?: string;
          nombre?: string;
          descripcion?: string | null;
        };
        Relationships: [];
      };
      GrupoFrecuencia: {
        Row: {
          id: string;
          nombre: string;
          descripcion: string | null;
        };
        Insert: {
          id?: string;
          nombre: string;
          descripcion?: string | null;
        };
        Update: {
          id?: string;
          nombre?: string;
          descripcion?: string | null;
        };
        Relationships: [];
      };
      Cooperativa: {
        Row: {
          id: string;
          nombre: string;
          ruc: string;
          telefono: string | null;
          direccion: string | null;
          logoUrl: string | null;
          colorPrimaria: string | null;
          colorSecundaria: string | null;
          activo: boolean;
        };
        Insert: {
          id?: string;
          nombre: string;
          ruc: string;
          telefono?: string | null;
          direccion?: string | null;
          logoUrl?: string | null;
          colorPrimaria?: string | null;
          colorSecundaria?: string | null;
          activo?: boolean;
        };
        Update: {
          id?: string;
          nombre?: string;
          ruc?: string;
          telefono?: string | null;
          direccion?: string | null;
          logoUrl?: string | null;
          colorPrimaria?: string | null;
          colorSecundaria?: string | null;
          activo?: boolean;
        };
        Relationships: [];
      };
      Usuario: {
        Row: {
          id: string;
          email: string;
          nombre: string;
          cedula: string | null;
          rol: RolUsuario;
          activo: boolean;
          cooperativaId: string | null;
        };
        Insert: {
          id: string;
          email: string;
          nombre: string;
          cedula?: string | null;
          rol?: RolUsuario;
          activo?: boolean;
          cooperativaId?: string | null;
        };
        Update: {
          id?: string;
          email?: string;
          nombre?: string;
          cedula?: string | null;
          rol?: RolUsuario;
          activo?: boolean;
          cooperativaId?: string | null;
        };
        Relationships: [];
      };
      MarcaBus: {
        Row: { nombre: string };
        Insert: { nombre: string };
        Update: { nombre?: string };
        Relationships: [];
      };
      CarroceriaBus: {
        Row: { nombre: string };
        Insert: { nombre: string };
        Update: { nombre?: string };
        Relationships: [];
      };
      Bus: {
        Row: {
          id: string;
          cooperativaId: string;
          grupoBusId: string | null;
          numero: number;
          placa: string;
          chasis: string | null;
          carroceria: string | null;
          marca: string | null;
          fotoUrl: string | null;
          capacidad: number;
          asientosVIP: number | null;
          asientosVIPNumeros: number[] | null;
          diasParada: number[] | null;
          activo: boolean;
          tipoBus?: string | null;
          plantillaId?: string | null;
          distribucionAsientos?: Json | null;
        };
        Insert: {
          id?: string;
          cooperativaId: string;
          grupoBusId?: string | null;
          numero: number;
          placa: string;
          chasis?: string | null;
          carroceria?: string | null;
          marca?: string | null;
          fotoUrl?: string | null;
          capacidad: number;
          asientosVIP?: number | null;
          asientosVIPNumeros?: number[] | null;
          diasParada?: number[] | null;
          activo?: boolean;
          tipoBus?: string | null;
          plantillaId?: string | null;
          distribucionAsientos?: Json | null;
        };
        Update: {
          id?: string;
          cooperativaId?: string;
          grupoBusId?: string | null;
          numero?: number;
          placa?: string;
          chasis?: string | null;
          carroceria?: string | null;
          marca?: string | null;
          fotoUrl?: string | null;
          capacidad?: number;
          asientosVIP?: number | null;
          asientosVIPNumeros?: number[] | null;
          diasParada?: number[] | null;
          activo?: boolean;
          tipoBus?: string | null;
          plantillaId?: string | null;
          distribucionAsientos?: Json | null;
        };
        Relationships: [];
      };
      Frecuencia: {
        Row: {
          id: string;
          cooperativaId: string;
          grupoFrecuenciaId: string | null;
          resolucionANT: string | null;
          origen: string;
          destino: string;
          hora: string;
          tipoViaje: string | null;
          activa: boolean;
          duracion: string | null;
          precioBase: number;
          preciosPorTramo: Json | null;
        };
        Insert: {
          id?: string;
          cooperativaId: string;
          grupoFrecuenciaId?: string | null;
          resolucionANT?: string | null;
          origen: string;
          destino: string;
          hora: string;
          tipoViaje?: string | null;
          activa?: boolean;
          duracion?: string | null;
          precioBase: number;
          preciosPorTramo?: Json | null;
        };
        Update: {
          id?: string;
          cooperativaId?: string;
          grupoFrecuenciaId?: string | null;
          resolucionANT?: string | null;
          origen?: string;
          destino?: string;
          hora?: string;
          tipoViaje?: string | null;
          activa?: boolean;
          duracion?: string | null;
          precioBase?: number;
          preciosPorTramo?: Json | null;
        };
        Relationships: [];
      };
      ParadaFrecuencia: {
        Row: {
          id: string;
          frecuenciaId: string;
          ciudad: string;
          orden: number;
        };
        Insert: {
          id?: string;
          frecuenciaId: string;
          ciudad: string;
          orden: number;
        };
        Update: {
          id?: string;
          frecuenciaId?: string;
          ciudad?: string;
          orden?: number;
        };
        Relationships: [];
      };
      Ruta: {
        Row: {
          id: string;
          frecuenciaId: string;
          fecha: string;
          busId: string | null;
          estado: string;
          inicio: string | null;
          fin?: string | null;
          completada: boolean;
          precio: number | null;
          choferId: string | null;
        };
        Insert: {
          id?: string;
          frecuenciaId: string;
          fecha: string;
          busId?: string | null;
          estado?: string;
          inicio?: string | null;
          fin?: string | null;
          completada?: boolean;
          precio?: number | null;
          choferId?: string | null;
        };
        Update: {
          id?: string;
          frecuenciaId?: string;
          fecha?: string;
          busId?: string | null;
          estado?: string;
          inicio?: string | null;
          fin?: string | null;
          completada?: boolean;
          precio?: number | null;
          choferId?: string | null;
        };
        Relationships: [];
      };
      Boleto: {
        Row: {
          id: string;
          rutaId: string;
          pasajeroId: string | null;
          asiento: number;
          precio: number;
          descuento: number | null;
          tipoPasajero: string | null;
          metodoPago: string | null;
          comprobanteUrl: string | null;
          estado: string;
          vendidoPor: string | null;
          vendidoPorChoferId: string | null;
          paradaOrigenId: string | null;
          paradaDestinoId: string | null;
          pasajeroNombre: string | null;
          pasajeroCedula: string | null;
          codigoQr: string | null;
          abordadoAt: string | null;
        };
        Insert: {
          id?: string;
          rutaId: string;
          pasajeroId?: string | null;
          asiento: number;
          precio: number;
          descuento?: number | null;
          tipoPasajero?: string | null;
          metodoPago?: string | null;
          comprobanteUrl?: string | null;
          estado?: string;
          vendidoPor?: string | null;
          vendidoPorChoferId?: string | null;
          paradaOrigenId?: string | null;
          paradaDestinoId?: string | null;
          pasajeroNombre?: string | null;
          pasajeroCedula?: string | null;
          codigoQr?: string | null;
          abordadoAt?: string | null;
        };
        Update: {
          id?: string;
          rutaId?: string;
          pasajeroId?: string | null;
          asiento?: number;
          precio?: number;
          descuento?: number | null;
          tipoPasajero?: string | null;
          metodoPago?: string | null;
          comprobanteUrl?: string | null;
          estado?: string;
          vendidoPor?: string | null;
          vendidoPorChoferId?: string | null;
          paradaOrigenId?: string | null;
          paradaDestinoId?: string | null;
          pasajeroNombre?: string | null;
          pasajeroCedula?: string | null;
          codigoQr?: string | null;
          abordadoAt?: string | null;
        };
        Relationships: [];
      };
      RegistroParada: {
        Row: {
          id: string;
          rutaId: string;
          paradaId: string;
          llegada: string;
        };
        Insert: {
          id?: string;
          rutaId: string;
          paradaId: string;
          llegada?: string;
        };
        Update: {
          id?: string;
          rutaId?: string;
          paradaId?: string;
          llegada?: string;
        };
        Relationships: [];
      };
      BitacoraViaje: {
        Row: {
          id: string;
          rutaId: string;
          choferId: string | null;
          tipoEvento: 'INICIO_VIAJE' | 'ESCALA_PARADA' | 'VENTA_A_BORDO' | 'INCIDENCIA' | 'FIN_VIAJE' | 'REVISION_TECNICA';
          descripcion: string | null;
          paradaId: string | null;
          boletoId: string | null;
          fechaHora: string;
          latitud: number | null;
          longitud: number | null;
          metadata: Json | null;
          createdAt: string;
        };
        Insert: {
          id?: string;
          rutaId: string;
          choferId?: string | null;
          tipoEvento: 'INICIO_VIAJE' | 'ESCALA_PARADA' | 'VENTA_A_BORDO' | 'INCIDENCIA' | 'FIN_VIAJE' | 'REVISION_TECNICA';
          descripcion?: string | null;
          paradaId?: string | null;
          boletoId?: string | null;
          fechaHora?: string;
          latitud?: number | null;
          longitud?: number | null;
          metadata?: Json | null;
          createdAt?: string;
        };
        Update: {
          id?: string;
          rutaId?: string;
          choferId?: string | null;
          tipoEvento?: 'INICIO_VIAJE' | 'ESCALA_PARADA' | 'VENTA_A_BORDO' | 'INCIDENCIA' | 'FIN_VIAJE' | 'REVISION_TECNICA';
          descripcion?: string | null;
          paradaId?: string | null;
          boletoId?: string | null;
          fechaHora?: string;
          latitud?: number | null;
          longitud?: number | null;
          metadata?: Json | null;
          createdAt?: string;
        };
        Relationships: [];
      };
      ConfiguracionApp: {
        Row: {
          id: string;
          nombreApp: string;
          logoUrl: string | null;
          colorPrimaria: string | null;
          colorSecundaria: string | null;
          redesSociales: Json | null;
          soporteEmail: string | null;
          soporteTelefono: string | null;
          updatedAt: string | null;
        };
        Insert: {
          id?: string;
          nombreApp?: string;
          logoUrl?: string | null;
          colorPrimaria?: string | null;
          colorSecundaria?: string | null;
          redesSociales?: Json | null;
          soporteEmail?: string | null;
          soporteTelefono?: string | null;
          updatedAt?: string | null;
        };
        Update: {
          id?: string;
          nombreApp?: string;
          logoUrl?: string | null;
          colorPrimaria?: string | null;
          colorSecundaria?: string | null;
          redesSociales?: Json | null;
          soporteEmail?: string | null;
          soporteTelefono?: string | null;
          updatedAt?: string | null;
        };
        Relationships: [];
      };
      PlanMembresia: {
        Row: {
          id: string;
          nombre: string;
          cupoRutasDestacadas: number;
          precioMensual: number;
          duracionDias: number;
          descripcion: string | null;
          activo: boolean;
          createdAt: string | null;
        };
        Insert: {
          id?: string;
          nombre: string;
          cupoRutasDestacadas: number;
          precioMensual: number;
          duracionDias?: number;
          descripcion?: string | null;
          activo?: boolean;
          createdAt?: string | null;
        };
        Update: {
          id?: string;
          nombre?: string;
          cupoRutasDestacadas?: number;
          precioMensual?: number;
          duracionDias?: number;
          descripcion?: string | null;
          activo?: boolean;
          createdAt?: string | null;
        };
        Relationships: [];
      };
      SuscripcionCooperativa: {
        Row: {
          id: string;
          cooperativaId: string;
          planId: string;
          fechaInicio: string;
          fechaVencimiento: string;
          estado: string;
          activadoPor: string;
          observacionPagoExterno: string | null;
          createdAt: string | null;
          updatedAt: string | null;
        };
        Insert: {
          id?: string;
          cooperativaId: string;
          planId: string;
          fechaInicio: string;
          fechaVencimiento: string;
          estado?: string;
          activadoPor: string;
          observacionPagoExterno?: string | null;
          createdAt?: string | null;
          updatedAt?: string | null;
        };
        Update: {
          id?: string;
          cooperativaId?: string;
          planId?: string;
          fechaInicio?: string;
          fechaVencimiento?: string;
          estado?: string;
          activadoPor?: string;
          observacionPagoExterno?: string | null;
          createdAt?: string | null;
          updatedAt?: string | null;
        };
        Relationships: [];
      };
      RutaDestacada: {
        Row: {
          id: string;
          cooperativaId: string;
          frecuenciaId: string;
          activa: boolean;
          createdAt: string | null;
        };
        Insert: {
          id?: string;
          cooperativaId: string;
          frecuenciaId: string;
          activa?: boolean;
          createdAt?: string | null;
        };
        Update: {
          id?: string;
          cooperativaId?: string;
          frecuenciaId?: string;
          activa?: boolean;
          createdAt?: string | null;
        };
        Relationships: [];
      };
      PlantillaBus: {
        Row: {
          id: string;
          nombre: string;
          tipoBus: string;
          pisos: number;
          capacidadTotal: number;
          configuracionJson: Json;
          esGlobal: boolean;
          cooperativaId: string | null;
          activo: boolean;
          createdAt: string;
        };
        Insert: {
          id?: string;
          nombre: string;
          tipoBus: string;
          pisos?: number;
          capacidadTotal: number;
          configuracionJson: Json;
          esGlobal?: boolean;
          cooperativaId?: string | null;
          activo?: boolean;
          createdAt?: string;
        };
        Update: {
          id?: string;
          nombre?: string;
          tipoBus?: string;
          pisos?: number;
          capacidadTotal?: number;
          configuracionJson?: Json;
          esGlobal?: boolean;
          cooperativaId?: string | null;
          activo?: boolean;
          createdAt?: string;
        };
        Relationships: [];
      };
      HojaRuta: {
        Row: {
          id: string;
          cooperativaId: string;
          grupoBusId: string;
          grupoNombre: string;
          fechaInicio: string;
          diasProgramados: number;
          estado: string;
          programacionJson: Json;
          createdAt: string;
          updatedAt: string;
        };
        Insert: {
          id: string;
          cooperativaId: string;
          grupoBusId: string;
          grupoNombre: string;
          fechaInicio: string;
          diasProgramados?: number;
          estado?: string;
          programacionJson: Json;
          createdAt?: string;
          updatedAt?: string;
        };
        Update: {
          id?: string;
          cooperativaId?: string;
          grupoBusId?: string;
          grupoNombre?: string;
          fechaInicio?: string;
          diasProgramados?: number;
          estado?: string;
          programacionJson?: Json;
          createdAt?: string;
          updatedAt?: string;
        };
        Relationships: [];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      consultar_asientos_ocupados: {
        Args: { p_ruta_id: string };
        Returns: { asiento: number; estado: string; paradaOrigenId: string | null; paradaDestinoId: string | null }[];
      };
      consultar_ocupacion_ruta: {
        Args: { id_ruta: string };
        Returns: { asiento: number; paradaOrigenId: string | null; paradaDestinoId: string | null }[];
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
