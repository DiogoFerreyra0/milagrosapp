<?php
declare(strict_types=1);
require_once __DIR__ . '/conexion.php';

requerirAdmin();

$accion = $_GET['accion'] ?? '';

/* ==========================================================================
   1. CARGAR TODOS LOS DATOS DEL PANEL
   ========================================================================== */
if ($accion === 'cargar_todo' && $_SERVER['REQUEST_METHOD'] === 'GET') {
    $seccionesRows = $pdo->query('SELECT clave, eyebrow, titulo, bajada FROM secciones_textos')->fetchAll();
    $secciones = [];
    foreach ($seccionesRows as $row) {
        $secciones[$row['clave']] = $row;
    }

    $categorias = $pdo->query('
        SELECT * FROM categorias ORDER BY orden ASC, id ASC
    ')->fetchAll();

    $productos = $pdo->query('
        SELECT p.*, c.nombre AS categoria_nombre, c.slug AS categoria_slug
        FROM productos p
        INNER JOIN categorias c ON c.id = p.categoria_id
        ORDER BY p.id DESC
    ')->fetchAll();

    $suscriptores = $pdo->query('
        SELECT id, email, creado_en FROM suscriptores ORDER BY id DESC
    ')->fetchAll();

    responderJson([
        'ok'           => true,
        'usuario'      => $_SESSION['admin_email'] ?? '',
        'secciones'    => $secciones,
        'categorias'   => $categorias,
        'productos'    => $productos,
        'suscriptores' => $suscriptores,
    ]);
}

/* ==========================================================================
   2. GUARDAR TEXTOS DE SECCIONES ("Compra por ritual" y "Catálogo")
   ========================================================================== */
if ($accion === 'guardar_secciones' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $datos = json_decode(file_get_contents('php://input') ?: '', true) ?? $_POST;

    $stmt = $pdo->prepare('
        INSERT INTO secciones_textos (clave, eyebrow, titulo, bajada)
        VALUES (?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            eyebrow = VALUES(eyebrow),
            titulo  = VALUES(titulo),
            bajada  = VALUES(bajada)
    ');

    $stmt->execute([
        'rituales',
        trim((string)($datos['ritual_eyebrow'] ?? 'ENCUENTRA TU MOMENTO')),
        trim((string)($datos['ritual_titulo'] ?? 'Compra por ritual')),
        trim((string)($datos['ritual_bajada'] ?? '')),
    ]);

    $stmt->execute([
        'catalogo',
        trim((string)($datos['catalogo_eyebrow'] ?? 'CATÁLOGO AURA DECO')),
        trim((string)($datos['catalogo_titulo'] ?? 'Todo para crear y habitar despacio')),
        trim((string)($datos['catalogo_bajada'] ?? '')),
    ]);

    responderJson(['ok' => true, 'mensaje' => 'Textos actualizados correctamente.']);
}

/* ==========================================================================
   3. CREAR / EDITAR CATEGORÍA (+ TARJETA DE RITUAL)
   ========================================================================== */
if ($accion === 'guardar_categoria' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $id              = (int)($_POST['id'] ?? 0);
    $nombre          = trim((string)($_POST['nombre'] ?? ''));
    $slug            = limpiarSlug((string)($_POST['slug'] ?? $nombre));
    $mostrarEnRitual = !empty($_POST['mostrar_en_ritual']) ? 1 : 0;
    $tituloRitual    = trim((string)($_POST['titulo_ritual'] ?? ''));
    $subtituloRitual = trim((string)($_POST['subtitulo_ritual'] ?? ''));
    $orden           = max(1, (int)($_POST['orden'] ?? 1));
    $activo          = !empty($_POST['activo']) ? 1 : 0;
    $quitarImagen    = !empty($_POST['quitar_imagen']);

    if ($nombre === '' || $slug === '') {
        responderJson(['ok' => false, 'error' => 'El nombre y el identificador (slug) son obligatorios.'], 400);
    }

    $nuevaImagen = subirImagen('imagen_ritual', 'cat');

    try {
        if ($id > 0) {
            $actualStmt = $pdo->prepare('SELECT imagen_ritual FROM categorias WHERE id = ?');
            $actualStmt->execute([$id]);
            $actual = $actualStmt->fetch();
            if (!$actual) {
                responderJson(['ok' => false, 'error' => 'Categoría no encontrada.'], 404);
            }

            $imagenFinal = $actual['imagen_ritual'];
            if ($nuevaImagen !== null) {
                borrarArchivoImagen($actual['imagen_ritual']);
                $imagenFinal = $nuevaImagen;
            } elseif ($quitarImagen) {
                borrarArchivoImagen($actual['imagen_ritual']);
                $imagenFinal = null;
            }

            $stmt = $pdo->prepare('
                UPDATE categorias
                SET nombre = ?, slug = ?, mostrar_en_ritual = ?, titulo_ritual = ?,
                    subtitulo_ritual = ?, imagen_ritual = ?, orden = ?, activo = ?
                WHERE id = ?
            ');
            $stmt->execute([
                $nombre,
                $slug,
                $mostrarEnRitual,
                $tituloRitual !== '' ? $tituloRitual : null,
                $subtituloRitual !== '' ? $subtituloRitual : null,
                $imagenFinal,
                $orden,
                $activo,
                $id,
            ]);
        } else {
            $stmt = $pdo->prepare('
                INSERT INTO categorias
                    (nombre, slug, mostrar_en_ritual, titulo_ritual, subtitulo_ritual, imagen_ritual, orden, activo)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            ');
            $stmt->execute([
                $nombre,
                $slug,
                $mostrarEnRitual,
                $tituloRitual !== '' ? $tituloRitual : null,
                $subtituloRitual !== '' ? $subtituloRitual : null,
                $nuevaImagen,
                $orden,
                $activo,
            ]);
        }
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            responderJson(['ok' => false, 'error' => 'Ya existe otra categoría con ese identificador (slug).'], 409);
        }
        responderJson(['ok' => false, 'error' => 'Error al guardar la categoría.'], 500);
    }

    responderJson(['ok' => true, 'mensaje' => 'Categoría guardada correctamente.']);
}

if ($accion === 'eliminar_categoria' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $datos = json_decode(file_get_contents('php://input') ?: '', true) ?? $_POST;
    $id = (int)($datos['id'] ?? 0);

    $actualStmt = $pdo->prepare('SELECT imagen_ritual FROM categorias WHERE id = ?');
    $actualStmt->execute([$id]);
    $actual = $actualStmt->fetch();

    try {
        $stmt = $pdo->prepare('DELETE FROM categorias WHERE id = ?');
        $stmt->execute([$id]);
        if ($actual) {
            borrarArchivoImagen($actual['imagen_ritual']);
        }
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            responderJson([
                'ok'    => false,
                'error' => 'No podés eliminar esta categoría porque tiene productos asociados. Cambiá esos productos de categoría primero.',
            ], 409);
        }
        responderJson(['ok' => false, 'error' => 'No se pudo eliminar la categoría.'], 500);
    }

    responderJson(['ok' => true]);
}

/* ==========================================================================
   4. CREAR / EDITAR / ELIMINAR PRODUCTO
   ========================================================================== */
if ($accion === 'guardar_producto' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $id           = (int)($_POST['id'] ?? 0);
    $categoriaId  = (int)($_POST['categoria_id'] ?? 0);
    $sku          = strtoupper(trim((string)($_POST['sku'] ?? '')));
    $nombre       = trim((string)($_POST['nombre'] ?? ''));
    $descripcion  = trim((string)($_POST['descripcion'] ?? ''));
    $precio       = (float)($_POST['precio'] ?? 0);
    $etiqueta     = trim((string)($_POST['etiqueta'] ?? ''));
    $califRaw     = trim((string)($_POST['calificacion'] ?? ''));
    $stockRaw     = trim((string)($_POST['stock'] ?? ''));
    $activo       = !empty($_POST['activo']) ? 1 : 0;

    $calificacion = $califRaw !== '' ? min(5.0, max(1.0, (float)$califRaw)) : null;
    $stock        = $stockRaw !== '' ? max(0, (int)$stockRaw) : null;

    if ($nombre === '' || $descripcion === '' || $sku === '' || $categoriaId <= 0) {
        responderJson(['ok' => false, 'error' => 'Completá nombre, descripción, SKU y categoría.'], 400);
    }

    $nuevaImagen = subirImagen('imagen', 'prod');

    try {
        if ($id > 0) {
            $actualStmt = $pdo->prepare('SELECT imagen FROM productos WHERE id = ?');
            $actualStmt->execute([$id]);
            $actual = $actualStmt->fetch();
            if (!$actual) {
                responderJson(['ok' => false, 'error' => 'Producto no encontrado.'], 404);
            }

            $imagenFinal = $actual['imagen'];
            if ($nuevaImagen !== null) {
                borrarArchivoImagen($actual['imagen']);
                $imagenFinal = $nuevaImagen;
            }

            $stmt = $pdo->prepare('
                UPDATE productos
                SET categoria_id = ?, sku = ?, nombre = ?, descripcion = ?, precio = ?,
                    imagen = ?, etiqueta = ?, calificacion = ?, stock = ?, activo = ?
                WHERE id = ?
            ');
            $stmt->execute([
                $categoriaId,
                $sku,
                $nombre,
                $descripcion,
                $precio,
                $imagenFinal,
                $etiqueta !== '' ? $etiqueta : null,
                $calificacion,
                $stock,
                $activo,
                $id,
            ]);
        } else {
            if ($nuevaImagen === null) {
                responderJson(['ok' => false, 'error' => 'Subí una imagen para el nuevo producto.'], 400);
            }

            $stmt = $pdo->prepare('
                INSERT INTO productos
                    (categoria_id, sku, nombre, descripcion, precio, imagen, etiqueta, calificacion, stock, activo)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ');
            $stmt->execute([
                $categoriaId,
                $sku,
                $nombre,
                $descripcion,
                $precio,
                $nuevaImagen,
                $etiqueta !== '' ? $etiqueta : null,
                $calificacion,
                $stock,
                $activo,
            ]);
        }
    } catch (PDOException $e) {
        if ($e->getCode() === '23000') {
            responderJson(['ok' => false, 'error' => 'Ya existe un producto con ese SKU. Usá un código único.'], 409);
        }
        responderJson(['ok' => false, 'error' => 'Error al guardar el producto.'], 500);
    }

    responderJson(['ok' => true, 'mensaje' => 'Producto guardado correctamente.']);
}

if ($accion === 'eliminar_producto' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $datos = json_decode(file_get_contents('php://input') ?: '', true) ?? $_POST;
    $id = (int)($datos['id'] ?? 0);

    $actualStmt = $pdo->prepare('SELECT imagen FROM productos WHERE id = ?');
    $actualStmt->execute([$id]);
    $actual = $actualStmt->fetch();

    $stmt = $pdo->prepare('DELETE FROM productos WHERE id = ?');
    $stmt->execute([$id]);

    if ($actual) {
        borrarArchivoImagen($actual['imagen']);
    }

    responderJson(['ok' => true]);
}

/* ==========================================================================
   5. ELIMINAR SUSCRIPTOR
   ========================================================================== */
if ($accion === 'eliminar_suscriptor' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $datos = json_decode(file_get_contents('php://input') ?: '', true) ?? $_POST;
    $id = (int)($datos['id'] ?? 0);

    $stmt = $pdo->prepare('DELETE FROM suscriptores WHERE id = ?');
    $stmt->execute([$id]);

    responderJson(['ok' => true]);
}

responderJson(['ok' => false, 'error' => 'Acción no válida.'], 400);