import { CONSTANTES } from './configuracion.js';
import {
  iniciarSesionAdmin,
  cerrarSesionAdmin,
  obtenerSesionActual,
  obtenerTodasLasRevistas,
  publicarRevista,
  actualizarRevista,
  eliminarRevista,
  obtenerDatosMetricas,
  suscribirMetricasTiempoReal
} from './serviciosSupabase.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = CONSTANTES.URL_WORKER_PDFJS;

const CATALOGO_REACCIONES = [
  { clave: 'corazon', nombre: 'Me encanta', img: 'img/corazon.png' },
  { clave: 'feliz', nombre: 'Me alegra', img: 'img/feliz.png' },
  { clave: 'estrellas', nombre: 'Increíble', img: 'img/estrellas.png' },
  { clave: 'sorprendido', nombre: 'Sorprendido', img: 'img/sorprendido.png' },
  { clave: '10de10', nombre: '10 de 10', img: 'img/10de10.png' }
];

const elementos = {
  vistaLogin: document.getElementById('vista-login'),
  vistaPanel: document.getElementById('vista-panel'),
  formularioLogin: document.getElementById('formulario-login'),
  campoCorreo: document.getElementById('campo-correo'),
  campoContrasena: document.getElementById('campo-contrasena'),
  btnEntrar: document.getElementById('btn-entrar'),
  errorLogin: document.getElementById('error-login'),
  btnCerrarSesion: document.getElementById('btn-cerrar-sesion'),
  formularioSubida: document.getElementById('formulario-subida'),
  campoTitulo: document.getElementById('campo-titulo'),
  campoArchivo: document.getElementById('campo-archivo'),
  btnSubir: document.getElementById('btn-subir'),
  estadoSubida: document.getElementById('estado-subida'),
  listaRevistas: document.getElementById('lista-revistas'),
  panelMetricas: document.getElementById('panel-metricas'),
  tituloMetricas: document.getElementById('titulo-metricas'),
  filtroFecha: document.getElementById('filtro-fecha'),
  btnDescargarReporte: document.getElementById('btn-descargar-reporte'),
  kpiTotales: document.getElementById('kpi-totales'),
  kpiActivos: document.getElementById('kpi-activos'),
  kpiRetencion: document.getElementById('kpi-retencion'),
  kpiFavorita: document.getElementById('kpi-favorita'),
  listaReaccionesKpi: document.getElementById('lista-reacciones-kpi'),
  lienzoRetencion: document.getElementById('grafica-retencion'),
  lienzoInteres: document.getElementById('grafica-interes'),
  modalEditar: document.getElementById('modal-editar'),
  formularioEditar: document.getElementById('formulario-editar'),
  editarTitulo: document.getElementById('editar-titulo'),
  editarArchivo: document.getElementById('editar-archivo'),
  btnCancelarEdicion: document.getElementById('btn-cancelar-edicion'),
  btnGuardarEdicion: document.getElementById('btn-guardar-edicion'),
  estadoEdicion: document.getElementById('estado-edicion'),
  modalQr: document.getElementById('modal-qr'),
  tituloQr: document.getElementById('titulo-qr'),
  contenedorQr: document.getElementById('contenedor-qr'),
  btnCerrarQr: document.getElementById('btn-cerrar-qr'),
  btnDescargarQr: document.getElementById('btn-descargar-qr')
};

const estadoAdmin = {
  revistaSeleccionada: null,
  revistaEnEdicion: null,
  graficaRetencion: null,
  graficaInteres: null,
  suscripcionActiva: false,
  ultimoResumenCsv: []
};

async function verificarAcceso() {
  const sesion = await obtenerSesionActual();
  if (sesion) {
    mostrarPanelAdmin();
  } else {
    elementos.vistaLogin.classList.remove('oculto');
    elementos.vistaPanel.classList.add('oculto');
  }
}

function mostrarPanelAdmin() {
  elementos.vistaLogin.classList.add('oculto');
  elementos.vistaPanel.classList.remove('oculto');
  cargarListadoRevistas();

  if (!estadoAdmin.suscripcionActiva) {
    suscribirMetricasTiempoReal(actualizarMetricas);
    estadoAdmin.suscripcionActiva = true;
  }
}

