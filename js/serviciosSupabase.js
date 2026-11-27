import { clienteSupabase, CONSTANTES } from './configuracion.js';

export async function iniciarSesionAdmin(correo, contrasena) {
  const { data, error } = await clienteSupabase.auth.signInWithPassword({
    email: correo,
    password: contrasena
  });

  if (error) throw new Error('Correo o contraseña incorrectos.');
  return data.session;
}

export async function cerrarSesionAdmin() {
  const { error } = await clienteSupabase.auth.signOut();
  if (error) throw new Error(`No se pudo cerrar sesión: ${error.message}`);
}

export async function obtenerSesionActual() {
  const { data } = await clienteSupabase.auth.getSession();
  return data.session;
}

export async function obtenerRevistaPorId(idRevista) {
  const { data, error } = await clienteSupabase
    .from('revistas')
    .select('*')
    .eq('id', idRevista)
    .single();

  if (error) throw new Error(`No se pudo cargar la revista: ${error.message}`);
  return data;
}

export async function obtenerTodasLasRevistas() {
  const { data, error } = await clienteSupabase
    .from('revistas')
    .select('*')
    .order('creado_en', { ascending: false });

  if (error) throw new Error(`Error al listar revistas: ${error.message}`);
  return data || [];
}

export async function publicarRevista(titulo, archivoPdf, totalPaginas) {
  const nombreLimpio = archivoPdf.name.replace(/[^a-zA-Z0-9._-]/g, '');
  const nombreArchivo = `${Date.now()}_${nombreLimpio}`;

  const { error: errorSubida } = await clienteSupabase.storage
    .from(CONSTANTES.NOMBRE_BUCKET_PDF)
    .upload(nombreArchivo, archivoPdf, { contentType: 'application/pdf' });

  if (errorSubida) throw new Error(`Error al subir el PDF: ${errorSubida.message}`);

  const { data: datosUrl } = clienteSupabase.storage
    .from(CONSTANTES.NOMBRE_BUCKET_PDF)
    .getPublicUrl(nombreArchivo);

  const { error: errorRegistro } = await clienteSupabase.from('revistas').insert({
    titulo,
    url_pdf: datosUrl.publicUrl,
    total_paginas: totalPaginas
  });

  if (errorRegistro) throw new Error(`Error al guardar en base de datos: ${errorRegistro.message}`);
}

function extraerNombreArchivo(urlPdf) {
  const partes = urlPdf.split(`/${CONSTANTES.NOMBRE_BUCKET_PDF}/`);
  return partes.length > 1 ? decodeURIComponent(partes[1]) : null;
}

export async function actualizarRevista({
  idRevista,
  nuevoTitulo,
  nuevoArchivoPdf = null,
  nuevoTotalPaginas = null,
  urlPdfAnterior
}) {
  const cambios = { titulo: nuevoTitulo };

  if (nuevoArchivoPdf) {
    const nombreLimpio = nuevoArchivoPdf.name.replace(/[^a-zA-Z0-9._-]/g, '');
    const nombreNuevo = `${Date.now()}_${nombreLimpio}`;

    const { error: errorSubida } = await clienteSupabase.storage
      .from(CONSTANTES.NOMBRE_BUCKET_PDF)
      .upload(nombreNuevo, nuevoArchivoPdf, { contentType: 'application/pdf' });

    if (errorSubida) throw new Error(`Error al subir nuevo PDF: ${errorSubida.message}`);

    const { data: datosUrl } = clienteSupabase.storage
      .from(CONSTANTES.NOMBRE_BUCKET_PDF)
      .getPublicUrl(nombreNuevo);

    cambios.url_pdf = datosUrl.publicUrl;
    cambios.total_paginas = nuevoTotalPaginas;

    const archivoAnterior = extraerNombreArchivo(urlPdfAnterior);
    if (archivoAnterior) {
      await clienteSupabase.storage.from(CONSTANTES.NOMBRE_BUCKET_PDF).remove([archivoAnterior]);
    }
  }

  const { error } = await clienteSupabase
    .from('revistas')
    .update(cambios)
    .eq('id', idRevista);

  if (error) throw new Error(`Error al actualizar revista: ${error.message}`);
}

export async function eliminarRevista(idRevista, urlPdf) {
  const { error } = await clienteSupabase.from('revistas').delete().eq('id', idRevista);
  if (error) throw new Error(`Error al eliminar revista: ${error.message}`);

  const nombreArchivo = extraerNombreArchivo(urlPdf);
  if (nombreArchivo) {
    await clienteSupabase.storage.from(CONSTANTES.NOMBRE_BUCKET_PDF).remove([nombreArchivo]);
  }
}

export async function crearSesionLectura(idRevista) {
  const { data, error } = await clienteSupabase
    .from('sesiones_lectura')
    .insert({ revista_id: idRevista, pagina_maxima: 1 })
    .select('id')
    .single();

  if (error) return null;
  return data.id;
}

export async function actualizarSesionLectura(idSesion, paginaMaxima = null) {
  const camposActualizados = { ultima_actividad: new Date().toISOString() };
  if (paginaMaxima !== null) {
    camposActualizados.pagina_maxima = paginaMaxima;
  }

  await clienteSupabase
    .from('sesiones_lectura')
    .update(camposActualizados)
    .eq('id', idSesion);
}

export async function registrarEventoPagina({
  idRevista,
  idSesion,
  numeroPagina,
  duracionSegundos = 0,
  tipoReaccion = null
}) {
  await clienteSupabase.from('eventos_pagina').insert({
    revista_id: idRevista,
    sesion_id: idSesion,
    numero_pagina: numeroPagina,
    duracion_segundos: duracionSegundos,
    me_gusta: Boolean(tipoReaccion),
    tipo_reaccion: tipoReaccion
  });
}

export async function obtenerDatosMetricas(idRevista) {
  const [respuestaSesiones, respuestaEventos] = await Promise.all([
    clienteSupabase.from('sesiones_lectura').select('*').eq('revista_id', idRevista),
    clienteSupabase.from('eventos_pagina').select('*').eq('revista_id', idRevista)
  ]);

  return {
    sesiones: respuestaSesiones.data || [],
    eventos: respuestaEventos.data || []
  };
}

export function suscribirMetricasTiempoReal(alCambiar) {
  clienteSupabase
    .channel('canal-metricas-vivo')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'sesiones_lectura' }, alCambiar)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'eventos_pagina' }, alCambiar)
    .subscribe();
}