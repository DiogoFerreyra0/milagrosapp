<?php
declare(strict_types=1);
require_once __DIR__ . '/conexion.php';
require_once __DIR__ . '/config_tienda.php';

$accion = $_GET['accion'] ?? 'datos';

if ($accion === 'suscribir' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $entrada = json_decode(file_get_contents('php://input') ?: '', true);
    $email = strtolower(trim((string)($entrada['email'] ?? $_POST['email'] ?? '')));

    if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
        responderJson(['ok' => false, 'error' => 'Ingresá un correo electrónico válido.'], 400);
    }

    $stmt = $pdo->prepare('INSERT IGNORE INTO suscriptores (email) VALUES (?)');
    $stmt->execute([$email]);

    responderJson(['ok' => true, 'mensaje' => 'Gracias por unirte al Círculo Botánico.']);
}

if ($accion === 'stock') {
    $idsRaw = (string)($_GET['ids'] ?? '');
    $ids = array_values(array_unique(array_filter(
        array_map('intval', explode(',', $idsRaw)),
        static fn(int $id): bool => $id > 0
    )));

    if (empty($ids)) {
        responderJson(['ok' => true, 'stock' => []]);
    }

    $placeholders = implode(',', array_fill(0, count($ids), '?'));
    $stmt = $pdo->prepare("
        SELECT id, stock, activo
        FROM productos
        WHERE id IN ({$placeholders})
    ");
    $stmt->execute($ids);
    $filas = $stmt->fetchAll();

    $stockMap = [];
    foreach ($filas as $fila) {
        $activo = (int)$fila['activo'] === 1;
        $stockMap[(string)$fila['id']] = $activo
            ? ($fila['stock'] === null ? null : (int)$fila['stock'])
            : 0;
    }

    responderJson(['ok' => true, 'stock' => $stockMap]);
}

if ($accion === 'datos') {
    $seccionesRows = $pdo->query('SELECT clave, eyebrow, titulo, bajada FROM secciones_textos')->fetchAll();
    $secciones = [];
    foreach ($seccionesRows as $row) {
        $secciones[$row['clave']] = $row;
    }

    $categorias = $pdo->query('
        SELECT id, nombre, slug, mostrar_en_ritual, titulo_ritual, subtitulo_ritual, imagen_ritual, orden
        FROM categorias
        WHERE activo = 1
        ORDER BY orden ASC, id ASC
    ')->fetchAll();

    $productos = $pdo->query('
        SELECT
            p.id, p.categoria_id, p.sku, p.nombre, p.descripcion,
            p.precio, p.imagen, p.etiqueta, p.calificacion, p.stock,
            c.slug AS categoria_slug, c.nombre AS categoria_nombre
        FROM productos p
        INNER JOIN categorias c ON c.id = p.categoria_id
        WHERE p.activo = 1 AND c.activo = 1
        ORDER BY p.id DESC
    ')->fetchAll();

    responderJson([
        'ok'                  => true,
        'secciones'           => $secciones,
        'categorias'          => $categorias,
        'productos'           => $productos,
        'envio_gratis_minimo' => ENVIO_GRATIS_MINIMO,
        'tarifas_envio'       => TARIFAS_ENVIO,
        'datos_transferencia' => DATOS_TRANSFERENCIA,
    ]);
}

responderJson(['ok' => false, 'error' => 'Acción no válida.'], 400);