async function manejarLogin(evento) {
  evento.preventDefault();
  elementos.errorLogin.textContent = '';
  elementos.btnEntrar.disabled = true;

  try {
    await iniciarSesionAdmin(elementos.campoCorreo.value.trim(), elementos.campoContrasena.value);
    elementos.formularioLogin.reset();
    mostrarPanelAdmin();
  } catch (error) {
    elementos.errorLogin.textContent = error.message;
  } finally {
    elementos.btnEntrar.disabled = false;
  }
}

async function manejarCerrarSesion() {
  await cerrarSesionAdmin();
  estadoAdmin.revistaSeleccionada = null;
  elementos.panelMetricas.classList.add('oculto');
  elementos.vistaPanel.classList.add('oculto');
  elementos.vistaLogin.classList.remove('oculto');
}

async function contarPaginasPdf(archivo) {
  const urlTemporal = URL.createObjectURL(archivo);
  const documentoPdf = await pdfjsLib.getDocument(urlTemporal).promise;
  const totalPaginas = documentoPdf.numPages;
  URL.revokeObjectURL(urlTemporal);
  return totalPaginas;
}

async function cargarListadoRevistas() {
  try {
    const revistas = await obtenerTodasLasRevistas();
    elementos.listaRevistas.textContent = '';

    if (revistas.length === 0) {
      const vacio = document.createElement('p');
      vacio.textContent = 'Aún no has publicado ninguna revista.';
      elementos.listaRevistas.appendChild(vacio);
      return;
    }

    const urlBase = window.location.href.replace(/admin\.html.*$/, '');
    const fragmento = document.createDocumentFragment();

    revistas.forEach((revista) => {
      const urlPublica = `${urlBase}index.html?id=${revista.id}`;
      fragmento.appendChild(crearTarjetaRevista(revista, urlPublica));
    });

    elementos.listaRevistas.appendChild(fragmento);
  } catch (error) {
    elementos.listaRevistas.textContent = error.message;
  }
}

function crearTarjetaRevista(revista, urlPublica) {
  const contenedor = document.createElement('div');
  contenedor.className = 'elemento-revista';

  const info = document.createElement('div');
  const titulo = document.createElement('strong');
  titulo.textContent = revista.titulo;

  const subtitulo = document.createElement('div');
  subtitulo.className = 'subtitulo-paginas';
  subtitulo.textContent = `${revista.total_paginas} páginas`;
  info.append(titulo, subtitulo);

  const acciones = document.createElement('div');
  acciones.className = 'acciones-revista';

  const btnCopiar = document.createElement('button');
  btnCopiar.type = 'button';
  btnCopiar.className = 'secundario';
  btnCopiar.textContent = 'Copiar enlace';
  btnCopiar.addEventListener('click', () => {
    navigator.clipboard.writeText(urlPublica);
    btnCopiar.textContent = '¡Copiado!';
    setTimeout(() => (btnCopiar.textContent = 'Copiar enlace'), 1500);
  });

  const btnQr = document.createElement('button');
  btnQr.type = 'button';
  btnQr.className = 'secundario';
  btnQr.textContent = 'QR';
  btnQr.addEventListener('click', () => abrirModalQr(revista.titulo, urlPublica));

  const btnEditar = document.createElement('button');
  btnEditar.type = 'button';
  btnEditar.className = 'secundario';
  btnEditar.textContent = 'Editar';
  btnEditar.addEventListener('click', () => abrirModalEdicion(revista));

  const btnMetricas = document.createElement('button');
  btnMetricas.type = 'button';
  btnMetricas.textContent = 'Ver métricas';
  btnMetricas.addEventListener('click', () => seleccionarRevista(revista));

  const btnEliminar = document.createElement('button');
  btnEliminar.type = 'button';
  btnEliminar.className = 'peligro';
  btnEliminar.textContent = 'Eliminar';
  btnEliminar.addEventListener('click', () => manejarEliminacion(revista));

  acciones.append(btnCopiar, btnQr, btnEditar, btnMetricas, btnEliminar);
  contenedor.append(info, acciones);

  return contenedor;
}

