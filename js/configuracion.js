/**
 * Configuración global de la aplicación y conexión con Supabase.
 */

const URL_SUPABASE = 'https://yjvshwimkchdbgouibhi.supabase.co';
const CLAVE_PUBLICA_SUPABASE = 'sb_publishable_80GHKrfj9wKvVhgVgragiQ_XFTDWDnq';

/** Cliente oficial de Supabase reutilizable en todos los módulos. */
export const clienteSupabase = window.supabase.createClient(URL_SUPABASE, CLAVE_PUBLICA_SUPABASE);

/** Constantes operativas para evitar valores fijos dispersos en el código. */
export const CONSTANTES = {
  NOMBRE_BUCKET_PDF: 'pdfs',
  INTERVALO_LATIDO_MS: 30000,
  VENTANA_LECTOR_ACTIVO_MS: 2 * 60 * 1000,
  ESCALA_RENDER_PDF: 1.5,
  PESO_ME_GUSTA_FAVORITA: 10,
  URL_WORKER_PDFJS: 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js'
};