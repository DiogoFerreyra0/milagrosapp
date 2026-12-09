<?php
session_start();
header('Content-Type: application/json; charset=utf-8');
require_once __DIR__ . '/conexion.php';

$metodo = $_SERVER['REQUEST_METHOD'];

// Tarifas oficiales por zona (editar con los valores reales de la mensajería)
const ENVIO_GRATIS_MINIMO = 100000;
const TARIFAS_ENVIO = [
    'retiro'   => ['label' => 'Retiro en taller / punto de entrega', 'costo' => 0,     'aplica_gratis' => true],
    'caba'     => ['label' => 'Envío en el día · CABA',              'costo' => 4500,  'aplica_gratis' => true],
    'zona_1'   => ['label' => 'Envío en el día · Zona 1 (AMBA)',     'costo' => 6000,  'aplica_gratis' => true],
    'zona_2'   => ['label' => 'Envío en el día · Zona 2 (AMBA)',     'costo' => 7500,  'aplica_gratis' => true],
    'zona_3'   => ['label' => 'Envío en el día · Zona 3 (AMBA)',     'costo' => 9500,  'aplica_gratis' => true],
    'interior' => ['label' => 'Resto del país / Correo (a coordinar)', 'costo' => 0,   'aplica_gratis' => false],
];

function verificarAdmin(): void {
    if (empty($_SESSION['admin_id'])) {
        http_response_code(401);
        echo json_encode(['ok' => false, 'error' => 'No autorizado']);
        exit;
    }
}