function abrirModalQr(titulo, url) {
  elementos.tituloQr.textContent = `QR: ${titulo}`;
  elementos.contenedorQr.textContent = '';
  new QRCode(elementos.contenedorQr, {
    text: url,
    width: 210,
    height: 210,
    colorDark: '#022F40',
    colorLight: '#FFFFFF'
  });
  elementos.modalQr.classList.remove('oculto');
}

function descargarImagenQr() {
  const canvas = elementos.contenedorQr.querySelector('canvas');
  if (!canvas) return;
  const enlace = document.createElement('a');
  enlace.download = `${elementos.tituloQr.textContent.replace(/[^a-z0-9]/gi, '_')}.png`;
  enlace.href = canvas.toDataURL('image/png');
  enlace.click();
}

async function manejarSubidaPdf(evento) {
  evento.preventDefault();
  const titulo = elementos.campoTitulo.value.trim();
  const archivo = elementos.campoArchivo.files[0];
  if (!titulo || !archivo) return;

  elementos.btnSubir.disabled = true;
  elementos.estadoSubida.textContent = 'Analizando páginas del PDF...';

  try {
    const totalPaginas = await contarPaginasPdf(archivo);
    elementos.estadoSubida.textContent = 'Subiendo archivo...';
    await publicarRevista(titulo, archivo, totalPaginas);

    elementos.formularioSubida.reset();
    elementos.estadoSubida.textContent = 'Revista publicada correctamente.';
    await cargarListadoRevistas();
  } catch (error) {
    elementos.estadoSubida.textContent = `Error: ${error.message}`;
  } finally {
    elementos.btnSubir.disabled = false;
  }
}

function abrirModalEdicion(revista) {
  estadoAdmin.revistaEnEdicion = revista;
  elementos.editarTitulo.value = revista.titulo;
  elementos.editarArchivo.value = '';
  elementos.estadoEdicion.textContent = '';
  elementos.modalEditar.classList.remove('oculto');
}

function cerrarModalEdicion() {
  estadoAdmin.revistaEnEdicion = null;
  elementos.modalEditar.classList.add('oculto');
}

async function manejarEdicion(evento) {
  evento.preventDefault();
  const revista = estadoAdmin.revistaEnEdicion;
  if (!revista) return;

  const nuevoTitulo = elementos.editarTitulo.value.trim();
  const nuevoArchivo = elementos.editarArchivo.files[0] || null;

  elementos.btnGuardarEdicion.disabled = true;
  elementos.estadoEdicion.textContent = 'Guardando cambios...';

  try {
    let nuevoTotalPaginas = null;
    if (nuevoArchivo) {
      elementos.estadoEdicion.textContent = 'Analizando y subiendo nuevo PDF...';
      nuevoTotalPaginas = await contarPaginasPdf(nuevoArchivo);
    }

    await actualizarRevista({
      idRevista: revista.id,
      nuevoTitulo,
      nuevoArchivoPdf: nuevoArchivo,
      nuevoTotalPaginas,
      urlPdfAnterior: revista.url_pdf
    });

    if (estadoAdmin.revistaSeleccionada?.id === revista.id) {
      estadoAdmin.revistaSeleccionada.titulo = nuevoTitulo;
      if (nuevoTotalPaginas) estadoAdmin.revistaSeleccionada.total_paginas = nuevoTotalPaginas;
      elementos.tituloMetricas.textContent = `Métricas: ${nuevoTitulo}`;
      await actualizarMetricas();
    }

    cerrarModalEdicion();
    await cargarListadoRevistas();
  } catch (error) {
    elementos.estadoEdicion.textContent = `Error: ${error.message}`;
  } finally {
    elementos.btnGuardarEdicion.disabled = false;
  }
}

async function manejarEliminacion(revista) {
  const confirmado = window.confirm(
    `¿Seguro que deseas eliminar "${revista.titulo}"? Se borrarán su PDF y todas sus métricas.`
  );
  if (!confirmado) return;

  try {
    await eliminarRevista(revista.id, revista.url_pdf);
    if (estadoAdmin.revistaSeleccionada?.id === revista.id) {
      estadoAdmin.revistaSeleccionada = null;
      elementos.panelMetricas.classList.add('oculto');
    }
    await cargarListadoRevistas();
  } catch (error) {
    alert(error.message);
  }
}

