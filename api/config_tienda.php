<?php
declare(strict_types=1);

define('ENVIO_GRATIS_MINIMO', 100000);

define('TARIFAS_ENVIO', [
    'retiro'   => [
        'label'         => 'Retiro en taller / punto de entrega',
        'costo'         => 0,
        'aplica_gratis' => true,
    ],
    'caba'     => [
        'label'         => 'Envío en el día · CABA',
        'costo'         => 4500,
        'aplica_gratis' => true,
    ],
    'zona_1'   => [
        'label'         => 'Envío en el día · Zona 1 (AMBA)',
        'costo'         => 6000,
        'aplica_gratis' => true,
    ],
    'zona_2'   => [
        'label'         => 'Envío en el día · Zona 2 (AMBA)',
        'costo'         => 7500,
        'aplica_gratis' => true,
    ],
    'zona_3'   => [
        'label'         => 'Envío en el día · Zona 3 (AMBA)',
        'costo'         => 9500,
        'aplica_gratis' => true,
    ],
    'interior' => [
        'label'         => 'Resto del país / Correo (a coordinar)',
        'costo'         => 0,
        'aplica_gratis' => false,
    ],
]);

define('DATOS_TRANSFERENCIA', [
    'titular' => 'Titular AURA DECO (Completar nombre)',
    'alias'   => 'auradeco.velas.mp',
    'cvu'     => '0000003100000000000000',
    'cuit'    => '27-00000000-0',
    'entidad' => 'Mercado Pago / Transferencia Bancaria',
    'nota'    => 'La transferencia se realiza el mismo día del pedido. Envianos el comprobante por WhatsApp para coordinar la entrega.',
]);