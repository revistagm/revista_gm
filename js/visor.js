import { CONSTANTES } from './configuracion.js';
import {
  obtenerRevistaPorId,
  obtenerTodasLasRevistas,
  crearSesionLectura,
  actualizarSesionLectura,
  registrarEventoPagina
} from './serviciosSupabase.js';

pdfjsLib.GlobalWorkerOptions.workerSrc = CONSTANTES.URL_WORKER_PDFJS;

const elementos = {
  vistaBiblioteca: document.getElementById('vista-biblioteca'),
  gridBiblioteca: document.getElementById('grid-biblioteca'),
  contadorEdiciones: document.getElementById('contador-ediciones'),
  vistaVisor: document.getElementById('vista-visor'),
  escenario: document.getElementById('escenario'),
  titulo: document.getElementById('titulo-revista'),
  cargador: document.getElementById('cargador'),
  textoCargador: document.getElementById('texto-cargador'),
  envolturaZoom: document.getElementById('envoltura-zoom'),
  contenedorLibro: document.getElementById('libro-interactivo'),
  indicadorPagina: document.getElementById('indicador-pagina'),
  indicadorZoom: document.getElementById('indicador-zoom'),
  btnAnterior: document.getElementById('btn-anterior'),
  btnSiguiente: document.getElementById('btn-siguiente'),
  btnZoomMas: document.getElementById('btn-zoom-mas'),
  btnZoomMenos: document.getElementById('btn-zoom-menos'),
  btnPantallaCompleta: document.getElementById('btn-pantalla-completa'),
  botonesReaccion: document.querySelectorAll('.btn-reaccion')
};

const estadoVisor = {
  idRevista: new URLSearchParams(window.location.search).get('id'),
  instanciaLibro: null,
  idSesion: null,
  paginaActual: 1,
  totalPaginas: 0,
  paginaMaximaAlcanzada: 1,
  marcaTiempoEntrada: Date.now(),
  nivelZoom: 1,
  reaccionesPorPagina: new Map()
};

async function iniciarAplicacion() {
  if (!estadoVisor.idRevista) {
    await mostrarBibliotecaPublica();
    return;
  }

  elementos.vistaVisor.classList.remove('oculto');
  try {
    const revista = await obtenerRevistaPorId(estadoVisor.idRevista);
    elementos.titulo.textContent = revista.titulo;
    document.title = revista.titulo;

    await inicializarSesion();
    await renderizarDocumentoPdf(revista.url_pdf);
    iniciarLatidoActividad();
  } catch {
    elementos.textoCargador.textContent = 'No se pudo cargar la revista solicitada.';
  }
}

async function renderizarPortadaMiniatura(urlPdf, lienzo) {
  try {
    const documentoPdf = await pdfjsLib.getDocument(urlPdf).promise;
    const primeraPagina = await documentoPdf.getPage(1);
    const vista = primeraPagina.getViewport({ scale: 0.9 });
    const contexto = lienzo.getContext('2d');
    lienzo.width = vista.width;
    lienzo.height = vista.height;
    await primeraPagina.render({ canvasContext: contexto, viewport: vista }).promise;
  } catch {
    lienzo.remove();
  }
}

function formatearFechaEditorial(fechaIso) {
  if (!fechaIso) return '';
  return new Date(fechaIso).toLocaleDateString('es-MX', {
    month: 'long',
    year: 'numeric'
  });
}