async function seleccionarRevista(revista) {
  estadoAdmin.revistaSeleccionada = revista;
  elementos.panelMetricas.classList.remove('oculto');
  elementos.tituloMetricas.textContent = `Métricas: ${revista.titulo}`;
  await actualizarMetricas();
}

function filtrarPorFecha(lista, campoFecha) {
  const filtro = elementos.filtroFecha.value;
  if (filtro === 'todo') return lista;

  const ahora = new Date();
  let limite;

  if (filtro === 'hoy') {
    limite = new Date(ahora.getFullYear(), ahora.getMonth(), ahora.getDate()).getTime();
  } else {
    limite = Date.now() - Number(filtro) * 24 * 60 * 60 * 1000;
  }

  return lista.filter((item) => new Date(item[campoFecha]).getTime() >= limite);
}

async function actualizarMetricas() {
  const revista = estadoAdmin.revistaSeleccionada;
  if (!revista) return;

  const datosCrudos = await obtenerDatosMetricas(revista.id);
  const sesiones = filtrarPorFecha(datosCrudos.sesiones, 'creado_en');
  const eventos = filtrarPorFecha(datosCrudos.eventos, 'creado_en');
  const totalLectores = sesiones.length;

  const limiteActivo = Date.now() - CONSTANTES.VENTANA_LECTOR_ACTIVO_MS;
  const lectoresActivos = datosCrudos.sesiones.filter(
    (s) => new Date(s.ultima_actividad).getTime() >= limiteActivo
  ).length;

  const retencionPromedio = totalLectores > 0
    ? Math.round(
        (sesiones.reduce((acum, s) => acum + s.pagina_maxima / revista.total_paginas, 0) /
          totalLectores) * 100
      )
    : 0;

  const conteoReacciones = Object.fromEntries(CATALOGO_REACCIONES.map((r) => [r.clave, 0]));
  eventos.forEach((e) => {
    const tipo = e.tipo_reaccion || (e.me_gusta ? 'corazon' : null);
    if (tipo && tipo in conteoReacciones) conteoReacciones[tipo]++;
  });

  renderizarChipsReacciones(conteoReacciones);

  const etiquetas = [];
  const datosRetencion = [];
  const datosReacciones = [];
  const datosTiempoPromedio = [];
  estadoAdmin.ultimoResumenCsv = [];

  for (let pagina = 1; pagina <= revista.total_paginas; pagina++) {
    etiquetas.push(`Pág. ${pagina}`);

    const lectoresQueLlegaron = sesiones.filter((s) => s.pagina_maxima >= pagina).length;
    const porcentaje = totalLectores > 0 ? Math.round((lectoresQueLlegaron / totalLectores) * 100) : 0;
    datosRetencion.push(porcentaje);

    const eventosDePagina = eventos.filter((e) => e.numero_pagina === pagina);
    const totalReaccionesPagina = eventosDePagina.filter((e) => e.tipo_reaccion || e.me_gusta).length;
    const eventosConTiempo = eventosDePagina.filter((e) => e.duracion_segundos > 0);

    const segundosPromedio = eventosConTiempo.length > 0
      ? Math.round(
          eventosConTiempo.reduce((acum, e) => acum + e.duracion_segundos, 0) /
            eventosConTiempo.length
        )
      : 0;

    datosReacciones.push(totalReaccionesPagina);
    datosTiempoPromedio.push(segundosPromedio);

    estadoAdmin.ultimoResumenCsv.push({
      pagina,
      retencion: `${porcentaje}%`,
      tiempoPromedioSeg: segundosPromedio,
      reacciones: totalReaccionesPagina
    });
  }

  elementos.kpiTotales.textContent = totalLectores;
  elementos.kpiActivos.textContent = lectoresActivos;
  elementos.kpiRetencion.textContent = `${retencionPromedio}%`;
  elementos.kpiFavorita.textContent = calcularPaginaFavorita(revista.total_paginas, datosTiempoPromedio);

  renderizarGraficas(etiquetas, datosRetencion, datosReacciones, datosTiempoPromedio);
}

