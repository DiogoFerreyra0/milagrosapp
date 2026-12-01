<?php
declare(strict_types=1);

if (session_status() === PHP_SESSION_NONE) {
    session_set_cookie_params([
        'lifetime' => 0,
        'path'     => '/',
        'httponly' => true,
        'samesite' => 'Lax',
        'secure'   => !empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off',
    ]);
    session_start();
}

header('Content-Type: application/json; charset=utf-8');

/* ==========================================================================
   CREDENCIALES MYSQL (ajustar con los datos de hPanel en Hostinger)
   ========================================================================== */
$DB_HOST = 'localhost';
$DB_NAME = 'auradeco_db';      // En Hostinger: ej. u123456789_auradeco
$DB_USER = 'root';             // En Hostinger: ej. u123456789_admin
$DB_PASS = '';                 // En Hostinger: tu contraseña de MySQL

try {
    $pdo = new PDO(
        "mysql:host={$DB_HOST};dbname={$DB_NAME};charset=utf8mb4",
        $DB_USER,
        $DB_PASS,
        [
            PDO::ATTR_ERRMODE            => PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            PDO::ATTR_EMULATE_PREPARES   => false,
        ]
    );
} catch (PDOException $e) {
    responderJson(['ok' => false, 'error' => 'Error de conexión con la base de datos.'], 500);
}

/* ==========================================================================
   FUNCIONES AUXILIARES
   ========================================================================== */
function responderJson(array $datos, int $codigo = 200): never
{
    http_response_code($codigo);
    echo json_encode($datos, JSON_UNESCAPED_UNICODE);
    exit;
}

function requerirAdmin(): void
{
    if (empty($_SESSION['admin_id'])) {
        responderJson(['ok' => false, 'error' => 'No autorizado. Iniciá sesión nuevamente.'], 401);
    }
}

function limpiarSlug(string $texto): string
{
    $texto = mb_strtolower(trim($texto), 'UTF-8');
    $reemplazos = [
        'á' => 'a', 'é' => 'e', 'í' => 'i', 'ó' => 'o', 'ú' => 'u',
        'ü' => 'u', 'ñ' => 'n',
    ];
    $texto = strtr($texto, $reemplazos);
    $texto = preg_replace('/[^a-z0-9]+/', '-', $texto) ?? '';
    return trim($texto, '-');
}

function subirImagen(string $campo, string $prefijo = 'img'): ?string
{
    if (!isset($_FILES[$campo]) || $_FILES[$campo]['error'] === UPLOAD_ERR_NO_FILE) {
        return null;
    }

    $archivo = $_FILES[$campo];
    if ($archivo['error'] !== UPLOAD_ERR_OK) {
        responderJson(['ok' => false, 'error' => 'No se pudo subir la imagen al servidor.'], 400);
    }

    if ($archivo['size'] > 5 * 1024 * 1024) {
        responderJson(['ok' => false, 'error' => 'La imagen supera el máximo permitido de 5 MB.'], 400);
    }

    $finfo = new finfo(FILEINFO_MIME_TYPE);
    $mime = $finfo->file($archivo['tmp_name']);
    $permitidos = [
        'image/jpeg' => 'jpg',
        'image/png'  => 'png',
        'image/webp' => 'webp',
    ];

    if (!isset($permitidos[$mime])) {
        responderJson(['ok' => false, 'error' => 'Formato no permitido. Usá JPG, PNG o WEBP.'], 400);
    }

    $carpetaDestino = dirname(__DIR__) . '/images/uploads';
    if (!is_dir($carpetaDestino) && !mkdir($carpetaDestino, 0755, true)) {
        responderJson(['ok' => false, 'error' => 'No se pudo crear la carpeta images/uploads.'], 500);
    }

    $nombreArchivo = $prefijo . '_' . bin2hex(random_bytes(8)) . '.' . $permitidos[$mime];
    $rutaFisica = $carpetaDestino . '/' . $nombreArchivo;

    if (!move_uploaded_file($archivo['tmp_name'], $rutaFisica)) {
        responderJson(['ok' => false, 'error' => 'Error al guardar la imagen en el disco.'], 500);
    }

    return 'images/uploads/' . $nombreArchivo;
}

function borrarArchivoImagen(?string $rutaRelativa): void
{
    if (!$rutaRelativa || !str_starts_with($rutaRelativa, 'images/uploads/')) {
        return; // Solo borra imágenes subidas desde el panel, nunca las base
    }
    $rutaFisica = dirname(__DIR__) . '/' . $rutaRelativa;
    if (is_file($rutaFisica)) {
        @unlink($rutaFisica);
    }
}