function crearTarjetaDestacada(revista) {
  const tarjeta = document.createElement('a');
  tarjeta.className = 'tarjeta-destacada';
  tarjeta.href = `index.html?id=${revista.id}`;

  const zonaPortada = document.createElement('div');
  zonaPortada.className = 'destacada-portada';
  const portadaWrapper = document.createElement('div');
  portadaWrapper.className = 'portada-wrapper';
  const lienzo = document.createElement('canvas');
  portadaWrapper.appendChild(lienzo);
  zonaPortada.appendChild(portadaWrapper);
  renderizarPortadaMiniatura(revista.url_pdf, lienzo);

  const cuerpo = document.createElement('div');
  cuerpo.className = 'destacada-cuerpo';

  const pill = document.createElement('span');
  pill.className = 'pill-nueva';
  pill.textContent = 'Edición destacada';

  const fecha = formatearFechaEditorial(revista.creado_en);
  const meta = document.createElement('span');
  meta.className = 'meta-edicion';
  meta.textContent = fecha
    ? `${fecha} · ${revista.total_paginas} páginas`
    : `${revista.total_paginas} páginas`;

  const titulo = document.createElement('h2');
  titulo.textContent = revista.titulo;

  const descripcion = document.createElement('p');
  descripcion.className = 'destacada-descripcion';
  descripcion.textContent = 'Explora esta edición interactiva a doble página, haz zoom en cada detalle y comparte tu reacción favorita.';

  const boton = document.createElement('span');
  boton.className = 'btn-editorial-cta';
  boton.textContent = 'Abrir edición →';

  cuerpo.append(pill, meta, titulo, descripcion, boton);
  tarjeta.append(zonaPortada, cuerpo);
  return tarjeta;
}

function crearTarjetaSecundaria(revista) {
  const tarjeta = document.createElement('a');
  tarjeta.className = 'tarjeta-edicion';
  tarjeta.href = `index.html?id=${revista.id}`;

  const portadaWrapper = document.createElement('div');
  portadaWrapper.className = 'portada-wrapper';
  const lienzo = document.createElement('canvas');
  portadaWrapper.appendChild(lienzo);
  renderizarPortadaMiniatura(revista.url_pdf, lienzo);

  const info = document.createElement('div');
  info.className = 'info-edicion';

  const fecha = formatearFechaEditorial(revista.creado_en);
  const meta = document.createElement('span');
  meta.className = 'meta-edicion';
  meta.textContent = fecha
    ? `${fecha} · ${revista.total_paginas} páginas`
    : `${revista.total_paginas} páginas`;

  const titulo = document.createElement('h2');
  titulo.textContent = revista.titulo;

  const boton = document.createElement('span');
  boton.className = 'btn-leer-card';
  boton.textContent = 'Leer edición →';

  info.append(meta, titulo, boton);
  tarjeta.append(portadaWrapper, info);
  return tarjeta;
}

async function mostrarBibliotecaPublica() {
  document.title = 'Biblioteca de Revistas';
  elementos.vistaBiblioteca.classList.remove('oculto');

  try {
    const revistas = await obtenerTodasLasRevistas();
    elementos.gridBiblioteca.textContent = '';

    const textoContador = revistas.length === 1 ? '1 EDICIÓN' : `${revistas.length} EDICIONES`;
    if (elementos.contadorEdiciones) {
      elementos.contadorEdiciones.textContent = textoContador;
    }

    if (revistas.length === 0) {
      const vacio = document.createElement('p');
      vacio.textContent = 'Aún no hay ediciones publicadas.';
      elementos.gridBiblioteca.appendChild(vacio);
      return;
    }

    elementos.gridBiblioteca.classList.toggle('una-edicion', revistas.length === 1);

    const fragmento = document.createDocumentFragment();
    revistas.forEach((revista, indice) => {
      const nodo = indice === 0
        ? crearTarjetaDestacada(revista)
        : crearTarjetaSecundaria(revista);
      fragmento.appendChild(nodo);
    });

    elementos.gridBiblioteca.appendChild(fragmento);
  } catch {
    elementos.gridBiblioteca.textContent = 'Error al cargar la biblioteca.';
  }
}

async function inicializarSesion() {
  const claveStorage = `sesion_revista_${estadoVisor.idRevista}`;
  const sesionGuardada = sessionStorage.getItem(claveStorage);

  if (sesionGuardada) {
    estadoVisor.idSesion = sesionGuardada;
    return;
  }

  const nuevoId = await crearSesionLectura(estadoVisor.idRevista);
  if (nuevoId) {
    estadoVisor.idSesion = nuevoId;
    sessionStorage.setItem(claveStorage, nuevoId);
  }
}