function renderizarChipsReacciones(conteo) {
  elementos.listaReaccionesKpi.textContent = '';
  CATALOGO_REACCIONES.forEach((reaccion) => {
    const chip = document.createElement('div');
    chip.className = 'chip-reaccion';
    chip.title = reaccion.nombre;

    const img = document.createElement('img');
    img.src = reaccion.img;
    img.alt = reaccion.nombre;

    const texto = document.createElement('span');
    texto.textContent = `${reaccion.nombre}: ${conteo[reaccion.clave]}`;

    chip.append(img, texto);
    elementos.listaReaccionesKpi.appendChild(chip);
  });
}

function calcularPaginaFavorita(totalPaginas, listaTiempos) {
  let favorita = '-';
  let tiempoMaximo = 0;

  for (let i = 0; i < totalPaginas; i++) {
    if (listaTiempos[i] > tiempoMaximo) {
      tiempoMaximo = listaTiempos[i];
      favorita = `Pág. ${i + 1} (${tiempoMaximo}s)`;
    }
  }
  return favorita;
}

function renderizarGraficas(etiquetas, datosRetencion, datosReacciones, datosTiempo) {
  estadoAdmin.graficaRetencion?.destroy();
  estadoAdmin.graficaInteres?.destroy();

  estadoAdmin.graficaRetencion = new Chart(elementos.lienzoRetencion, {
    type: 'line',
    data: {
      labels: etiquetas,
      datasets: [
        {
          label: '% de lectores',
          data: datosRetencion,
          borderColor: '#0090C1',
          backgroundColor: 'rgba(56, 174, 204, 0.2)',
          fill: true,
          tension: 0.35
        }
      ]
    },
    options: { scales: { y: { min: 0, max: 100 } } }
  });

  estadoAdmin.graficaInteres = new Chart(elementos.lienzoInteres, {
    type: 'bar',
    data: {
      labels: etiquetas,
      datasets: [
        {
          label: 'Reacciones',
          data: datosReacciones,
          backgroundColor: '#38AECC',
          borderRadius: 6
        },
        {
          label: 'Tiempo promedio (seg)',
          data: datosTiempo,
          backgroundColor: '#046E8F',
          borderRadius: 6
        }
      ]
    }
  });
}

function descargarReporteCsv() {
  const revista = estadoAdmin.revistaSeleccionada;
  if (!revista || estadoAdmin.ultimoResumenCsv.length === 0) return;

  const encabezados = ['Página', 'Retención (%)', 'Tiempo Promedio (seg)', 'Total Reacciones'];
  const filas = estadoAdmin.ultimoResumenCsv.map((r) => [
    `Página ${r.pagina}`,
    r.retencion,
    r.tiempoPromedioSeg,
    r.reacciones
  ]);

  const contenido = '\uFEFF' + [encabezados, ...filas].map((f) => f.join(',')).join('\n');
  const blob = new Blob([contenido], { type: 'text/csv;charset=utf-8;' });
  const enlace = document.createElement('a');
  enlace.href = URL.createObjectURL(blob);
  enlace.download = `reporte_${revista.titulo.replace(/[^a-z0-9]/gi, '_')}.csv`;
  enlace.click();
  URL.revokeObjectURL(enlace.href);
}

elementos.formularioLogin.addEventListener('submit', manejarLogin);
elementos.btnCerrarSesion.addEventListener('click', manejarCerrarSesion);
elementos.formularioSubida.addEventListener('submit', manejarSubidaPdf);
elementos.formularioEditar.addEventListener('submit', manejarEdicion);
elementos.btnCancelarEdicion.addEventListener('click', cerrarModalEdicion);
elementos.btnCerrarQr.addEventListener('click', () => elementos.modalQr.classList.add('oculto'));
elementos.btnDescargarQr.addEventListener('click', descargarImagenQr);
elementos.filtroFecha.addEventListener('change', actualizarMetricas);
elementos.btnDescargarReporte.addEventListener('click', descargarReporteCsv);

verificarAcceso();