document.addEventListener('DOMContentLoaded', () => {
  const API_ADMIN = '../api/admin.php';
  const API_AUTH = '../api/auth.php';

  let categorias = [];
  let productos = [];
  let suscriptores = [];
  let quitarImagenCategoria = false;

  /* ========================================================================
     REFERENCIAS AL DOM
     ======================================================================== */
  const usuarioConectado = document.getElementById('usuario-conectado');
  const btnCerrarSesion = document.getElementById('boton-cerrar-sesion');

  // Textos de secciones
  const formSecciones = document.getElementById('formulario-secciones');
  const estadoSecciones = document.getElementById('estado-guardado-secciones');

  // Categorías
  const btnNuevaCategoria = document.getElementById('boton-nueva-categoria');
  const tablaCategorias = document.getElementById('tabla-categorias-admin');
  const msgSinCategorias = document.getElementById('mensaje-sin-categorias');

  const fondoModalCat = document.getElementById('modal-fondo-categoria');
  const modalCat = document.getElementById('modal-categoria');
  const tituloModalCat = document.getElementById('titulo-modal-categoria');
  const formCat = document.getElementById('formulario-categoria');
  const campoCatId = document.getElementById('campo-cat-id');
  const campoCatNombre = document.getElementById('campo-cat-nombre');
  const campoCatSlug = document.getElementById('campo-cat-slug');
  const campoCatEnRitual = document.getElementById('campo-cat-en-ritual');
  const camposRitualExtra = document.getElementById('campos-ritual-extra');
  const campoCatRitualTitulo = document.getElementById('campo-cat-ritual-titulo');
  const campoCatRitualSubtitulo = document.getElementById('campo-cat-ritual-subtitulo');
  const campoCatImagen = document.getElementById('campo-cat-imagen');
  const catArchivoVacio = document.getElementById('cat-archivo-vacio');
  const catArchivoCargado = document.getElementById('cat-archivo-cargado');
  const catImgPreview = document.getElementById('cat-imagen-preview');
  const catNombreArchivo = document.getElementById('cat-nombre-archivo');
  const catMetaArchivo = document.getElementById('cat-meta-archivo');
  const campoCatOrden = document.getElementById('campo-cat-orden');
  const campoCatActiva = document.getElementById('campo-cat-activa');

  // Productos
  const buscadorProductos = document.getElementById('buscador-catalogo-admin');
  const btnNuevoProducto = document.getElementById('boton-nuevo-producto');
  const tablaProductos = document.getElementById('tabla-productos-admin');
  const msgSinProductos = document.getElementById('mensaje-sin-productos');

  const fondoModalProd = document.getElementById('modal-fondo-producto');
  const modalProd = document.getElementById('modal-producto');
  const tituloModalProd = document.getElementById('titulo-modal-producto');
  const formProd = document.getElementById('formulario-producto');
  const campoProdId = document.getElementById('campo-producto-id');
  const campoNombre = document.getElementById('campo-nombre');
  const campoDescripcion = document.getElementById('campo-descripcion');
  const campoPrecio = document.getElementById('campo-precio');
  const campoImagen = document.getElementById('campo-imagen');
  const prodArchivoVacio = document.getElementById('archivo-estado-vacio');
  const prodArchivoCargado = document.getElementById('archivo-estado-cargado');
  const prodImgPreview = document.getElementById('imagen-preview-producto');
  const prodNombreArchivo = document.getElementById('nombre-archivo-producto');
  const prodMetaArchivo = document.getElementById('meta-archivo-producto');
  const campoEtiqueta = document.getElementById('campo-etiqueta');
  const campoSku = document.getElementById('campo-sku');
  const campoCategoria = document.getElementById('campo-categoria');
  const campoCalificacion = document.getElementById('campo-calificacion');
  const campoDisponible = document.getElementById('campo-disponible');
  const campoStock = document.getElementById('campo-stock');

  // Suscriptores
  const tablaSuscriptores = document.getElementById('tabla-suscriptores-admin');
  const msgSinSuscriptores = document.getElementById('mensaje-sin-suscriptores');
  const btnCopiarSuscriptores = document.getElementById('boton-copiar-suscriptores');
  const btnExportarCsv = document.getElementById('boton-exportar-csv');
  const btnGmailCco = document.getElementById('boton-gmail-cco');

  /* ========================================================================
     UTILIDADES
     ======================================================================== */
  function escaparHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatearPrecio(valor) {
    return '$ ' + Number(valor || 0).toLocaleString('es-AR', { maximumFractionDigits: 0 });
  }

  function generarSlug(texto) {
    return texto
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  function rutaImagenAdmin(ruta) {
    if (!ruta) return '';
    if (ruta.startsWith('http') || ruta.startsWith('data:') || ruta.startsWith('../')) return ruta;
    return '../' + ruta.replace(/^\/+/, '');
  }

  function formatearFecha(fechaSql) {
    if (!fechaSql) return '-';
    const d = new Date(fechaSql.replace(' ', 'T'));
    return Number.isNaN(d.getTime()) ? fechaSql : d.toLocaleString('es-AR', {
      day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
    });
  }

  function mostrarPreviewImagen(inputEl, vacioEl, cargadoEl, imgEl, nombreEl, metaEl, rutaExistente = '') {
    const archivo = inputEl.files?.[0];
    if (archivo) {
      const url = URL.createObjectURL(archivo);
      imgEl.src = url;
      nombreEl.textContent = archivo.name;
      metaEl.textContent = `${(archivo.size / 1024).toFixed(1)} KB — ${archivo.type}`;
      vacioEl.hidden = true;
      cargadoEl.hidden = false;
      return;
    }

    if (rutaExistente) {
      imgEl.src = rutaImagenAdmin(rutaExistente);
      nombreEl.textContent = rutaExistente.split('/').pop();
      metaEl.textContent = 'Imagen actual guardada';
      vacioEl.hidden = true;
      cargadoEl.hidden = false;
      return;
    }

    imgEl.src = '';
    vacioEl.hidden = false;
    cargadoEl.hidden = true;
  }

  /* ========================================================================
     CARGA INICIAL Y SESIÓN
     ======================================================================== */
  async function cargarTodo() {
    try {
      const res = await fetch(`${API_ADMIN}?accion=cargar_todo`, { credentials: 'same-origin' });
      if (res.status === 401) {
        window.location.href = 'login.html';
        return;
      }

      const data = await res.json();
      if (!data.ok) throw new Error(data.error || 'Error al cargar datos.');

      if (usuarioConectado && data.usuario) {
        usuarioConectado.textContent = data.usuario;
      }

      poblarFormularioSecciones(data.secciones || {});
      categorias = data.categorias || [];
      productos = data.productos || [];
      suscriptores = data.suscriptores || [];

      renderizarCategorias();
      poblarSelectCategorias();
      renderizarProductos();
      renderizarSuscriptores();
    } catch (err) {
      alert(err.message);
    }
  }

  btnCerrarSesion?.addEventListener('click', async () => {
    await fetch(`${API_AUTH}?accion=logout`, { credentials: 'same-origin' });
    window.location.href = 'login.html';
  });

  /* ========================================================================
     1. TEXTOS DE SECCIONES
     ======================================================================== */
  function poblarFormularioSecciones(secciones) {
    if (secciones.rituales) {
      document.getElementById('sec-ritual-eyebrow').value = secciones.rituales.eyebrow || '';
      document.getElementById('sec-ritual-titulo').value = secciones.rituales.titulo || '';
      document.getElementById('sec-ritual-bajada').value = secciones.rituales.bajada || '';
    }
    if (secciones.catalogo) {
      document.getElementById('sec-catalogo-eyebrow').value = secciones.catalogo.eyebrow || '';
      document.getElementById('sec-catalogo-titulo').value = secciones.catalogo.titulo || '';
      document.getElementById('sec-catalogo-bajada').value = secciones.catalogo.bajada || '';
    }
  }

  formSecciones?.addEventListener('submit', async (e) => {
    e.preventDefault();
    estadoSecciones.textContent = 'Guardando...';

    const payload = {
      ritual_eyebrow: document.getElementById('sec-ritual-eyebrow').value.trim(),
      ritual_titulo: document.getElementById('sec-ritual-titulo').value.trim(),
      ritual_bajada: document.getElementById('sec-ritual-bajada').value.trim(),
      catalogo_eyebrow: document.getElementById('sec-catalogo-eyebrow').value.trim(),
      catalogo_titulo: document.getElementById('sec-catalogo-titulo').value.trim(),
      catalogo_bajada: document.getElementById('sec-catalogo-bajada').value.trim(),
    };

    try {
      const res = await fetch(`${API_ADMIN}?accion=guardar_secciones`, {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'No se pudieron guardar los textos.');

      estadoSecciones.textContent = '✓ Textos guardados en la tienda online';
      window.setTimeout(() => { estadoSecciones.textContent = ''; }, 3500);
    } catch (err) {
      estadoSecciones.textContent = '';
      alert(err.message);
    }
  });

  /* ========================================================================
     2. CATEGORÍAS Y TARJETAS DE "COMPRA POR RITUAL"
     ======================================================================== */
  function poblarSelectCategorias() {
    if (!campoCategoria) return;
    campoCategoria.innerHTML = categorias
      .map((cat) => `<option value="${cat.id}">${escaparHtml(cat.nombre)}</option>`)
      .join('');
  }

  function renderizarCategorias() {
    if (!tablaCategorias) return;

    if (categorias.length === 0) {
      tablaCategorias.innerHTML = '';
      msgSinCategorias.hidden = false;
      return;
    }

    msgSinCategorias.hidden = true;
    tablaCategorias.innerHTML = categorias.map((cat) => {
      const fotoHtml = cat.imagen_ritual
        ? `<img src="${escaparHtml(rutaImagenAdmin(cat.imagen_ritual))}" alt="${escaparHtml(cat.nombre)}" class="tabla-catalogo__miniatura">`
        : `<span class="tabla-catalogo__sin-foto">Sin foto</span>`;

      const enRitual = Number(cat.mostrar_en_ritual) === 1;
      const activa = Number(cat.activo) === 1;

      return `
        <tr>
          <td><strong>${Number(cat.orden)}</strong></td>
          <td>${fotoHtml}</td>
          <td>
            <span class="tabla-catalogo__titulo-prod">${escaparHtml(cat.nombre)}</span>
            <span class="tabla-catalogo__desc-prod">slug: ${escaparHtml(cat.slug)}</span>
          </td>
          <td>
            <span class="tabla-catalogo__titulo-prod">${escaparHtml(cat.titulo_ritual || '—')}</span>
            <span class="tabla-catalogo__desc-prod">${escaparHtml(cat.subtitulo_ritual || 'Solo filtro de catálogo')}</span>
          </td>
          <td>
            <span class="pildora-estado ${enRitual ? 'pildora-estado--activa' : 'pildora-estado--inactiva'}">
              ${enRitual ? 'Sí, con tarjeta' : 'Solo filtro'}
            </span>
          </td>
          <td>
            <span class="pildora-estado ${activa ? 'pildora-estado--activa' : 'pildora-estado--inactiva'}">
              ${activa ? 'Activa' : 'Oculta'}
            </span>
          </td>
          <td>
            <div class="tabla-catalogo__acciones-celda">
              <button type="button" class="boton-admin boton-admin--neutro boton-admin--tabla" data-editar-cat="${cat.id}">Editar</button>
              <button type="button" class="boton-admin boton-admin--peligro boton-admin--tabla" data-eliminar-cat="${cat.id}" aria-label="Eliminar ${escaparHtml(cat.nombre)}">🗑</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  function abrirModalCategoria(cat = null) {
    formCat.reset();
    quitarImagenCategoria = false;
    campoCatImagen.value = '';

    if (cat) {
      tituloModalCat.textContent = 'Editar categoría';
      campoCatId.value = cat.id;
      campoCatNombre.value = cat.nombre;
      campoCatSlug.value = cat.slug;
      campoCatSlug.dataset.editado = '1';
      campoCatEnRitual.checked = Number(cat.mostrar_en_ritual) === 1;
      campoCatRitualTitulo.value = cat.titulo_ritual || '';
      campoCatRitualSubtitulo.value = cat.subtitulo_ritual || '';
      campoCatOrden.value = cat.orden || 1;
      campoCatActiva.checked = Number(cat.activo) === 1;
      mostrarPreviewImagen(campoCatImagen, catArchivoVacio, catArchivoCargado, catImgPreview, catNombreArchivo, catMetaArchivo, cat.imagen_ritual || '');
    } else {
      tituloModalCat.textContent = 'Nueva categoría';
      campoCatId.value = '';
      campoCatSlug.dataset.editado = '';
      campoCatEnRitual.checked = true;
      campoCatOrden.value = categorias.length + 1;
      campoCatActiva.checked = true;
      mostrarPreviewImagen(campoCatImagen, catArchivoVacio, catArchivoCargado, catImgPreview, catNombreArchivo, catMetaArchivo, '');
    }

    camposRitualExtra.hidden = !campoCatEnRitual.checked;
    fondoModalCat.hidden = false;
    modalCat.hidden = false;
    document.body.style.overflow = 'hidden';
    campoCatNombre.focus();
  }

  function cerrarModalCategoria() {
    fondoModalCat.hidden = true;
    modalCat.hidden = true;
    document.body.style.overflow = '';
  }

  btnNuevaCategoria?.addEventListener('click', () => abrirModalCategoria(null));
  document.getElementById('boton-cerrar-modal-categoria')?.addEventListener('click', cerrarModalCategoria);
  document.getElementById('boton-cancelar-modal-categoria')?.addEventListener('click', cerrarModalCategoria);
  fondoModalCat?.addEventListener('click', cerrarModalCategoria);

  campoCatNombre?.addEventListener('input', () => {
    if (!campoCatSlug.dataset.editado) {
      campoCatSlug.value = generarSlug(campoCatNombre.value);
    }
  });

  campoCatSlug?.addEventListener('input', () => {
    campoCatSlug.dataset.editado = '1';
  });

  campoCatEnRitual?.addEventListener('change', () => {
    camposRitualExtra.hidden = !campoCatEnRitual.checked;
  });

  campoCatImagen?.addEventListener('change', () => {
    quitarImagenCategoria = false;
    mostrarPreviewImagen(campoCatImagen, catArchivoVacio, catArchivoCargado, catImgPreview, catNombreArchivo, catMetaArchivo);
  });

  document.getElementById('boton-cat-cambiar-imagen')?.addEventListener('click', () => campoCatImagen.click());
  document.getElementById('boton-cat-quitar-imagen')?.addEventListener('click', () => {
    campoCatImagen.value = '';
    quitarImagenCategoria = true;
    mostrarPreviewImagen(campoCatImagen, catArchivoVacio, catArchivoCargado, catImgPreview, catNombreArchivo, catMetaArchivo, '');
  });

  formCat?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(formCat);
    if (!campoCatEnRitual.checked) formData.delete('mostrar_en_ritual');
    if (!campoCatActiva.checked) formData.delete('activo');
    if (quitarImagenCategoria) formData.append('quitar_imagen', '1');

    try {
      const res = await fetch(`${API_ADMIN}?accion=guardar_categoria`, {
        method: 'POST',
        credentials: 'same-origin',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'No se pudo guardar la categoría.');

      cerrarModalCategoria();
      await cargarTodo();
    } catch (err) {
      alert(err.message);
    }
  });

  tablaCategorias?.addEventListener('click', async (e) => {
    const btnEdit = e.target.closest('[data-editar-cat]');
    if (btnEdit) {
      const cat = categorias.find((c) => String(c.id) === btnEdit.dataset.editarCat);
      if (cat) abrirModalCategoria(cat);
      return;
    }

    const btnDel = e.target.closest('[data-eliminar-cat]');
    if (btnDel) {
      if (!confirm('¿Seguro que querés eliminar esta categoría?')) return;
      try {
        const res = await fetch(`${API_ADMIN}?accion=eliminar_categoria`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: Number(btnDel.dataset.eliminarCat) }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'No se pudo eliminar.');
        await cargarTodo();
      } catch (err) {
        alert(err.message);
      }
    }
  });

  /* ========================================================================
     3. PRODUCTOS DEL CATÁLOGO
     ======================================================================== */
  function renderizarProductos() {
    if (!tablaProductos) return;
    const q = (buscadorProductos?.value || '').trim().toLowerCase();

    const filtrados = productos.filter((p) => {
      if (!q) return true;
      return `${p.nombre} ${p.sku} ${p.categoria_nombre} ${p.descripcion}`.toLowerCase().includes(q);
    });

    if (filtrados.length === 0) {
      tablaProductos.innerHTML = '';
      msgSinProductos.hidden = false;
      return;
    }

    msgSinProductos.hidden = true;
    tablaProductos.innerHTML = filtrados.map((p) => {
      const activo = Number(p.activo) === 1;
      const stockTexto = p.stock !== null && p.stock !== '' ? `Stock: ${p.stock}` : 'Stock libre';
      const etiquetaTexto = p.etiqueta ? `${escaparHtml(p.etiqueta)} · ` : '';

      return `
        <tr>
          <td>
            <img src="${escaparHtml(rutaImagenAdmin(p.imagen))}" alt="${escaparHtml(p.nombre)}" class="tabla-catalogo__miniatura">
          </td>
          <td>
            <span class="tabla-catalogo__titulo-prod">${escaparHtml(p.nombre)}</span>
            <span class="tabla-catalogo__desc-prod">${escaparHtml(p.descripcion)}</span>
          </td>
          <td><strong>${escaparHtml(p.sku)}</strong></td>
          <td><span class="pildora-categoria">${escaparHtml(p.categoria_nombre)}</span></td>
          <td><strong>${formatearPrecio(p.precio)}</strong></td>
          <td>
            <span class="tabla-catalogo__desc-prod">${etiquetaTexto}${stockTexto}</span>
          </td>
          <td>
            <span class="pildora-estado ${activo ? 'pildora-estado--activa' : 'pildora-estado--inactiva'}">
              ${activo ? 'Disponible' : 'Oculto'}
            </span>
          </td>
          <td>
            <div class="tabla-catalogo__acciones-celda">
              <button type="button" class="boton-admin boton-admin--neutro boton-admin--tabla" data-editar-prod="${p.id}">Editar</button>
              <button type="button" class="boton-admin boton-admin--peligro boton-admin--tabla" data-eliminar-prod="${p.id}" aria-label="Eliminar ${escaparHtml(p.nombre)}">🗑</button>
            </div>
          </td>
        </tr>
      `;
    }).join('');
  }

  buscadorProductos?.addEventListener('input', renderizarProductos);

  function abrirModalProducto(prod = null) {
    if (categorias.length === 0) {
      alert('Primero creá al menos una categoría para poder asociar productos.');
      return;
    }

    formProd.reset();
    campoImagen.value = '';
    poblarSelectCategorias();

    if (prod) {
      tituloModalProd.textContent = 'Editar producto';
      campoProdId.value = prod.id;
      campoNombre.value = prod.nombre;
      campoDescripcion.value = prod.descripcion;
      campoPrecio.value = Math.round(Number(prod.precio));
      campoEtiqueta.value = prod.etiqueta || '';
      campoSku.value = prod.sku;
      campoCategoria.value = String(prod.categoria_id);
      campoCalificacion.value = prod.calificacion ?? '';
      campoDisponible.checked = Number(prod.activo) === 1;
      campoStock.value = prod.stock ?? '';
      mostrarPreviewImagen(campoImagen, prodArchivoVacio, prodArchivoCargado, prodImgPreview, prodNombreArchivo, prodMetaArchivo, prod.imagen);
    } else {
      tituloModalProd.textContent = 'Nuevo producto';
      campoProdId.value = '';
      campoDisponible.checked = true;
      mostrarPreviewImagen(campoImagen, prodArchivoVacio, prodArchivoCargado, prodImgPreview, prodNombreArchivo, prodMetaArchivo, '');
    }

    fondoModalProd.hidden = false;
    modalProd.hidden = false;
    document.body.style.overflow = 'hidden';
    campoNombre.focus();
  }

  function cerrarModalProducto() {
    fondoModalProd.hidden = true;
    modalProd.hidden = true;
    document.body.style.overflow = '';
  }

  btnNuevoProducto?.addEventListener('click', () => abrirModalProducto(null));
  document.getElementById('boton-cerrar-modal')?.addEventListener('click', cerrarModalProducto);
  document.getElementById('boton-cancelar-modal')?.addEventListener('click', cerrarModalProducto);
  fondoModalProd?.addEventListener('click', cerrarModalProducto);

  campoImagen?.addEventListener('change', () => {
    mostrarPreviewImagen(campoImagen, prodArchivoVacio, prodArchivoCargado, prodImgPreview, prodNombreArchivo, prodMetaArchivo);
  });

  document.getElementById('boton-cambiar-imagen')?.addEventListener('click', () => campoImagen.click());
  document.getElementById('boton-quitar-imagen')?.addEventListener('click', () => {
    campoImagen.value = '';
    mostrarPreviewImagen(campoImagen, prodArchivoVacio, prodArchivoCargado, prodImgPreview, prodNombreArchivo, prodMetaArchivo, '');
  });

  formProd?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(formProd);
    if (!campoDisponible.checked) formData.delete('activo');

    try {
      const res = await fetch(`${API_ADMIN}?accion=guardar_producto`, {
        method: 'POST',
        credentials: 'same-origin',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok || !data.ok) throw new Error(data.error || 'No se pudo guardar el producto.');

      cerrarModalProducto();
      await cargarTodo();
    } catch (err) {
      alert(err.message);
    }
  });

  tablaProductos?.addEventListener('click', async (e) => {
    const btnEdit = e.target.closest('[data-editar-prod]');
    if (btnEdit) {
      const prod = productos.find((p) => String(p.id) === btnEdit.dataset.editarProd);
      if (prod) abrirModalProducto(prod);
      return;
    }

    const btnDel = e.target.closest('[data-eliminar-prod]');
    if (btnDel) {
      if (!confirm('¿Seguro que querés eliminar este producto del catálogo?')) return;
      try {
        const res = await fetch(`${API_ADMIN}?accion=eliminar_producto`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ id: Number(btnDel.dataset.eliminarProd) }),
        });
        const data = await res.json();
        if (!res.ok || !data.ok) throw new Error(data.error || 'No se pudo eliminar.');
        await cargarTodo();
      } catch (err) {
        alert(err.message);
      }
    }
  });

  /* ========================================================================
     4. SUSCRIPTORES (COPIAR, CSV PARA EXCEL, GMAIL CCO Y ELIMINAR)
     ======================================================================== */
  function renderizarSuscriptores() {
    if (!tablaSuscriptores) return;

    if (suscriptores.length === 0) {
      tablaSuscriptores.innerHTML = '';
      msgSinSuscriptores.hidden = false;
      return;
    }

    msgSinSuscriptores.hidden = true;
    tablaSuscriptores.innerHTML = suscriptores.map((s, idx) => `
      <tr>
        <td><strong>${idx + 1}</strong></td>
        <td><strong>${escaparHtml(s.email)}</strong></td>
        <td>${escaparHtml(formatearFecha(s.creado_en))}</td>
        <td>
          <div class="tabla-catalogo__acciones-celda">
            <a
              href="https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(s.email)}"
              target="_blank"
              rel="noopener noreferrer"
              class="boton-admin boton-admin--neutro boton-admin--tabla"
            >Escribir</a>
            <button type="button" class="boton-admin boton-admin--peligro boton-admin--tabla" data-eliminar-sus="${s.id}" aria-label="Eliminar ${escaparHtml(s.email)}">🗑</button>
          </div>
        </td>
      </tr>
    `).join('');
  }

  btnCopiarSuscriptores?.addEventListener('click', async () => {
    if (suscriptores.length === 0) return;
    const lista = suscriptores.map((s) => s.email).join(', ');
    await navigator.clipboard.writeText(lista);
    btnCopiarSuscriptores.textContent = '✓ Copiados';
    window.setTimeout(() => { btnCopiarSuscriptores.textContent = 'Copiar todos'; }, 2000);
  });

  btnExportarCsv?.addEventListener('click', () => {
    if (suscriptores.length === 0) return;
    const filas = [['#', 'Correo Electrónico', 'Fecha de Registro']];
    suscriptores.forEach((s, i) => filas.push([i + 1, s.email, formatearFecha(s.creado_en)]));

    const csv = '\uFEFF' + filas.map((f) => f.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = 'suscriptores-aura-deco.csv';
    enlace.click();
  });

  btnGmailCco?.addEventListener('click', () => {
    if (suscriptores.length === 0) return;
    const bcc = suscriptores.map((s) => s.email).join(',');
    window.open(`https://mail.google.com/mail/?view=cm&fs=1&bcc=${encodeURIComponent(bcc)}`, '_blank', 'noopener,noreferrer');
  });

  tablaSuscriptores?.addEventListener('click', async (e) => {
    const btnDel = e.target.closest('[data-eliminar-sus]');
    if (!btnDel) return;
    if (!confirm('¿Eliminar este suscriptor de la lista?')) return;

    await fetch(`${API_ADMIN}?accion=eliminar_suscriptor`, {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: Number(btnDel.dataset.eliminarSus) }),
    });
    await cargarTodo();
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!modalCat.hidden) cerrarModalCategoria();
      if (!modalProd.hidden) cerrarModalProducto();
    }
  });

  cargarTodo();
});