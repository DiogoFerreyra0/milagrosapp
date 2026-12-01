<?php
declare(strict_types=1);
require_once __DIR__ . '/conexion.php';

$email = 'admin@auradeco.com';      // Cambiá por el email de tu clienta
$clave = 'AuraDeco2026!';           // Cambiá por la contraseña inicial

$hash = password_hash($clave, PASSWORD_DEFAULT);

$stmt = $pdo->prepare('
    INSERT INTO usuarios_admin (email, clave_hash)
    VALUES (?, ?)
    ON DUPLICATE KEY UPDATE clave_hash = VALUES(clave_hash)
');
$stmt->execute([$email, $hash]);

responderJson([
    'ok'      => true,
    'mensaje' => "Administrador {$email} listo. Borrá api/crear_admin.php ahora.",
]);