function obtenerPaginasVisibles(paginaBase) {
  const orientacion = estadoVisor.instanciaLibro?.getOrientation();
  const esVistaDoble =
    orientacion === 'landscape' &&
    paginaBase > 1 &&
    paginaBase < estadoVisor.totalPaginas;

  return esVistaDoble ? [paginaBase, paginaBase + 1] : [paginaBase];
}

async function renderizarDocumentoPdf(urlPdf) {
  const documentoPdf = await pdfjsLib.getDocument(urlPdf).promise;
  estadoVisor.totalPaginas = documentoPdf.numPages;

  let proporcion = 0.77;
  const fragmento = document.createDocumentFragment();

  for (let numeroPagina = 1; numeroPagina <= estadoVisor.totalPaginas; numeroPagina++) {
    elementos.textoCargador.textContent = `Preparando página ${numeroPagina} de ${estadoVisor.totalPaginas}...`;
    const pagina = await documentoPdf.getPage(numeroPagina);
    const vista = pagina.getViewport({ scale: 2 });

    if (numeroPagina === 1) {
      proporcion = vista.width / vista.height;
    }

    const contenedorPagina = document.createElement('div');
    contenedorPagina.className = 'pagina';

    const lienzo = document.createElement('canvas');
    const contexto = lienzo.getContext('2d');
    lienzo.width = vista.width;
    lienzo.height = vista.height;

    await pagina.render({ canvasContext: contexto, viewport: vista }).promise;
    contenedorPagina.appendChild(lienzo);
    fragmento.appendChild(contenedorPagina);
  }

  elementos.contenedorLibro.appendChild(fragmento);
  elementos.cargador.style.display = 'none';

  const altoMax = Math.max(Math.round(elementos.escenario.clientHeight * 0.82), 360);
  const anchoMax = Math.round(altoMax * proporcion);

  estadoVisor.instanciaLibro = new St.PageFlip(elementos.contenedorLibro, {
    width: anchoMax,
    height: altoMax,
    size: 'stretch',
    minWidth: 260,
    maxWidth: anchoMax,
    minHeight: 340,
    maxHeight: altoMax,
    showCover: true,
    drawShadow: true,
    maxShadowOpacity: 0.28,
    flippingTime: 750,
    usePortrait: true,
    autoSize: true,
    mobileScrollSupport: false
  });

  estadoVisor.instanciaLibro.loadFromHTML(document.querySelectorAll('.pagina'));
  estadoVisor.marcaTiempoEntrada = Date.now();
  actualizarInterfaz(1);

  estadoVisor.instanciaLibro.on('flip', (evento) => {
    const nuevaPagina = evento.data + 1;
    guardarTiempoPagina(estadoVisor.paginaActual);

    estadoVisor.paginaActual = nuevaPagina;
    estadoVisor.marcaTiempoEntrada = Date.now();

    actualizarInterfaz(nuevaPagina);
    actualizarRetencion(nuevaPagina);
  });
}

function actualizarInterfaz(paginaBase) {
  const paginasVisibles = obtenerPaginasVisibles(paginaBase);
  const textoPagina =
    paginasVisibles.length > 1
      ? `${paginasVisibles[0]}-${paginasVisibles[1]}`
      : `${paginasVisibles[0]}`;

  elementos.indicadorPagina.textContent = `${textoPagina} / ${estadoVisor.totalPaginas}`;

  const reaccionesHechas = estadoVisor.reaccionesPorPagina.get(paginaBase) || new Set();
  elementos.botonesReaccion.forEach((boton) => {
    const tipo = boton.dataset.reaccion;
    boton.classList.toggle('activo', reaccionesHechas.has(tipo));
  });
}