try {
    // 1. CREAR PEDIDO DESDE EL CHECKOUT (PÚBLICO)
    if ($metodo === 'POST') {
        $datos = json_decode(file_get_contents('php://input'), true);
        $nombre = trim($datos['cliente_nombre'] ?? '');
        $telefono = trim($datos['cliente_telefono'] ?? '');
        $metodoEnvio = trim($datos['metodo_envio'] ?? 'retiro');
        $direccionEnvio = trim($datos['direccion_envio'] ?? '');
        $items = $datos['items'] ?? [];

        if ($nombre === '' || $telefono === '' || empty($items)) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Completá tu nombre, teléfono y agregá productos a la bolsa.']);
            exit;
        }

        if (!isset(TARIFAS_ENVIO[$metodoEnvio])) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Seleccioná un método de envío válido.']);
            exit;
        }

        if ($metodoEnvio !== 'retiro' && $direccionEnvio === '') {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Ingresá tu dirección y localidad para el envío.']);
            exit;
        }

        $pdo->beginTransaction();

        $subtotalProductos = 0;
        $itemsValidados = [];

        $stmtProd = $pdo->prepare("SELECT id, nombre, precio, stock, activo FROM productos WHERE id = ? FOR UPDATE");

        foreach ($items as $item) {
            $prodId = (int)($item['id'] ?? 0);
            $cantidad = (int)($item['cantidad'] ?? 0);

            if ($prodId <= 0 || $cantidad <= 0) {
                throw new Exception("Ítem inválido en la bolsa.");
            }

            $stmtProd->execute([$prodId]);
            $prod = $stmtProd->fetch(PDO::FETCH_ASSOC);

            if (!$prod || !(int)$prod['activo']) {
                throw new Exception("Uno de los productos ya no está disponible.");
            }

            if ($prod['stock'] !== null && (int)$prod['stock'] < $cantidad) {
                throw new Exception("Stock insuficiente para '{$prod['nombre']}'. Disponible: {$prod['stock']}.");
            }

            $precioUnit = (float)$prod['precio'];
            $subtotalProductos += $precioUnit * $cantidad;

            $itemsValidados[] = [
                'producto_id' => $prodId,
                'cantidad' => $cantidad,
                'precio_unitario' => $precioUnit
            ];
        }

        $configEnvio = TARIFAS_ENVIO[$metodoEnvio];
        $costoEnvio = ($configEnvio['aplica_gratis'] && $subtotalProductos >= ENVIO_GRATIS_MINIMO)
            ? 0.0
            : (float)$configEnvio['costo'];

        $totalFinal = $subtotalProductos + $costoEnvio;
        $numeroOrden = 'AD-' . date('Ymd') . '-' . random_int(1000, 9999);

        $stmtPedido = $pdo->prepare("
            INSERT INTO pedidos (numero_orden, cliente_nombre, cliente_telefono, total, metodo_envio, costo_envio, direccion_envio, metodo_pago, estado)
            VALUES (?, ?, ?, ?, ?, ?, ?, 'transferencia', 'pendiente')
        ");
        $stmtPedido->execute([
            $numeroOrden,
            $nombre,
            $telefono,
            $totalFinal,
            $configEnvio['label'],
            $costoEnvio,
            $metodoEnvio === 'retiro' ? 'Retiro en taller' : $direccionEnvio
        ]);
        $pedidoId = (int)$pdo->lastInsertId();

        $stmtItem = $pdo->prepare("
            INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
            VALUES (?, ?, ?, ?)
        ");
        foreach ($itemsValidados as $iv) {
            $stmtItem->execute([$pedidoId, $iv['producto_id'], $iv['cantidad'], $iv['precio_unitario']]);
        }

        $pdo->commit();

        echo json_encode([
            'ok' => true,
            'pedido_id' => $pedidoId,
            'numero_orden' => $numeroOrden,
            'subtotal' => $subtotalProductos,
            'costo_envio' => $costoEnvio,
            'metodo_envio_label' => $configEnvio['label'],
            'total' => $totalFinal
        ]);
        exit;
    }

    // 2. LISTAR PEDIDOS EN PANEL ADMIN
    if ($metodo === 'GET') {
        verificarAdmin();

        $stmt = $pdo->query("SELECT * FROM pedidos ORDER BY creado_en DESC LIMIT 150");
        $pedidos = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $stmtItems = $pdo->prepare("
            SELECT pi.cantidad, pi.precio_unitario, p.nombre, p.sku
            FROM pedido_items pi
            JOIN productos p ON p.id = pi.producto_id
            WHERE pi.pedido_id = ?
        ");

        foreach ($pedidos as &$pedido) {
            $stmtItems->execute([$pedido['id']]);
            $pedido['items'] = $stmtItems->fetchAll(PDO::FETCH_ASSOC);
        }

        echo json_encode(['ok' => true, 'pedidos' => $pedidos]);
        exit;
    }

    // 3. CONFIRMAR PAGO Y DESCONTAR STOCK (PANEL ADMIN)
    if ($metodo === 'PUT') {
        verificarAdmin();

        $datos = json_decode(file_get_contents('php://input'), true);
        $pedidoId = (int)($datos['pedido_id'] ?? 0);
        $accion = $datos['accion'] ?? '';

        if ($pedidoId <= 0 || !in_array($accion, ['confirmar_pago', 'cancelar'], true)) {
            http_response_code(400);
            echo json_encode(['ok' => false, 'error' => 'Parámetros inválidos.']);
            exit;
        }

        $pdo->beginTransaction();

        $stmtPed = $pdo->prepare("SELECT * FROM pedidos WHERE id = ? FOR UPDATE");
        $stmtPed->execute([$pedidoId]);
        $pedido = $stmtPed->fetch(PDO::FETCH_ASSOC);

        if (!$pedido) {
            throw new Exception("Pedido no encontrado.");
        }

        if ($accion === 'cancelar') {
            if ($pedido['estado'] !== 'pendiente') {
                throw new Exception("Solo se pueden cancelar pedidos pendientes.");
            }
            $pdo->prepare("UPDATE pedidos SET estado = 'cancelado' WHERE id = ?")->execute([$pedidoId]);
            $pdo->commit();
            echo json_encode(['ok' => true]);
            exit;
        }

        if ($accion === 'confirmar_pago') {
            if ((int)$pedido['stock_descontado'] === 1 || $pedido['estado'] === 'abonado') {
                throw new Exception("Este pedido ya fue abonado y su stock ya fue descontado.");
            }

            $stmtItems = $pdo->prepare("SELECT producto_id, cantidad FROM pedido_items WHERE pedido_id = ?");
            $stmtItems->execute([$pedidoId]);
            $items = $stmtItems->fetchAll(PDO::FETCH_ASSOC);

            $stmtCheck = $pdo->prepare("SELECT nombre, stock FROM productos WHERE id = ? FOR UPDATE");
            $stmtDescontar = $pdo->prepare("
                UPDATE productos
                SET stock = stock - ?
                WHERE id = ? AND stock >= ?
            ");

            foreach ($items as $item) {
                $stmtCheck->execute([$item['producto_id']]);
                $prod = $stmtCheck->fetch(PDO::FETCH_ASSOC);
                if (!$prod) {
                    throw new Exception("Producto ID {$item['producto_id']} no encontrado.");
                }
                if ($prod['stock'] !== null) {
                    $stmtDescontar->execute([$item['cantidad'], $item['producto_id'], $item['cantidad']]);
                    if ($stmtDescontar->rowCount() === 0) {
                        throw new Exception("Stock insuficiente para '{$prod['nombre']}'. Disponible: {$prod['stock']}.");
                    }
                }
            }

            $stmtActualizar = $pdo->prepare("
                UPDATE pedidos
                SET estado = 'abonado', stock_descontado = 1
                WHERE id = ?
            ");
            $stmtActualizar->execute([$pedidoId]);

            $pdo->commit();
            echo json_encode(['ok' => true]);
            exit;
        }
    }

    http_response_code(405);
    echo json_encode(['ok' => false, 'error' => 'Método no permitido']);

} catch (Exception $e) {
    if ($pdo->inTransaction()) {
        $pdo->rollBack();
    }
    http_response_code(400);
    echo json_encode(['ok' => false, 'error' => $e->getMessage()]);
}