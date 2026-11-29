document.addEventListener('DOMContentLoaded', () => {
  /* ========================================================================
     CONFIGURACIÓN Y ESTADO GLOBAL
     ======================================================================== */
  const ENVIO_GRATIS_MINIMO = 100000;
  const CLAVE_STORAGE_BOLSA = 'auradeco_bolsa_v1';
  const CLAVE_STORAGE_FAVORITOS = 'auradeco_favoritos_v1';
  const CLAVE_STORAGE_BOLETIN = 'auradeco_boletin_v1';
  const TELEFONO_WHATSAPP = '5491137568603'; // Reemplazar por el número real
  const ENDPOINT_BOLETIN = ''; // Cuando subas el PHP a Hostinger, ej: 'api/suscribir.php'

  let bolsa = leerStorage(CLAVE_STORAGE_BOLSA, []);
  let favoritos = leerStorage(CLAVE_STORAGE_FAVORITOS, []);
  let categoriaActiva = 'todos';
  let textoBusqueda = '';
  let timerAviso = null;

  /* ========================================================================
     REFERENCIAS AL DOM
     ======================================================================== */
  // Menú móvil y accesos rápidos a categorías
  const btnMenu = document.querySelector('.cabecera__boton-menu');
  const navPrincipal = document.getElementById('navegacion-principal');
  const enlacesCategoriaNav = document.querySelectorAll('[data-ir-categoria]');
  const tarjetasRituales = document.querySelectorAll('[data-ritual-categoria]');

  // Buscador
  const btnAbrirBuscador = document.getElementById('boton-abrir-buscador');
  const barraBusqueda = document.getElementById('barra-busqueda');
  const formBusqueda = document.getElementById('formulario-busqueda');
  const inputBusqueda = document.getElementById('input-busqueda');
  const btnLimpiarBusqueda = document.getElementById('boton-limpiar-busqueda');

  // Catálogo y filtros (conectado a tu panel administrativo)
  const seccionCatalogo = document.getElementById('catalogo');
  const contenedorProductos = document.getElementById('contenedor-productos');
  const mensajeVacioCatalogo = document.getElementById('mensaje-vacio-catalogo');
  const botonesFiltro = document.querySelectorAll('.filtros__boton');

  // Calificaciones / Reseñas
  const botonesFiltroEstrellas = document.querySelectorAll('.calificaciones__filtro');
  const tarjetasResenas = document.querySelectorAll('.resena');

  // Boletín (Círculo Botánico)
  const formBoletin = document.getElementById('formulario-boletin');
  const inputEmailBoletin = document.getElementById('email-boletin');

  // Pie de página (<details>)
  const desplegablesPie = document.querySelectorAll('.pie__desplegable');

  // Cajón lateral "Tu bolsa"
  const btnAbrirBolsa = document.getElementById('boton-abrir-bolsa');
  const btnCerrarBolsa = document.getElementById('boton-cerrar-bolsa');
  const btnDescubrirAromas = document.getElementById('boton-descubrir-aromas');
  const fondoBolsa = document.getElementById('fondo-bolsa');
  const cajonBolsa = document.getElementById('cajon-bolsa');
  const contadorCabecera = document.getElementById('contador-bolsa');
  const textoCantidadBolsa = document.getElementById('texto-cantidad-bolsa');
  const barraProgresoEnvio = document.getElementById('barra-progreso-envio');
  const rellenoProgresoEnvio = document.getElementById('relleno-progreso-envio');
  const mensajeEnvioGratis = document.getElementById('mensaje-envio-gratis');
  const bolsaVacia = document.getElementById('bolsa-vacia');
  const listaBolsa = document.getElementById('contenedor-items-bolsa');
  const pieBolsa = document.getElementById('pie-bolsa');
  const subtotalBolsa = document.getElementById('subtotal-bolsa');
  const btnFinalizarPedido = document.getElementById('boton-finalizar-pedido');

  /* ========================================================================
     UTILIDADES Y NOTIFICACIONES (TOAST)
     ======================================================================== */
  function formatearMoneda(valor) {
    return '$ ' + Number(valor || 0).toLocaleString('es-AR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    });
  }

  function leerStorage(clave, valorPorDefecto) {
    try {
      const guardado = localStorage.getItem(clave);
      return guardado ? JSON.parse(guardado) : valorPorDefecto;
    } catch {
      return valorPorDefecto;
    }
  }

  function guardarStorage(clave, valor) {
    try {
      localStorage.setItem(clave, JSON.stringify(valor));
    } catch {
      // Ignorar si el navegador bloquea localStorage
    }
  }

  function mostrarAviso(texto) {
    let aviso = document.getElementById('aviso-flotante');
    if (!aviso) {
      aviso = document.createElement('div');
      aviso.id = 'aviso-flotante';
      aviso.className = 'aviso-flotante';
      aviso.setAttribute('role', 'status');
      aviso.setAttribute('aria-live', 'polite');
      document.body.appendChild(aviso);
    }

    aviso.textContent = texto;
    aviso.classList.add('aviso-flotante--visible');

    window.clearTimeout(timerAviso);
    timerAviso = window.setTimeout(() => {
      aviso.classList.remove('aviso-flotante--visible');
    }, 2400);
  }

  /* ========================================================================
     1. MENÚ MÓVIL
     ======================================================================== */
  function cerrarMenuMovil() {
    if (!navPrincipal || !btnMenu) return;
    navPrincipal.classList.remove('navegacion--abierta');
    btnMenu.setAttribute('aria-expanded', 'false');
  }

  if (btnMenu && navPrincipal) {
    btnMenu.addEventListener('click', () => {
      const abierto = navPrincipal.classList.toggle('navegacion--abierta');
      btnMenu.setAttribute('aria-expanded', String(abierto));
    });

    navPrincipal.addEventListener('click', (e) => {
      if (e.target.closest('.navegacion__enlace')) {
        cerrarMenuMovil();
      }
    });
  }

  /* ========================================================================
     2. RITUALES, NAVEGACIÓN, BUSCADOR Y FILTROS DEL CATÁLOGO
     ======================================================================== */
  function seleccionarCategoria(slug, hacerScroll = false) {
    const slugNormalizado = (slug || 'todos').toLowerCase();
    categoriaActiva = slugNormalizado;

    botonesFiltro.forEach((boton) => {
      const coincide = (boton.dataset.categoria || 'todos').toLowerCase() === slugNormalizado;
      boton.classList.toggle('filtros__boton--activo', coincide);
      boton.setAttribute('aria-selected', String(coincide));
    });

    aplicarFiltrosCatalogo();

    if (hacerScroll && seccionCatalogo) {
      seccionCatalogo.scrollIntoView({ behavior: 'smooth' });
    }
  }

  // Conectar tarjetas de "Compra por ritual" con el catálogo
  tarjetasRituales.forEach((tarjeta) => {
    tarjeta.addEventListener('click', (e) => {
      e.preventDefault();
      seleccionarCategoria(tarjeta.dataset.ritualCategoria, true);
    });
  });

  // Conectar enlaces "Velas" y "Aromas" del header
  enlacesCategoriaNav.forEach((enlace) => {
    enlace.addEventListener('click', (e) => {
      e.preventDefault();
      cerrarMenuMovil();
      seleccionarCategoria(enlace.dataset.irCategoria, true);
    });
  });

  function toggleBuscador(forzarEstado) {
    if (!barraBusqueda || !btnAbrirBuscador) return;
    const mostrar = typeof forzarEstado === 'boolean' ? forzarEstado : barraBusqueda.hidden;

    barraBusqueda.hidden = !mostrar;
    btnAbrirBuscador.setAttribute('aria-expanded', String(mostrar));

    if (mostrar && inputBusqueda) {
      inputBusqueda.focus();
    }
  }

  if (btnAbrirBuscador) {
    btnAbrirBuscador.addEventListener('click', () => toggleBuscador());
  }

  if (formBusqueda) {
    formBusqueda.addEventListener('submit', (e) => {
      e.preventDefault();
      if (seccionCatalogo) {
        seccionCatalogo.scrollIntoView({ behavior: 'smooth' });
      }
    });
  }

  if (inputBusqueda) {
    inputBusqueda.addEventListener('input', (e) => {
      textoBusqueda = e.target.value.trim().toLowerCase();
      if (btnLimpiarBusqueda) {
        btnLimpiarBusqueda.hidden = textoBusqueda.length === 0;
      }
      aplicarFiltrosCatalogo();
    });
  }

  if (btnLimpiarBusqueda && inputBusqueda) {
    btnLimpiarBusqueda.addEventListener('click', () => {
      inputBusqueda.value = '';
      textoBusqueda = '';
      btnLimpiarBusqueda.hidden = true;
      inputBusqueda.focus();
      aplicarFiltrosCatalogo();
    });
  }

  botonesFiltro.forEach((boton) => {
    boton.addEventListener('click', () => {
      seleccionarCategoria(boton.dataset.categoria || 'todos', false);
    });
  });

  function aplicarFiltrosCatalogo() {
    if (!contenedorProductos) return;

    const tarjetas = Array.from(contenedorProductos.querySelectorAll('.producto-tarjeta'));
    let visibles = 0;

    tarjetas.forEach((tarjeta) => {
      const catTarjeta = (tarjeta.dataset.categoria || '').toLowerCase();
      const textoTarjeta = (
        tarjeta.dataset.busqueda || tarjeta.textContent || ''
      ).toLowerCase();

      const coincideCategoria = categoriaActiva === 'todos' || catTarjeta === categoriaActiva;
      const coincideTexto = !textoBusqueda || textoTarjeta.includes(textoBusqueda);

      const mostrar = coincideCategoria && coincideTexto;
      tarjeta.hidden = !mostrar;
      if (mostrar) visibles++;
    });

    if (mensajeVacioCatalogo) {
      if (visibles === 0) {
        mensajeVacioCatalogo.textContent =
          categoriaActiva === 'sahumerios' && !textoBusqueda
            ? 'Sahumerios: próximamente vas a encontrar nuevos ingresos en esta colección.'
            : 'No encontramos aromas con esa búsqueda.';
        mensajeVacioCatalogo.style.display = 'block';
      } else {
        mensajeVacioCatalogo.style.display = 'none';
      }
    }
  }

  /* ========================================================================
     3. FAVORITOS (PERSISTENTES Y COMPATIBLES CON INYECCIÓN DINÁMICA)
     ======================================================================== */
  function obtenerIdProductoDesdeFavorito(botonFav) {
    if (botonFav.dataset.id) return String(botonFav.dataset.id);
    const tarjeta = botonFav.closest('.producto-tarjeta');
    if (tarjeta?.dataset.id) return String(tarjeta.dataset.id);
    const btnAgregar = tarjeta?.querySelector('[data-agregar-bolsa]');
    if (btnAgregar?.dataset.id) return String(btnAgregar.dataset.id);
    return null;
  }

  function sincronizarFavoritosEnDOM() {
    const botonesFav = document.querySelectorAll('.producto-tarjeta__favorito');
    botonesFav.forEach((boton) => {
      const id = obtenerIdProductoDesdeFavorito(boton);
      const esFavorito = Boolean(id && favoritos.includes(id));

      boton.classList.toggle('producto-tarjeta__favorito--activo', esFavorito);
      boton.setAttribute('aria-pressed', String(esFavorito));
      boton.setAttribute(
        'aria-label',
        esFavorito ? 'Quitar de favoritos' : 'Agregar a favoritos'
      );
    });
  }

  function alternarFavorito(id) {
    const idStr = String(id);
    const yaExiste = favoritos.includes(idStr);

    if (yaExiste) {
      favoritos = favoritos.filter((item) => item !== idStr);
      mostrarAviso('Quitado de favoritos');
    } else {
      favoritos.push(idStr);
      mostrarAviso('Guardado en favoritos');
    }

    guardarStorage(CLAVE_STORAGE_FAVORITOS, favoritos);
    sincronizarFavoritosEnDOM();
  }

  document.addEventListener('click', (e) => {
    const botonFav = e.target.closest('.producto-tarjeta__favorito');
    if (!botonFav) return;

    const id = obtenerIdProductoDesdeFavorito(botonFav);
    if (!id) return;
    alternarFavorito(id);
  });

  // Observa cuando el panel admin inyecta productos para aplicar filtros y corazones guardados
  if (contenedorProductos) {
    const observador = new MutationObserver(() => {
      aplicarFiltrosCatalogo();
      sincronizarFavoritosEnDOM();
    });
    observador.observe(contenedorProductos, { childList: true });
  }

  /* ========================================================================
     4. RESEÑAS / CALIFICACIONES POR ESTRELLAS
     ======================================================================== */
  botonesFiltroEstrellas.forEach((boton) => {
    boton.addEventListener('click', () => {
      const filtro = boton.dataset.filtroEstrellas || 'todas';

      botonesFiltroEstrellas.forEach((b) => {
        const activo = b === boton;
        b.classList.toggle('calificaciones__filtro--activo', activo);
        b.setAttribute('aria-pressed', String(activo));
      });

      tarjetasResenas.forEach((resena) => {
        const estrellas = resena.dataset.estrellas || '';
        resena.hidden = filtro !== 'todas' && estrellas !== filtro;
      });
    });
  });

  /* ========================================================================
     5. BOLETÍN (CÍRCULO BOTÁNICO)
     ======================================================================== */
  if (formBoletin && inputEmailBoletin) {
    formBoletin.addEventListener('submit', async (e) => {
      e.preventDefault();

      const email = inputEmailBoletin.value.trim().toLowerCase();
      if (!email) return;

      const botonEnviar = formBoletin.querySelector('button[type="submit"]');
      if (botonEnviar) botonEnviar.disabled = true;

      try {
        if (ENDPOINT_BOLETIN) {
          const respuesta = await fetch(ENDPOINT_BOLETIN, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email })
          });
          if (!respuesta.ok) throw new Error('Error al registrar suscripción');
        } else {
          // Respaldo local mientras conectás la base de datos en Hostinger
          const suscriptores = leerStorage(CLAVE_STORAGE_BOLETIN, []);
          const yaSuscripto = suscriptores.some((s) => s.email === email);
          if (!yaSuscripto) {
            suscriptores.push({
              email,
              fecha: new Date().toLocaleString('es-AR')
            });
            guardarStorage(CLAVE_STORAGE_BOLETIN, suscriptores);
          }
        }

        formBoletin.reset();
        mostrarAviso('Gracias por unirte al Círculo Botánico');
      } catch {
        mostrarAviso('No pudimos registrar tu email. Intentá nuevamente.');
      } finally {
        if (botonEnviar) botonEnviar.disabled = false;
      }
    });
  }

  /* ========================================================================
     6. DESPLEGABLES DEL PIE DE PÁGINA (<details>)
     ======================================================================== */
  desplegablesPie.forEach((actual) => {
    actual.addEventListener('toggle', () => {
      if (!actual.open) return;
      desplegablesPie.forEach((otro) => {
        if (otro !== actual) otro.open = false;
      });
    });
  });

  document.addEventListener('click', (e) => {
    if (e.target.closest('.pie__desplegable')) return;
    desplegablesPie.forEach((item) => {
      item.open = false;
    });
  });

  /* ========================================================================
     7. CAJÓN LATERAL "TU BOLSA" Y ENVÍO GRATIS ($ 100.000)
     ======================================================================== */
  function abrirBolsa() {
    if (!cajonBolsa || !fondoBolsa) return;
    fondoBolsa.hidden = false;
    cajonBolsa.hidden = false;
    document.body.style.overflow = 'hidden';
    if (btnAbrirBolsa) btnAbrirBolsa.setAttribute('aria-expanded', 'true');
    if (btnCerrarBolsa) btnCerrarBolsa.focus();
  }

  function cerrarBolsa() {
    if (!cajonBolsa || !fondoBolsa) return;
    fondoBolsa.hidden = true;
    cajonBolsa.hidden = true;
    document.body.style.overflow = '';
    if (btnAbrirBolsa) {
      btnAbrirBolsa.setAttribute('aria-expanded', 'false');
      btnAbrirBolsa.focus();
    }
  }

  if (btnAbrirBolsa) btnAbrirBolsa.addEventListener('click', abrirBolsa);
  if (btnCerrarBolsa) btnCerrarBolsa.addEventListener('click', cerrarBolsa);
  if (fondoBolsa) fondoBolsa.addEventListener('click', cerrarBolsa);
  if (btnDescubrirAromas) {
    btnDescubrirAromas.addEventListener('click', () => {
      cerrarBolsa();
      seleccionarCategoria('todos', true);
    });
  }

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (cajonBolsa && !cajonBolsa.hidden) cerrarBolsa();
    if (barraBusqueda && !barraBusqueda.hidden) toggleBuscador(false);
    cerrarMenuMovil();
    desplegablesPie.forEach((item) => {
      item.open = false;
    });
  });

  function agregarProductoABolsa(producto) {
    if (!producto || !producto.id) return;

    const existente = bolsa.find((item) => String(item.id) === String(producto.id));
    if (existente) {
      existente.cantidad += 1;
    } else {
      bolsa.push({
        id: String(producto.id),
        nombre: producto.nombre || 'Producto AURA DECO',
        variante: producto.variante || '',
        precio: Number(producto.precio) || 0,
        imagen: producto.imagen || '',
        cantidad: 1
      });
    }

    guardarStorage(CLAVE_STORAGE_BOLSA, bolsa);
    renderizarBolsa();
    mostrarAviso(`${producto.nombre || 'Producto'} se añadió a tu bolsa`);
    abrirBolsa();
  }

  function cambiarCantidad(id, delta) {
    const indice = bolsa.findIndex((item) => String(item.id) === String(id));
    if (indice === -1) return;

    bolsa[indice].cantidad += delta;
    if (bolsa[indice].cantidad <= 0) {
      bolsa.splice(indice, 1);
    }

    guardarStorage(CLAVE_STORAGE_BOLSA, bolsa);
    renderizarBolsa();
  }

  function eliminarDeBolsa(id) {
    bolsa = bolsa.filter((item) => String(item.id) !== String(id));
    guardarStorage(CLAVE_STORAGE_BOLSA, bolsa);
    renderizarBolsa();
  }

  function renderizarBolsa() {
    const totalUnidades = bolsa.reduce((acc, item) => acc + item.cantidad, 0);
    const subtotal = bolsa.reduce((acc, item) => acc + item.precio * item.cantidad, 0);

    if (contadorCabecera) {
      contadorCabecera.textContent = totalUnidades;
      contadorCabecera.hidden = totalUnidades === 0;
    }
    if (btnAbrirBolsa) {
      btnAbrirBolsa.setAttribute(
        'aria-label',
        `Bolsa con ${totalUnidades} ${totalUnidades === 1 ? 'producto' : 'productos'}`
      );
    }
    if (textoCantidadBolsa) {
      textoCantidadBolsa.textContent = `${totalUnidades} ${totalUnidades === 1 ? 'producto' : 'productos'}`;
    }

    const porcentaje = Math.min(100, Math.round((subtotal / ENVIO_GRATIS_MINIMO) * 100));
    if (barraProgresoEnvio) barraProgresoEnvio.setAttribute('aria-valuenow', String(porcentaje));
    if (rellenoProgresoEnvio) rellenoProgresoEnvio.style.width = `${porcentaje}%`;

    if (mensajeEnvioGratis) {
      if (subtotal >= ENVIO_GRATIS_MINIMO) {
        mensajeEnvioGratis.textContent = 'Tu envío es gratis';
      } else {
        const faltante = ENVIO_GRATIS_MINIMO - subtotal;
        mensajeEnvioGratis.textContent = `Te faltan ${formatearMoneda(faltante)} para tener envío gratis`;
      }
    }

    if (bolsa.length === 0) {
      if (bolsaVacia) bolsaVacia.hidden = false;
      if (listaBolsa) {
        listaBolsa.hidden = true;
        listaBolsa.innerHTML = '';
      }
      if (pieBolsa) pieBolsa.hidden = true;
      return;
    }

    if (bolsaVacia) bolsaVacia.hidden = true;
    if (listaBolsa) listaBolsa.hidden = false;
    if (pieBolsa) pieBolsa.hidden = false;
    if (subtotalBolsa) subtotalBolsa.textContent = formatearMoneda(subtotal);

    if (listaBolsa) {
      listaBolsa.innerHTML = bolsa
        .map(
          (item) => `
          <li class="bolsa-item" data-id="${item.id}">
            ${item.imagen ? `<img src="${item.imagen}" alt="${item.nombre}" class="bolsa-item__imagen">` : ''}
            <div class="bolsa-item__info">
              <div class="bolsa-item__superior">
                <strong class="bolsa-item__nombre">${item.nombre}</strong>
                <button type="button" class="bolsa-item__eliminar" data-accion="eliminar" aria-label="Quitar ${item.nombre}">×</button>
              </div>
              ${item.variante ? `<span class="bolsa-item__variante">${item.variante}</span>` : ''}
              <div class="bolsa-item__inferior">
                <div class="bolsa-item__cantidad">
                  <button type="button" class="bolsa-item__btn-cant" data-accion="restar" aria-label="Restar unidad">−</button>
                  <span class="bolsa-item__valor-cant">${item.cantidad}</span>
                  <button type="button" class="bolsa-item__btn-cant" data-accion="sumar" aria-label="Sumar unidad">+</button>
                </div>
                <span class="bolsa-item__precio">${formatearMoneda(item.precio * item.cantidad)}</span>
              </div>
            </div>
          </li>
        `
        )
        .join('');
    }
  }

  if (listaBolsa) {
    listaBolsa.addEventListener('click', (e) => {
      const boton = e.target.closest('[data-accion]');
      if (!boton) return;

      const fila = boton.closest('.bolsa-item');
      if (!fila) return;
      const id = fila.dataset.id;
      const accion = boton.dataset.accion;

      if (accion === 'sumar') cambiarCantidad(id, 1);
      if (accion === 'restar') cambiarCantidad(id, -1);
      if (accion === 'eliminar') eliminarDeBolsa(id);
    });
  }

  document.addEventListener('click', (e) => {
    const btnAgregar = e.target.closest('[data-agregar-bolsa]');
    if (!btnAgregar) return;

    agregarProductoABolsa({
      id: btnAgregar.dataset.id,
      nombre: btnAgregar.dataset.nombre,
      variante: btnAgregar.dataset.variante || '',
      precio: Number(btnAgregar.dataset.precio) || 0,
      imagen: btnAgregar.dataset.imagen || ''
    });
  });

  if (btnFinalizarPedido) {
    btnFinalizarPedido.addEventListener('click', () => {
      if (bolsa.length === 0) return;

      const lineas = bolsa.map(
        (item) =>
          `• ${item.cantidad}x ${item.nombre}${item.variante ? ` (${item.variante})` : ''} — ${formatearMoneda(item.precio * item.cantidad)}`
      );
      const total = bolsa.reduce((acc, item) => acc + item.precio * item.cantidad, 0);
      const envioTexto =
        total >= ENVIO_GRATIS_MINIMO ? 'Envío gratis incluido' : 'Envío a coordinar';

      const mensaje = [
        'Hola AURA DECO! Quiero realizar el siguiente pedido:',
        '',
        ...lineas,
        '',
        `Total: ${formatearMoneda(total)} (${envioTexto})`
      ].join('\n');

      window.open(
        `https://wa.me/${TELEFONO_WHATSAPP}?text=${encodeURIComponent(mensaje)}`,
        '_blank',
        'noopener,noreferrer'
      );
    });
  }

  /* ========================================================================
     INICIALIZACIÓN Y API PARA EL PANEL ADMINISTRATIVO
     ======================================================================== */
  renderizarBolsa();
  aplicarFiltrosCatalogo();
  sincronizarFavoritosEnDOM();

  window.AuraDecoTienda = {
    agregarProducto: agregarProductoABolsa,
    abrirBolsa,
    cerrarBolsa,
    seleccionarCategoria,
    refrescarFiltros: aplicarFiltrosCatalogo,
    sincronizarFavoritos: sincronizarFavoritosEnDOM,
    mostrarAviso
  };
});