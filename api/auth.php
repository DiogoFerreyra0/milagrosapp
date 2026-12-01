<?php
declare(strict_types=1);
require_once __DIR__ . '/conexion.php';

$accion = $_GET['accion'] ?? '';

if ($accion === 'estado') {
    if (!empty($_SESSION['admin_id'])) {
        responderJson([
            'ok'          => true,
            'autenticado' => true,
            'email'       => $_SESSION['admin_email'] ?? '',
        ]);
    }
    responderJson(['ok' => true, 'autenticado' => false]);
}

if ($accion === 'logout') {
    $_SESSION = [];
    session_destroy();
    responderJson(['ok' => true]);
}

if ($accion === 'login' && $_SERVER['REQUEST_METHOD'] === 'POST') {
    $entrada = json_decode(file_get_contents('php://input') ?: '', true);
    $email = strtolower(trim((string)($entrada['email'] ?? $_POST['email'] ?? '')));
    $clave = (string)($entrada['clave'] ?? $_POST['clave'] ?? '');

    if ($email === '' || $clave === '') {
        responderJson(['ok' => false, 'error' => 'Completá correo electrónico y contraseña.'], 400);
    }

    $stmt = $pdo->prepare('SELECT id, email, clave_hash FROM usuarios_admin WHERE email = ? LIMIT 1');
    $stmt->execute([$email]);
    $admin = $stmt->fetch();

    if (!$admin || !password_verify($clave, $admin['clave_hash'])) {
        responderJson(['ok' => false, 'error' => 'Correo o contraseña incorrectos.'], 401);
    }

    session_regenerate_id(true);
    $_SESSION['admin_id'] = (int)$admin['id'];
    $_SESSION['admin_email'] = $admin['email'];

    responderJson([
        'ok'    => true,
        'email' => $admin['email'],
    ]);
}

responderJson(['ok' => false, 'error' => 'Acción no válida.'], 400);