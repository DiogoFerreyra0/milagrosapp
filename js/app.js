document.addEventListener('DOMContentLoaded', () => {
  /* ========================================================================
     CONFIGURACIÓN Y DATOS DE PAGO / ENVÍO (EDITAR CON DATOS DE LA CLIENTA)
     ======================================================================== */
  const ENVIO_GRATIS_MINIMO = 100000;
  const CLAVE_STORAGE_BOLSA = 'auradeco_bolsa_v1';
  const CLAVE_STORAGE_FAVORITOS = 'auradeco_favoritos_v1';
  const CLAVE_STORAGE_BOLETIN = 'auradeco_boletin_v1';
  const TELEFONO_WHATSAPP = '5491137568603';
  const ENDPOINT_BOLETIN = 'api/tienda.php?accion=suscribir';
  const ENDPOINT_PEDIDOS = 'api/pedidos.php';

  // Datos bancarios para mostrar al confirmar la orden
  const DATOS_TRANSFERENCIA = {
    titular: 'Titular AURA DECO (Completar nombre)',
    alias: 'auradeco.velas.mp',
    cvu: '0000003100000000000000',
    cuit: '27-00000000-0',
    entidad: 'Mercado Pago / Transferencia Bancaria',
    nota: 'La transferencia se realiza el mismo día del pedido. Envianos el comprobante por WhatsApp para coordinar la entrega.'
  };

  // Tarifas sincronizadas con api/pedidos.php
  const TARIFAS_ENVIO = {
    retiro:   { label: 'Retiro en taller / punto de entrega', costo: 0,    aplicaGratis: true },
    caba:     { label: 'Envío en el día · CABA',              costo: 4500, aplicaGratis: true },
    zona_1:   { label: 'Envío en el día · Zona 1 (AMBA)',     costo: 6000, aplicaGratis: true },
    zona_2:   { label: 'Envío en el día · Zona 2 (AMBA)',     costo: 7500, aplicaGratis: true },
    zona_3:   { label: 'Envío en el día · Zona 3 (AMBA)',     costo: 9500, aplicaGratis: true },
    interior: { label: 'Resto del país / Correo (a coordinar)', costo: 0,  aplicaGratis: false }
  };

  let bolsa = leerStorage(CLAVE_STORAGE_BOLSA, []);
  let favoritos = leerStorage(CLAVE_STORAGE_FAVORITOS, []);
  let mapaStockProductos = new Map();
  let categoriaActiva = 'todos';
  let textoBusqueda = '';
  let timerAviso = null;

  /* ========================================================================
     REFERENCIAS AL DOM
     ======================================================================== */
  const btnMenu = document.querySelector('.cabecera__boton-menu');
  const navPrincipal = document.getElementById('navegacion-principal');
  const enlacesCategoriaNav = document.querySelectorAll('[data-ir-categoria]');

  const btnAbrirBuscador = document.getElementById('boton-abrir-buscador');
  const barraBusqueda = document.getElementById('barra-busqueda');
  const formBusqueda = document.getElementById('formulario-busqueda');
  const inputBusqueda = document.getElementById('input-busqueda');
  const btnLimpiarBusqueda = document.getElementById('boton-limpiar-busqueda');

  const seccionCatalogo = document.getElementById('catalogo');
  const contenedorRituales = document.getElementById('contenedor-rituales');
  const contenedorFiltros = document.querySelector('.filtros');
  const contenedorProductos = document.getElementById('contenedor-productos');
  const mensajeVacioCatalogo = document.getElementById('mensaje-vacio-catalogo');
  const plantillaProducto = document.getElementById('plantilla-producto');

  const botonesFiltroEstrellas = document.querySelectorAll('.calificaciones__filtro');
  const tarjetasResenas = document.querySelectorAll('.resena');

  const formBoletin = document.getElementById('formulario-boletin');
  const inputEmailBoletin = document.getElementById('email-boletin');
  const desplegablesPie = document.querySelectorAll('.pie__desplegable');

  const btnAbrirBolsa = document.getElementById('boton-abrir-bolsa');
  const btnCerrarBolsa = document.getElementById('boton-cerrar-bolsa');
  const btnDescubrirAromas = document.getElementById('boton-descubrir-aromas');
  const fondoBolsa = document.getElementById('fondo-bolsa');
  const cajonBolsa = document.getElementById('cajon-bolsa');
  const contadorCabecera = document.getElementById('contador-bolsa');
  const textoCantidadBolsa = document.getElementById('texto-cantidad-bolsa');
  const bloqueProgresoEnvio = document.getElementById('bloque-progreso-envio');
  const barraProgresoEnvio = document.getElementById('barra-progreso-envio');
  const rellenoProgresoEnvio = document.getElementById('relleno-progreso-envio');
  const mensajeEnvioGratis = document.getElementById('mensaje-envio-gratis');
  const bolsaVacia = document.getElementById('bolsa-vacia');
  const listaBolsa = document.getElementById('contenedor-items-bolsa');
  const confirmacionBolsa = document.getElementById('bolsa-confirmacion');
  const pieBolsa = document.getElementById('pie-bolsa');
  const subtotalProductosBolsa = document.getElementById('subtotal-productos-bolsa');
  const costoEnvioBolsa = document.getElementById('costo-envio-bolsa');
  const subtotalBolsa = document.getElementById('subtotal-bolsa');
  const btnFinalizarPedido = document.getElementById('boton-finalizar-pedido');
  const inputClienteNombre = document.getElementById('cliente-nombre');
  const inputClienteTelefono = document.getElementById('cliente-telefono');
  const selectMetodoEnvio = document.getElementById('metodo-envio');
  const campoDireccionGrupo = document.getElementById('campo-direccion-grupo');
  const inputClienteDireccion = document.getElementById('cliente-direccion');

  /* ========================================================================
     UTILIDADES Y NOTIFICACIONES
     ======================================================================== */
  function escaparHtml(str) {
    return String(str ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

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
      // Ignorar si localStorage está restringido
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
    }, 2600);
  }

  function obtenerStockDisponible(id) {
    const key = String(id);
    if (!mapaStockProductos.has(key)) return Infinity;
    const val = mapaStockProductos.get(key);
    return val === null || val === undefined || val === '' ? Infinity : Number(val);
  }

  /* ========================================================================
     1. MENÚ MÓVIL
     ======================================================================== */
  function cerrarMenuMovil() {
    if (!navPrincipal || !btnMenu) return;
    navPrincipal.classList.remove('navegacion--abierta');
    document.body.classList.remove('menu-abierto');
    btnMenu.setAttribute('aria-expanded', 'false');
  }

  if (btnMenu && navPrincipal) {
    btnMenu.addEventListener('click', () => {
      const abierto = navPrincipal.classList.toggle('navegacion--abierta');
      document.body.classList.toggle('menu-abierto', abierto);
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

    document.querySelectorAll('.filtros__boton').forEach((boton) => {
      const coincide = (boton.dataset.categoria || 'todos').toLowerCase() === slugNormalizado;
      boton.classList.toggle('filtros__boton--activo', coincide);
      boton.setAttribute('aria-selected', String(coincide));
    });

    aplicarFiltrosCatalogo();

    if (hacerScroll && seccionCatalogo) {
      seccionCatalogo.scrollIntoView({ behavior: 'smooth' });
    }
  }

  contenedorFiltros?.addEventListener('click', (e) => {
    const boton = e.target.closest('.filtros__boton');
    if (!boton) return;
    seleccionarCategoria(boton.dataset.categoria || 'todos', false);
  });

  contenedorRituales?.addEventListener('click', (e) => {
    const tarjeta = e.target.closest('[data-ritual-categoria]');
    if (!tarjeta) return;
    e.preventDefault();
    seleccionarCategoria(tarjeta.dataset.ritualCategoria, true);
  });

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

  btnAbrirBuscador?.addEventListener('click', () => toggleBuscador());

  formBusqueda?.addEventListener('submit', (e) => {
    e.preventDefault();
    seccionCatalogo?.scrollIntoView({ behavior: 'smooth' });
  });

  inputBusqueda?.addEventListener('input', (e) => {
    textoBusqueda = e.target.value.trim().toLowerCase();
    if (btnLimpiarBusqueda) {
      btnLimpiarBusqueda.hidden = textoBusqueda.length === 0;
    }
    aplicarFiltrosCatalogo();
  });

  btnLimpiarBusqueda?.addEventListener('click', () => {
    if (!inputBusqueda) return;
    inputBusqueda.value = '';
    textoBusqueda = '';
    btnLimpiarBusqueda.hidden = true;
    inputBusqueda.focus();
    aplicarFiltrosCatalogo();
  });

  function aplicarFiltrosCatalogo() {
    if (!contenedorProductos) return;

    const tarjetas = Array.from(contenedorProductos.querySelectorAll('.producto-tarjeta'));
    let visibles = 0;

    tarjetas.forEach((tarjeta) => {
      const catTarjeta = (tarjeta.dataset.categoria || '').toLowerCase();
      const textoTarjeta = (tarjeta.dataset.busqueda || tarjeta.textContent || '').toLowerCase();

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
     3. FAVORITOS
     ======================================================================== */
  function obtenerIdProductoDesdeFavorito(botonFav) {
    if (botonFav.dataset.id) return String(botonFav.dataset.id);
    const tarjeta = botonFav.closest('.producto-tarjeta');
    if (tarjeta?.dataset.id) return String(tarjeta.dataset.id);
    const btnAgregar = tarjeta?.querySelector('[data-agregar-bolsa]');
    return btnAgregar?.dataset.id ? String(btnAgregar.dataset.id) : null;
  }

  function sincronizarFavoritosEnDOM() {
    document.querySelectorAll('.producto-tarjeta__favorito').forEach((boton) => {
      const id = obtenerIdProductoDesdeFavorito(boton);
      const esFavorito = Boolean(id && favoritos.includes(id));

      boton.classList.toggle('producto-tarjeta__favorito--activo', esFavorito);
      boton.setAttribute('aria-pressed', String(esFavorito));
      boton.setAttribute('aria-label', esFavorito ? 'Quitar de favoritos' : 'Agregar a favoritos');
    });
  }

  document.addEventListener('click', (e) => {
    const botonFav = e.target.closest('.producto-tarjeta__favorito');
    if (!botonFav) return;
    const id = obtenerIdProductoDesdeFavorito(botonFav);
    if (!id) return;

    if (favoritos.includes(id)) {
      favoritos = favoritos.filter((item) => item !== id);
      mostrarAviso('Quitado de favoritos');
    } else {
      favoritos.push(id);
      mostrarAviso('Guardado en favoritos');
    }

    guardarStorage(CLAVE_STORAGE_FAVORITOS, favoritos);
    sincronizarFavoritosEnDOM();
  });

  /* ========================================================================
     4. RESEÑAS POR ESTRELLAS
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
     5. BOLETÍN (CÍRCULO AROMÁTICO -> MYSQL)
     ======================================================================== */
  if (formBoletin && inputEmailBoletin) {
    formBoletin.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = inputEmailBoletin.value.trim().toLowerCase();
      if (!email) return;

      const botonEnviar = formBoletin.querySelector('button[type="submit"]');
      if (botonEnviar) botonEnviar.disabled = true;

      try {
        const respuesta = await fetch(ENDPOINT_BOLETIN, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email })
        });
        const data = await respuesta.json();
        if (!respuesta.ok || !data.ok) throw new Error(data.error || 'Error');

        formBoletin.reset();
        mostrarAviso('Gracias por unirte al Círculo Aromático');
      } catch {
        const suscriptores = leerStorage(CLAVE_STORAGE_BOLETIN, []);
        if (!suscriptores.some((s) => s.email === email)) {
          suscriptores.push({ email, fecha: new Date().toLocaleString('es-AR') });
          guardarStorage(CLAVE_STORAGE_BOLETIN, suscriptores);
        }
        formBoletin.reset();
        mostrarAviso('Gracias por unirte al Círculo Aromático');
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
    desplegablesPie.forEach((item) => { item.open = false; });
  });

  /* ========================================================================
     7. CAJÓN LATERAL "TU BOLSA", ENVÍO POR ZONAS Y CONFIRMACIÓN DE PAGO
     ======================================================================== */
  function abrirBolsa() {
    if (!cajonBolsa || !fondoBolsa) return;
    fondoBolsa.hidden = false;
    cajonBolsa.hidden = false;
    document.body.style.overflow = 'hidden';
    btnAbrirBolsa?.setAttribute('aria-expanded', 'true');
    btnCerrarBolsa?.focus();
  }

  function cerrarBolsa() {
    if (!cajonBolsa || !fondoBolsa) return;
    fondoBolsa.hidden = true;
    cajonBolsa.hidden = true;
    document.body.style.overflow = '';
    btnAbrirBolsa?.setAttribute('aria-expanded', 'false');
    btnAbrirBolsa?.focus();

    // Si estaba en la pantalla de confirmación de pedido, restaurar vista normal para la próxima compra
    if (confirmacionBolsa && !confirmacionBolsa.hidden) {
      confirmacionBolsa.hidden = true;
      confirmacionBolsa.innerHTML = '';
      if (bloqueProgresoEnvio) bloqueProgresoEnvio.hidden = false;
      renderizarBolsa();
    }
  }

  btnAbrirBolsa?.addEventListener('click', abrirBolsa);
  btnCerrarBolsa?.addEventListener('click', cerrarBolsa);
  fondoBolsa?.addEventListener('click', cerrarBolsa);
  btnDescubrirAromas?.addEventListener('click', () => {
    cerrarBolsa();
    seleccionarCategoria('todos', true);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (cajonBolsa && !cajonBolsa.hidden) cerrarBolsa();
    if (barraBusqueda && !barraBusqueda.hidden) toggleBuscador(false);
    cerrarMenuMovil();
    desplegablesPie.forEach((item) => { item.open = false; });
  });

  selectMetodoEnvio?.addEventListener('change', () => {
    const zona = selectMetodoEnvio.value;
    if (campoDireccionGrupo) {
      campoDireccionGrupo.hidden = zona === 'retiro';
    }
    renderizarBolsa();
  });

  function calcularEnvio(subtotalProductos) {
    const claveZona = selectMetodoEnvio?.value || 'retiro';
    const info = TARIFAS_ENVIO[claveZona] || TARIFAS_ENVIO.retiro;
    const esGratis = info.aplicaGratis && subtotalProductos >= ENVIO_GRATIS_MINIMO;
    return {
      claveZona,
      label: info.label,
      costo: esGratis ? 0 : info.costo,
      esGratis
    };
  }

  function agregarProductoABolsa(producto) {
    if (!producto || !producto.id) return;

    // Si había una confirmación abierta, limpiarla
    if (confirmacionBolsa && !confirmacionBolsa.hidden) {
      confirmacionBolsa.hidden = true;
      confirmacionBolsa.innerHTML = '';
      if (bloqueProgresoEnvio) bloqueProgresoEnvio.hidden = false;
    }

    const stockMax = obtenerStockDisponible(producto.id);
    if (stockMax <= 0) {
      mostrarAviso('Este producto se encuentra sin stock');
      return;
    }

    const existente = bolsa.find((item) => String(item.id) === String(producto.id));
    if (existente) {
      if (existente.cantidad + 1 > stockMax) {
        mostrarAviso(`Stock máximo disponible: ${stockMax} un.`);
        abrirBolsa();
        return;
      }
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

    const nuevaCantidad = bolsa[indice].cantidad + delta;
    if (delta > 0) {
      const stockMax = obtenerStockDisponible(id);
      if (nuevaCantidad > stockMax) {
        mostrarAviso(`Stock máximo disponible: ${stockMax} un.`);
        return;
      }
    }

    bolsa[indice].cantidad = nuevaCantidad;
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
    if (confirmacionBolsa && !confirmacionBolsa.hidden) return;

    const totalUnidades = bolsa.reduce((acc, item) => acc + item.cantidad, 0);
    const subtotalProductos = bolsa.reduce((acc, item) => acc + item.precio * item.cantidad, 0);

    if (contadorCabecera) {
      contadorCabecera.textContent = totalUnidades;
      contadorCabecera.hidden = totalUnidades === 0;
    }
    btnAbrirBolsa?.setAttribute(
      'aria-label',
      `Bolsa con ${totalUnidades} ${totalUnidades === 1 ? 'producto' : 'productos'}`
    );
    if (textoCantidadBolsa) {
      textoCantidadBolsa.textContent = `${totalUnidades} ${totalUnidades === 1 ? 'producto' : 'productos'}`;
    }

    const porcentaje = Math.min(100, Math.round((subtotalProductos / ENVIO_GRATIS_MINIMO) * 100));
    barraProgresoEnvio?.setAttribute('aria-valuenow', String(porcentaje));
    if (rellenoProgresoEnvio) rellenoProgresoEnvio.style.width = `${porcentaje}%`;

    if (mensajeEnvioGratis) {
      mensajeEnvioGratis.textContent =
        subtotalProductos >= ENVIO_GRATIS_MINIMO
          ? 'Tenés envío gratis en CABA y AMBA'
          : `Te faltan ${formatearMoneda(ENVIO_GRATIS_MINIMO - subtotalProductos)} para tener envío gratis en CABA y AMBA`;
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

    const envio = calcularEnvio(subtotalProductos);
    const totalFinal = subtotalProductos + envio.costo;

    if (bolsaVacia) bolsaVacia.hidden = true;
    if (listaBolsa) listaBolsa.hidden = false;
    if (pieBolsa) pieBolsa.hidden = false;
    if (subtotalProductosBolsa) subtotalProductosBolsa.textContent = formatearMoneda(subtotalProductos);
    if (costoEnvioBolsa) {
      costoEnvioBolsa.textContent =
        envio.claveZona === 'interior'
          ? 'A coordinar'
          : envio.costo === 0
            ? 'Gratis'
            : formatearMoneda(envio.costo);
    }
    if (subtotalBolsa) subtotalBolsa.textContent = formatearMoneda(totalFinal);

    if (listaBolsa) {
      listaBolsa.innerHTML = bolsa
        .map((item) => {
          const stockMax = obtenerStockDisponible(item.id);
          const topeAlcanzado = item.cantidad >= stockMax;
          return `
            <li class="bolsa-item" data-id="${escaparHtml(item.id)}">
              ${item.imagen ? `<img src="${escaparHtml(item.imagen)}" alt="${escaparHtml(item.nombre)}" class="bolsa-item__imagen">` : ''}
              <div class="bolsa-item__info">
                <div class="bolsa-item__superior">
                  <strong class="bolsa-item__nombre">${escaparHtml(item.nombre)}</strong>
                  <button type="button" class="bolsa-item__eliminar" data-accion="eliminar" aria-label="Quitar ${escaparHtml(item.nombre)}">×</button>
                </div>
                ${item.variante ? `<span class="bolsa-item__variante">${escaparHtml(item.variante)}</span>` : ''}
                <div class="bolsa-item__inferior">
                  <div class="bolsa-item__cantidad">
                    <button type="button" class="bolsa-item__btn-cant" data-accion="restar" aria-label="Restar unidad">−</button>
                    <span class="bolsa-item__valor-cant">${item.cantidad}</span>
                    <button type="button" class="bolsa-item__btn-cant" data-accion="sumar" aria-label="Sumar unidad" ${topeAlcanzado ? 'disabled' : ''}>+</button>
                  </div>
                  <span class="bolsa-item__precio">${formatearMoneda(item.precio * item.cantidad)}</span>
                </div>
              </div>
            </li>
          `;
        })
        .join('');
    }
  }

  listaBolsa?.addEventListener('click', (e) => {
    const boton = e.target.closest('[data-accion]');
    if (!boton) return;
    const fila = boton.closest('.bolsa-item');
    if (!fila) return;

    const id = fila.dataset.id;
    if (boton.dataset.accion === 'sumar') cambiarCantidad(id, 1);
    if (boton.dataset.accion === 'restar') cambiarCantidad(id, -1);
    if (boton.dataset.accion === 'eliminar') eliminarDeBolsa(id);
  });

  document.addEventListener('click', (e) => {
    const btnAgregar = e.target.closest('[data-agregar-bolsa]');
    if (!btnAgregar || btnAgregar.disabled) return;

    agregarProductoABolsa({
      id: btnAgregar.dataset.id,
      nombre: btnAgregar.dataset.nombre,
      variante: btnAgregar.dataset.variante || '',
      precio: Number(btnAgregar.dataset.precio) || 0,
      imagen: btnAgregar.dataset.imagen || ''
    });
  });

  function mostrarConfirmacionOrden({ numeroOrden, nombre, total, urlWhatsApp }) {
    if (!confirmacionBolsa) return;

    if (bolsaVacia) bolsaVacia.hidden = true;
    if (listaBolsa) listaBolsa.hidden = true;
    if (pieBolsa) pieBolsa.hidden = true;
    if (bloqueProgresoEnvio) bloqueProgresoEnvio.hidden = true;
    if (textoCantidadBolsa) textoCantidadBolsa.textContent = `Orden ${numeroOrden}`;

    confirmacionBolsa.innerHTML = `
      <div class="confirmacion-orden__aviso">
        <span class="confirmacion-orden__badge">Pendiente de pago</span>
        <h3 class="confirmacion-orden__titulo">Un paso más, ${escaparHtml(nombre)}.</h3>
        <p class="confirmacion-orden__texto">
          Tu orden <strong>${escaparHtml(numeroOrden)}</strong> fue registrada por un total de <strong>${formatearMoneda(total)}</strong>.
          Realizá la transferencia con los datos de abajo y envianos el comprobante por WhatsApp.
        </p>
      </div>

      <div class="confirmacion-orden__banco">
        <strong style="font-size: 13px;">Datos para transferencia</strong>
        <p class="confirmacion-orden__texto">${escaparHtml(DATOS_TRANSFERENCIA.nota)}</p>
        <div class="confirmacion-orden__datos">
          <span><strong>Titular:</strong> ${escaparHtml(DATOS_TRANSFERENCIA.titular)}</span>
          <span><strong>Alias:</strong> ${escaparHtml(DATOS_TRANSFERENCIA.alias)}</span>
          <span><strong>CVU / CBU:</strong> ${escaparHtml(DATOS_TRANSFERENCIA.cvu)}</span>
          <span><strong>CUIT / CUIL:</strong> ${escaparHtml(DATOS_TRANSFERENCIA.cuit)}</span>
          <span><strong>Entidad:</strong> ${escaparHtml(DATOS_TRANSFERENCIA.entidad)}</span>
        </div>
      </div>

      <div class="confirmacion-orden__acciones">
        <button type="button" class="boton boton--secundario-borde" id="btn-copiar-alias">
          Copiar Alias (${escaparHtml(DATOS_TRANSFERENCIA.alias)})
        </button>
        <a href="${escaparHtml(urlWhatsApp)}" target="_blank" rel="noopener noreferrer" class="boton boton--primario">
          Enviar comprobante por WhatsApp
        </a>
      </div>
    `;

    confirmacionBolsa.hidden = false;

    document.getElementById('btn-copiar-alias')?.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(DATOS_TRANSFERENCIA.alias);
        mostrarAviso('Alias copiado al portapapeles');
      } catch {
        mostrarAviso(`Alias: ${DATOS_TRANSFERENCIA.alias}`);
      }
    });
  }

  btnFinalizarPedido?.addEventListener('click', async () => {
    if (bolsa.length === 0) return;

    const nombre = inputClienteNombre ? inputClienteNombre.value.trim() : '';
    const telefono = inputClienteTelefono ? inputClienteTelefono.value.trim() : '';
    const metodoEnvio = selectMetodoEnvio ? selectMetodoEnvio.value : 'retiro';
    const direccionEnvio = inputClienteDireccion ? inputClienteDireccion.value.trim() : '';

    if (!nombre || !telefono) {
      mostrarAviso('Completá tu nombre y teléfono para generar la orden');
      (!nombre ? inputClienteNombre : inputClienteTelefono)?.focus();
      return;
    }

    if (metodoEnvio !== 'retiro' && !direccionEnvio) {
      mostrarAviso('Completá tu dirección y localidad para el envío');
      inputClienteDireccion?.focus();
      return;
    }

    const htmlOriginal = btnFinalizarPedido.innerHTML;
    btnFinalizarPedido.disabled = true;
    btnFinalizarPedido.innerHTML = '<span>Generando orden...</span>';

    try {
      const respuesta = await fetch(ENDPOINT_PEDIDOS, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cliente_nombre: nombre,
          cliente_telefono: telefono,
          metodo_envio: metodoEnvio,
          direccion_envio: direccionEnvio,
          items: bolsa.map((item) => ({
            id: Number(item.id),
            cantidad: Number(item.cantidad)
          }))
        })
      });

      const data = await respuesta.json();
      if (!respuesta.ok || !data.ok) {
        throw new Error(data.error || 'No se pudo registrar el pedido.');
      }

      const lineas = bolsa.map(
        (item) =>
          `• ${item.cantidad}x ${item.nombre}${item.variante ? ` (${item.variante})` : ''} — ${formatearMoneda(item.precio * item.cantidad)}`
      );

      const costoEnvioTxt =
        metodoEnvio === 'interior'
          ? 'A coordinar'
          : Number(data.costo_envio) === 0
            ? 'Gratis'
            : formatearMoneda(data.costo_envio);

      const mensaje = [
        `Hola AURA DECO! Generé el pedido *${data.numero_orden}*:`,
        '',
        ...lineas,
        '',
        `*Entrega:* ${data.metodo_envio_label} (${costoEnvioTxt})`,
        metodoEnvio !== 'retiro' ? `*Dirección:* ${direccionEnvio}` : '',
        `*Total a transferir:* ${formatearMoneda(data.total)}`,
        `*Nombre:* ${nombre}`,
        `*Teléfono:* ${telefono}`,
        'Te adjunto el comprobante de transferencia.'
      ].filter(Boolean).join('\n');

      const urlWhatsApp = `https://wa.me/${TELEFONO_WHATSAPP}?text=${encodeURIComponent(mensaje)}`;

      // Limpiar carrito guardado
      bolsa = [];
      guardarStorage(CLAVE_STORAGE_BOLSA, bolsa);
      if (contadorCabecera) {
        contadorCabecera.textContent = '0';
        contadorCabecera.hidden = true;
      }
      if (inputClienteNombre) inputClienteNombre.value = '';
      if (inputClienteTelefono) inputClienteTelefono.value = '';
      if (inputClienteDireccion) inputClienteDireccion.value = '';

      mostrarConfirmacionOrden({
        numeroOrden: data.numero_orden,
        nombre,
        total: data.total,
        urlWhatsApp
      });
    } catch (error) {
      mostrarAviso(error.message || 'Error al registrar el pedido');
    } finally {
      btnFinalizarPedido.disabled = false;
      btnFinalizarPedido.innerHTML = htmlOriginal;
    }
  });

  /* ========================================================================
     8. CARGA DINÁMICA DESDE MYSQL (CONEXIÓN CON api/tienda.php)
     ======================================================================== */
  async function cargarTiendaDesdeBD() {
    try {
      const res = await fetch('api/tienda.php?accion=datos');
      if (!res.ok) return;
      const data = await res.json();
      if (!data.ok) return;

      if (data.secciones?.rituales) {
        const secRit = document.getElementById('rituales');
        if (secRit) {
          const eyebrow = secRit.querySelector('.eyebrow');
          const titulo = document.getElementById('rituales-titulo');
          const bajada = secRit.querySelector('.rituales__bajada');
          if (eyebrow) eyebrow.textContent = data.secciones.rituales.eyebrow;
          if (titulo) titulo.textContent = data.secciones.rituales.titulo;
          if (bajada) bajada.textContent = data.secciones.rituales.bajada;
        }
      }

      if (data.secciones?.catalogo) {
        const secCat = document.getElementById('catalogo');
        if (secCat) {
          const eyebrow = secCat.querySelector('.eyebrow');
          const titulo = document.getElementById('catalogo-titulo');
          const bajada = secCat.querySelector('.catalogo__bajada');
          if (eyebrow) eyebrow.textContent = data.secciones.catalogo.eyebrow;
          if (titulo) titulo.textContent = data.secciones.catalogo.titulo;
          if (bajada) bajada.textContent = data.secciones.catalogo.bajada;
        }
      }

      if (Array.isArray(data.categorias) && data.categorias.length > 0) {
        if (contenedorFiltros) {
          contenedorFiltros.innerHTML =
            `<button class="filtros__boton filtros__boton--activo" type="button" role="tab" aria-selected="true" data-categoria="todos">Todos</button>` +
            data.categorias
              .map(
                (c) => `<button class="filtros__boton" type="button" role="tab" aria-selected="false" data-categoria="${escaparHtml(c.slug)}">${escaparHtml(c.nombre)}</button>`
              )
              .join('');
        }

        const tarjetasRitual = data.categorias.filter((c) => Number(c.mostrar_en_ritual) === 1);
        if (contenedorRituales && tarjetasRitual.length > 0) {
          contenedorRituales.innerHTML = tarjetasRitual
            .map(
              (c) => `
              <a href="#catalogo" class="rituales__tarjeta" data-ritual-categoria="${escaparHtml(c.slug)}">
                <img src="${escaparHtml(c.imagen_ritual || 'images/botanicals.jpg')}" alt="${escaparHtml(c.titulo_ritual || c.nombre)}" class="rituales__tarjeta-imagen" loading="lazy">
                <div class="rituales__tarjeta-cuerpo">
                  <h3 class="rituales__tarjeta-titulo">${escaparHtml(c.titulo_ritual || c.nombre)}</h3>
                  <p class="rituales__tarjeta-subtitulo">${escaparHtml(c.subtitulo_ritual || '')}</p>
                  <span class="rituales__tarjeta-accion">
                    <span>Descubrir</span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                      <path d="M5 12h14"></path>
                      <path d="m13 6 6 6-6 6"></path>
                    </svg>
                  </span>
                </div>
              </a>
            `
            )
            .join('');
        }
      }

      if (contenedorProductos && plantillaProducto && Array.isArray(data.productos)) {
        contenedorProductos.innerHTML = '';
        mapaStockProductos.clear();
        const fragmento = document.createDocumentFragment();

        data.productos.forEach((prod) => {
          const stockNum = prod.stock === null || prod.stock === undefined || prod.stock === ''
            ? null
            : Number(prod.stock);
          const sinStock = stockNum !== null && stockNum <= 0;
          mapaStockProductos.set(String(prod.id), stockNum);

          const clon = plantillaProducto.content.cloneNode(true);
          const articulo = clon.querySelector('.producto-tarjeta');
          const img = clon.querySelector('.producto-tarjeta__imagen');
          const etiqueta = clon.querySelector('.producto-tarjeta__etiqueta');
          const fav = clon.querySelector('.producto-tarjeta__favorito');
          const titulo = clon.querySelector('.producto-tarjeta__titulo');
          const rating = clon.querySelector('.producto-tarjeta__rating');
          const aroma = clon.querySelector('.producto-tarjeta__aroma');
          const precio = clon.querySelector('.producto-tarjeta__precio');
          const botonesAgregar = clon.querySelectorAll('[data-agregar-bolsa]');

          articulo.dataset.id = String(prod.id);
          articulo.dataset.categoria = (prod.categoria_slug || '').toLowerCase();
          articulo.dataset.busqueda = `${prod.nombre} ${prod.descripcion} ${prod.categoria_nombre} ${prod.etiqueta || ''}`.toLowerCase();
          if (sinStock) {
            articulo.classList.add('producto-tarjeta--sin-stock');
          }

          img.src = prod.imagen;
          img.alt = prod.nombre;

          if (sinStock) {
            etiqueta.textContent = 'Sin stock';
            etiqueta.classList.add('producto-tarjeta__etiqueta--agotado');
          } else if (prod.etiqueta) {
            etiqueta.textContent = prod.etiqueta;
          } else {
            etiqueta.remove();
          }

          if (fav) fav.dataset.id = String(prod.id);
          titulo.textContent = prod.nombre;

          if (prod.calificacion) {
            rating.textContent = `★ ${prod.calificacion}`;
          } else {
            rating.remove();
          }

          aroma.textContent = prod.descripcion;
          precio.textContent = formatearMoneda(prod.precio);

          botonesAgregar.forEach((btn) => {
            btn.dataset.id = String(prod.id);
            btn.dataset.nombre = prod.nombre;
            btn.dataset.variante = prod.descripcion;
            btn.dataset.precio = String(prod.precio);
            btn.dataset.imagen = prod.imagen;
            if (sinStock) {
              btn.disabled = true;
              const spanTxt = btn.querySelector('span');
              if (spanTxt) spanTxt.textContent = 'Sin stock';
            }
          });

          fragmento.appendChild(clon);
        });

        contenedorProductos.appendChild(fragmento);
        aplicarFiltrosCatalogo();
        sincronizarFavoritosEnDOM();
        renderizarBolsa();
      }
    } catch {
      // Si se abre sin PHP activo, conserva el contenido estático del HTML
    }
  }

  /* ========================================================================
     INICIALIZACIÓN
     ======================================================================== */
  renderizarBolsa();
  aplicarFiltrosCatalogo();
  sincronizarFavoritosEnDOM();
  cargarTiendaDesdeBD();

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