async function guardarTiempoPagina(paginaBase) {
  if (!estadoVisor.idSesion) return;

  const segundos = Math.min(Math.round((Date.now() - estadoVisor.marcaTiempoEntrada) / 1000), 300);
  if (segundos < 1) return;

  const paginasVisibles = obtenerPaginasVisibles(paginaBase);
  await Promise.all(
    paginasVisibles.map((numeroPagina) =>
      registrarEventoPagina({
        idRevista: estadoVisor.idRevista,
        idSesion: estadoVisor.idSesion,
        numeroPagina,
        duracionSegundos: segundos
      })
    )
  );
}

async function actualizarRetencion(paginaBase) {
  const paginasVisibles = obtenerPaginasVisibles(paginaBase);
  const paginaMasAlta = paginasVisibles[paginasVisibles.length - 1];

  if (!estadoVisor.idSesion || paginaMasAlta <= estadoVisor.paginaMaximaAlcanzada) return;

  estadoVisor.paginaMaximaAlcanzada = paginaMasAlta;
  await actualizarSesionLectura(estadoVisor.idSesion, paginaMasAlta);
}

function iniciarLatidoActividad() {
  setInterval(() => {
    if (estadoVisor.idSesion && document.visibilityState === 'visible') {
      actualizarSesionLectura(estadoVisor.idSesion);
    }
  }, CONSTANTES.INTERVALO_LATIDO_MS);
}

function aplicarZoom(delta) {
  estadoVisor.nivelZoom = Math.min(2, Math.max(0.8, +(estadoVisor.nivelZoom + delta).toFixed(1)));
  elementos.envolturaZoom.style.transform = `scale(${estadoVisor.nivelZoom})`;
  elementos.indicadorZoom.textContent = `${Math.round(estadoVisor.nivelZoom * 100)}%`;
}

function lanzarParticula(boton, rutaImg) {
  const rect = boton.getBoundingClientRect();
  const img = document.createElement('img');
  img.src = rutaImg;
  img.className = 'particula-reaccion';
  img.style.left = `${rect.left}px`;
  img.style.top = `${rect.top}px`;
  document.body.appendChild(img);
  setTimeout(() => img.remove(), 900);
}

elementos.botonesReaccion.forEach((boton) => {
  boton.addEventListener('click', async () => {
    const tipo = boton.dataset.reaccion;
    const { idSesion, idRevista, paginaActual, reaccionesPorPagina } = estadoVisor;
    if (!idSesion) return;

    if (!reaccionesPorPagina.has(paginaActual)) {
      reaccionesPorPagina.set(paginaActual, new Set());
    }

    const conjunto = reaccionesPorPagina.get(paginaActual);
    if (conjunto.has(tipo)) return;

    conjunto.add(tipo);
    boton.classList.add('activo');
    lanzarParticula(boton, boton.querySelector('img').src);

    const paginasVisibles = obtenerPaginasVisibles(paginaActual);
    await Promise.all(
      paginasVisibles.map((numeroPagina) =>
        registrarEventoPagina({
          idRevista,
          idSesion,
          numeroPagina,
          duracionSegundos: 0,
          tipoReaccion: tipo
        })
      )
    );
  });
});

elementos.btnAnterior.addEventListener('click', () => estadoVisor.instanciaLibro?.flipPrev());
elementos.btnSiguiente.addEventListener('click', () => estadoVisor.instanciaLibro?.flipNext());
elementos.btnZoomMas.addEventListener('click', () => aplicarZoom(0.2));
elementos.btnZoomMenos.addEventListener('click', () => aplicarZoom(-0.2));

elementos.btnPantallaCompleta.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.();
  } else {
    document.exitFullscreen?.();
  }
});

document.addEventListener('keydown', (evento) => {
  if (!estadoVisor.instanciaLibro) return;
  if (evento.key === 'ArrowRight') estadoVisor.instanciaLibro.flipNext();
  if (evento.key === 'ArrowLeft') estadoVisor.instanciaLibro.flipPrev();
});

document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    guardarTiempoPagina(estadoVisor.paginaActual);
  } else {
    estadoVisor.marcaTiempoEntrada = Date.now();
  }
});

iniciarAplicacion();