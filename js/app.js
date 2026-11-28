document.addEventListener('DOMContentLoaded', () => {
  /* ========================================================================
     CONFIGURACIÓN Y ESTADO GLOBAL
     ======================================================================== */
  const ENVIO_GRATIS_MINIMO = 100000;
  const CLAVE_STORAGE = 'auradeco_bolsa_v1';
  const TELEFONO_WHATSAPP = '5491100000000'; // Reemplazar por el número real

  let bolsa = cargarBolsa();
  let categoriaActiva = 'todos';
  let textoBusqueda = '';

  /* ========================================================================
     REFERENCIAS AL DOM
     ======================================================================== */
  // Menú móvil
  const btnMenu = document.querySelector('.cabecera__boton-menu');
  const navPrincipal = document.getElementById('navegacion-principal');

  // Buscador
  const btnAbrirBuscador = document.getElementById('boton-abrir-buscador');
  const barraBusqueda = document.getElementById('barra-busqueda');
  const formBusqueda = document.getElementById('formulario-busqueda');
  const inputBusqueda = document.getElementById('input-busqueda');
  const btnLimpiarBusqueda = document.getElementById('boton-limpiar-busqueda');

  // Catálogo y filtros (conectado a tu panel administrativo)
  const contenedorProductos = document.getElementById('contenedor-productos');
  const mensajeVacioCatalogo = document.getElementById('mensaje-vacio-catalogo');
  const botonesFiltro = document.querySelectorAll('.filtros__boton');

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
     UTILIDADES
     ======================================================================== */
  function formatearMoneda(valor) {
    return '$ ' + Number(valor || 0).toLocaleString('es-AR', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 0
    });
  }

  function cargarBolsa() {
    try {
      const guardado = localStorage.getItem(CLAVE_STORAGE);
      return guardado ? JSON.parse(guardado) : [];
    } catch {
      return [];
    }
  }

  function guardarBolsa() {
    try {
      localStorage.setItem(CLAVE_STORAGE, JSON.stringify(bolsa));
    } catch {
      // Ignorar si el almacenamiento está restringido
    }
  }

  /* ========================================================================
     1. MENÚ MÓVIL
     ======================================================================== */
  if (btnMenu && navPrincipal) {
    btnMenu.addEventListener('click', () => {
      const abierto = navPrincipal.classList.toggle('navegacion--abierta');
      btnMenu.setAttribute('aria-expanded', String(abierto));
    });

    navPrincipal.addEventListener('click', (e) => {
      if (e.target.closest('.navegacion__enlace')) {
        navPrincipal.classList.remove('navegacion--abierta');
        btnMenu.setAttribute('aria-expanded', 'false');
      }
    });
  }

  /* ========================================================================
     2. BARRA DE BÚSQUEDA Y FILTRADO DE PRODUCTOS DEL PANEL
     ======================================================================== */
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
      const seccionCatalogo = document.getElementById('catalogo');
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
      botonesFiltro.forEach((b) => {
        b.classList.remove('filtros__boton--activo');
        b.setAttribute('aria-selected', 'false');
      });

      boton.classList.add('filtros__boton--activo');
      boton.setAttribute('aria-selected', 'true');
      categoriaActiva = (boton.dataset.categoria || 'todos').toLowerCase();
      aplicarFiltrosCatalogo();
    });
  });

  /**
   * Filtra las tarjetas .producto-tarjeta inyectadas en #contenedor-productos.
   * Tu panel administrativo solo necesita renderizar cada tarjeta con:
   * data-categoria="velas" y data-busqueda="nombre aroma ingredientes..."
   */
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
      mensajeVacioCatalogo.style.display = visibles === 0 ? 'block' : 'none';
    }
  }

  // Observa cuando tu panel admin inyecta productos por fetch/AJAX para filtrarlos automáticamente
  if (contenedorProductos) {
    const observador = new MutationObserver(() => aplicarFiltrosCatalogo());
    observador.observe(contenedorProductos, { childList: true });
  }

  /* ========================================================================
     3. CAJÓN LATERAL "TU BOLSA" Y ENVÍO GRATIS ($ 100.000)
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
  if (btnDescubrirAromas) btnDescubrirAromas.addEventListener('click', cerrarBolsa);

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (cajonBolsa && !cajonBolsa.hidden) cerrarBolsa();
      if (barraBusqueda && !barraBusqueda.hidden) toggleBuscador(false);
    }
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

    guardarBolsa();
    renderizarBolsa();
    abrirBolsa();
  }

  function cambiarCantidad(id, delta) {
    const indice = bolsa.findIndex((item) => String(item.id) === String(id));
    if (indice === -1) return;

    bolsa[indice].cantidad += delta;
    if (bolsa[indice].cantidad <= 0) {
      bolsa.splice(indice, 1);
    }

    guardarBolsa();
    renderizarBolsa();
  }

  function eliminarDeBolsa(id) {
    bolsa = bolsa.filter((item) => String(item.id) !== String(id));
    guardarBolsa();
    renderizarBolsa();
  }

  function renderizarBolsa() {
    const totalUnidades = bolsa.reduce((acc, item) => acc + item.cantidad, 0);
    const subtotal = bolsa.reduce((acc, item) => acc + item.precio * item.cantidad, 0);

    // Actualizar contadores
    if (contadorCabecera) contadorCabecera.textContent = totalUnidades;
    if (btnAbrirBolsa) {
      btnAbrirBolsa.setAttribute(
        'aria-label',
        `Bolsa con ${totalUnidades} ${totalUnidades === 1 ? 'producto' : 'productos'}`
      );
    }
    if (textoCantidadBolsa) {
      textoCantidadBolsa.textContent = `${totalUnidades} ${totalUnidades === 1 ? 'producto' : 'productos'}`;
    }

    // Actualizar barra de envío gratis
    const porcentaje = Math.min(100, Math.round((subtotal / ENVIO_GRATIS_MINIMO) * 100));
    if (barraProgresoEnvio) barraProgresoEnvio.setAttribute('aria-valuenow', String(porcentaje));
    if (rellenoProgresoEnvio) rellenoProgresoEnvio.style.width = `${porcentaje}%`;

    if (mensajeEnvioGratis) {
      if (subtotal >= ENVIO_GRATIS_MINIMO) {
        mensajeEnvioGratis.textContent = '¡Tenés envío gratis en tu pedido!';
      } else {
        const faltante = ENVIO_GRATIS_MINIMO - subtotal;
        mensajeEnvioGratis.textContent = `Te faltan ${formatearMoneda(faltante)} para tener envío gratis`;
      }
    }

    // Alternar estado vacío vs lista de productos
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

  // Controles de cantidad y eliminación dentro de la bolsa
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

  // Delegación global: cualquier botón con [data-agregar-bolsa] agrega el producto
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

  // Enviar pedido armado por WhatsApp al finalizar compra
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
        `Subtotal: ${formatearMoneda(total)} (${envioTexto})`
      ].join('\n');

      window.open(
        `https://wa.me/${TELEFONO_WHATSAPP}?text=${encodeURIComponent(mensaje)}`,
        '_blank',
        'noopener,noreferrer'
      );
    });
  }

  // Inicializar estado al cargar
  renderizarBolsa();
  aplicarFiltrosCatalogo();

  // API pública por si el script de tu panel admin quiere llamar funciones directo
  window.AuraDecoTienda = {
    agregarProducto: agregarProductoABolsa,
    abrirBolsa,
    cerrarBolsa,
    refrescarFiltros: aplicarFiltrosCatalogo
  };
});