SET NAMES utf8mb4;
SET time_zone = '-03:00';

-- 1. Textos editables de secciones públicas
CREATE TABLE IF NOT EXISTS `secciones_textos` (
  `clave` VARCHAR(50) NOT NULL,
  `eyebrow` VARCHAR(120) NOT NULL,
  `titulo` VARCHAR(180) NOT NULL,
  `bajada` TEXT NOT NULL,
  `actualizado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`clave`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 2. Categorías unificadas (píldoras del catálogo + tarjetas de "Compra por ritual")
CREATE TABLE IF NOT EXISTS `categorias` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `nombre` VARCHAR(100) NOT NULL,
  `slug` VARCHAR(100) NOT NULL UNIQUE,
  `mostrar_en_ritual` TINYINT(1) NOT NULL DEFAULT 0,
  `titulo_ritual` VARCHAR(120) DEFAULT NULL,
  `subtitulo_ritual` VARCHAR(180) DEFAULT NULL,
  `imagen_ritual` VARCHAR(255) DEFAULT NULL,
  `orden` INT UNSIGNED NOT NULL DEFAULT 1,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 3. Productos del catálogo
CREATE TABLE IF NOT EXISTS `productos` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `categoria_id` INT UNSIGNED NOT NULL,
  `sku` VARCHAR(50) NOT NULL UNIQUE,
  `nombre` VARCHAR(150) NOT NULL,
  `descripcion` TEXT NOT NULL,
  `precio` DECIMAL(12,2) NOT NULL DEFAULT 0.00,
  `imagen` VARCHAR(255) NOT NULL,
  `etiqueta` VARCHAR(60) DEFAULT NULL,
  `calificacion` DECIMAL(2,1) DEFAULT NULL,
  `stock` INT UNSIGNED DEFAULT NULL,
  `activo` TINYINT(1) NOT NULL DEFAULT 1,
  `creado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_productos_categoria` (`categoria_id`),
  KEY `idx_productos_activo` (`activo`),
  CONSTRAINT `fk_productos_categoria`
    FOREIGN KEY (`categoria_id`) REFERENCES `categorias` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 4. Suscriptores del Círculo Botánico
CREATE TABLE IF NOT EXISTS `suscriptores` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(180) NOT NULL UNIQUE,
  `creado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- 5. Administradores del panel
CREATE TABLE IF NOT EXISTS `usuarios_admin` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT,
  `email` VARCHAR(150) NOT NULL UNIQUE,
  `clave_hash` VARCHAR(255) NOT NULL,
  `creado_en` TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Datos iniciales
INSERT IGNORE INTO `secciones_textos` (`clave`, `eyebrow`, `titulo`, `bajada`) VALUES
  ('rituales', 'ENCUENTRA TU MOMENTO', 'Compra por ritual', 'Cada aroma nace para acompañar una pausa distinta. Elegí cómo querés sentir tu espacio.'),
  ('catalogo', 'CATÁLOGO AURA DECO', 'Todo para crear y habitar despacio', 'Velas, aromas e insumos seleccionados para tus creaciones artesanales.');

INSERT IGNORE INTO `categorias`
  (`nombre`, `slug`, `mostrar_en_ritual`, `titulo_ritual`, `subtitulo_ritual`, `imagen_ritual`, `orden`, `activo`)
VALUES
  ('Velas', 'velas', 1, 'Velas de autor', 'Cera vegetal y mechas de algodón', 'images/amber-candles.jpg', 1, 1),
  ('Aromas', 'aromas', 1, 'Aromas para el hogar', 'Brumas, aceites y difusores', 'images/glass-candle.jpg', 2, 1),
  ('Materiales', 'materiales', 1, 'Creá tu propio ritual', 'Materiales y kits completos', 'images/handmade-jar.jpg', 3, 1),
  ('Insumos para velas', 'insumos-velas', 1, 'Insumos para velas', 'Ceras, pabilos, esencias y accesorios', 'images/insumos-velas.jpg', 4, 1),
  ('Vidrio - Envases', 'vidrio-envases', 0, NULL, NULL, NULL, 5, 1),
  ('Plástico - Envases PET', 'plastico-pet', 1, 'Envases PET', 'Botellas y gatillos para home spray', 'images/envases-pet.jpg', 6, 1),
  ('Jabones', 'jabones', 1, 'Bases para jabones', 'Glicerinas y colorantes', 'images/insumos-jabones.jpg', 7, 1),
  ('Sahumerios', 'sahumerios', 1, 'Sahumerios', 'Nuevos insumos próximamente', 'images/botanicals.jpg', 8, 1);