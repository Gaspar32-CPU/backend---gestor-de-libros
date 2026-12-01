-- =====================================================================
-- Sistema de Gestión de Libros - Esquema de Base de Datos
-- MySQL 8.x / InnoDB / utf8mb4
-- Criterio unificado de PK: INT UNSIGNED AUTO_INCREMENT
-- =====================================================================

SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
-- PLANES (gestionados por el super administrador)
-- ---------------------------------------------------------------------
CREATE TABLE planes (
    id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
    nombre            VARCHAR(100) NOT NULL,
    descripcion       TEXT,
    precio_mensual    DECIMAL(10,2) NOT NULL,
    limite_usuarios   INT UNSIGNED NOT NULL,
    activo            TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_planes_nombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- ORGANIZACIONES (los clientes: liceos, escuelas, universidades)
-- ---------------------------------------------------------------------
CREATE TABLE organizaciones (
    id                      INT UNSIGNED NOT NULL AUTO_INCREMENT,
    nombre                  VARCHAR(150) NOT NULL,
    id_plan                 INT UNSIGNED NOT NULL,
    dominio                 VARCHAR(150) NOT NULL,
    activo                  TINYINT(1) NOT NULL DEFAULT 1,
    expiracion_suscripcion  DATE NULL,
    fecha_creacion          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_org_dominio (dominio),
    CONSTRAINT fk_org_plan FOREIGN KEY (id_plan)
        REFERENCES planes(id) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- CONFIGURACIONES (1 por organización)
-- ---------------------------------------------------------------------
CREATE TABLE configuraciones (
    id                        INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_organizacion           INT UNSIGNED NOT NULL,
    nombre_app                VARCHAR(150) NOT NULL,
    logo                      VARCHAR(255),
    color_primario            CHAR(7) NOT NULL DEFAULT '#000000',
    color_secundario          CHAR(7),
    max_libros_por_usuario    TINYINT UNSIGNED NOT NULL DEFAULT 3,
    lugar_retiro              VARCHAR(150) NOT NULL,
    lugar_devolucion          VARCHAR(150),
    -- [{ dia: 0-6, abierto, apertura: 'HH:MM', cierre: 'HH:MM' }] (ver migración 009)
    horarios                  JSON,
    dias_prestamo             SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    permite_extension         TINYINT(1) NOT NULL DEFAULT 1,
    max_extensiones           TINYINT UNSIGNED NOT NULL DEFAULT 2,
    dias_extension            SMALLINT UNSIGNED NOT NULL DEFAULT 30,
    congelar_usuarios         TINYINT(1) NOT NULL DEFAULT 0,
    dias_atraso_congelamiento SMALLINT UNSIGNED,
    mensajes_personalizados   JSON,
    -- Mail mensual de recomendaciones (ver migración 016).
    enviar_recomendaciones    TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_config_org (id_organizacion),
    CONSTRAINT fk_config_org FOREIGN KEY (id_organizacion)
        REFERENCES organizaciones(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- USUARIOS
-- id_organizacion es NULL únicamente para admin_plataforma.
-- ---------------------------------------------------------------------
CREATE TABLE usuarios (
    id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_organizacion  INT UNSIGNED NULL,
    ci               VARCHAR(20) NULL,
    nombre           VARCHAR(150) NOT NULL,
    apellido         VARCHAR(150) NULL,
    email            VARCHAR(150) NOT NULL,
    email_verificado_en  DATETIME NULL,
    telefono         VARCHAR(30) NOT NULL,
    -- Ruta relativa servida desde /uploads (ver multer en index.js). NULL =
    -- sin foto, se muestran las iniciales.
    foto             VARCHAR(255) NULL,
    notificaciones_activadas  TINYINT(1) NOT NULL DEFAULT 1,
    -- NULL = usuario invitado por un admin que todavía no creó su contraseña
    -- (ver POST /api/usuarios y POST /api/auth/crear-contrasena en index.js).
    contrasena       VARCHAR(255) NULL,
    rol              ENUM('lector','admin_organizacion','admin_plataforma')
                     NOT NULL DEFAULT 'lector',
    activo           TINYINT(1) NOT NULL DEFAULT 1,
    congelado_hasta  DATE NULL,
    fecha_registro   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uq_usuarios_email (email),
    UNIQUE KEY uq_ci_organizacion (id_organizacion, ci),
    UNIQUE KEY uq_usuarios_id_org (id, id_organizacion),
    CONSTRAINT fk_usuarios_org FOREIGN KEY (id_organizacion)
        REFERENCES organizaciones(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- LIBROS
-- Sin columna "disponible": se calcula como stock - préstamos/reservas activos.
-- ---------------------------------------------------------------------
CREATE TABLE libros (
    id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_organizacion  INT UNSIGNED NOT NULL,
    titulo           VARCHAR(255) NOT NULL,
    autor            VARCHAR(150) NOT NULL,
    generos          JSON NOT NULL,
    editorial        VARCHAR(150),
    isbn             VARCHAR(20),
    fecha_pub        DATE,
    resumen          TEXT,
    portada          VARCHAR(255),
    stock            INT UNSIGNED NOT NULL DEFAULT 1,
    eliminado        BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_creacion   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_libros_org_titulo (id_organizacion, titulo),
    CONSTRAINT fk_libros_org FOREIGN KEY (id_organizacion)
        REFERENCES organizaciones(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- PRESTAMOS
-- id_organizacion denormalizado: permite filtrar por tenant sin JOIN
-- y validar la pertenencia del usuario con la FK compuesta.
-- ---------------------------------------------------------------------
CREATE TABLE prestamos (
    id                         INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_usuario                 INT UNSIGNED NOT NULL,
    id_libro                   INT UNSIGNED NOT NULL,
    id_organizacion            INT UNSIGNED NOT NULL,
    fecha_prestamo             DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_devolucion_esperada  DATETIME NOT NULL,
    fecha_devolucion_real      DATETIME NULL,
    extensiones_realizadas     TINYINT UNSIGNED NOT NULL DEFAULT 0,
    lugar_retiro               VARCHAR(150),
    estado                     ENUM('pendiente_retiro','activo','devuelto','atrasado','cancelado')
                               NOT NULL DEFAULT 'pendiente_retiro',
    PRIMARY KEY (id),
    KEY idx_prestamos_org_estado (id_organizacion, estado),
    KEY idx_prestamos_vencimiento (estado, fecha_devolucion_esperada),
    KEY idx_prestamos_libro (id_libro),
    CONSTRAINT fk_prestamos_libro FOREIGN KEY (id_libro)
        REFERENCES libros(id) ON DELETE RESTRICT,
    CONSTRAINT fk_prestamos_org FOREIGN KEY (id_organizacion)
        REFERENCES organizaciones(id) ON DELETE RESTRICT,
    CONSTRAINT fk_prestamos_usuario FOREIGN KEY (id_usuario, id_organizacion)
        REFERENCES usuarios(id, id_organizacion) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- RESERVAS
-- ---------------------------------------------------------------------
CREATE TABLE reservas (
    id                INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_usuario        INT UNSIGNED NOT NULL,
    id_libro          INT UNSIGNED NOT NULL,
    id_organizacion   INT UNSIGNED NOT NULL,
    fecha_reserva     DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_retiro      DATE NOT NULL,
    estado            ENUM('activa','convertida','cancelada','expirada') NOT NULL DEFAULT 'activa',
    id_prestamo       INT UNSIGNED NULL,
    PRIMARY KEY (id),
    KEY idx_reservas_org_estado (id_organizacion, estado),
    KEY idx_reservas_libro (id_libro),
    KEY idx_reservas_prestamo (id_prestamo),
    CONSTRAINT fk_reservas_libro FOREIGN KEY (id_libro)
        REFERENCES libros(id) ON DELETE CASCADE,
    CONSTRAINT fk_reservas_usuario FOREIGN KEY (id_usuario, id_organizacion)
        REFERENCES usuarios(id, id_organizacion) ON DELETE CASCADE,
    CONSTRAINT fk_reservas_prestamo FOREIGN KEY (id_prestamo)
        REFERENCES prestamos(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- RESEÑAS
-- ---------------------------------------------------------------------
CREATE TABLE resenas (
    id               INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_usuario       INT UNSIGNED NOT NULL,
    id_libro         INT UNSIGNED NOT NULL,
    id_organizacion  INT UNSIGNED NOT NULL,
    calificacion     TINYINT UNSIGNED NOT NULL,
    comentario       TEXT,
    fecha            DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_resenas_libro (id_libro),
    KEY idx_resenas_org (id_organizacion),
    CONSTRAINT chk_calificacion CHECK (calificacion BETWEEN 1 AND 5),
    CONSTRAINT fk_resenas_usuario_org FOREIGN KEY (id_usuario, id_organizacion)
        REFERENCES usuarios(id, id_organizacion) ON DELETE CASCADE,
    CONSTRAINT fk_resenas_libro FOREIGN KEY (id_libro)
        REFERENCES libros(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- NOTIFICACIONES
-- ---------------------------------------------------------------------
CREATE TABLE notificaciones (
    id            INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_usuario    INT UNSIGNED NOT NULL,
    id_prestamo   INT UNSIGNED NULL,
    -- Libro al que enlaza el aviso, p. ej. la recomendación (ver migración 016).
    id_libro      INT UNSIGNED NULL,
    tipo          ENUM('nuevo_prestamo','listo_para_retiro','vencimiento_10_dias',
                       'vencimiento_1_dia','limite_alcanzado','recomendacion','nuevo_libro',
                       'extension_prestamo','retiro_libro','devolucion_libro') NOT NULL,
    canal         ENUM('sistema','email') NOT NULL DEFAULT 'sistema',
    mensaje       TEXT NOT NULL,
    leida         TINYINT(1) NOT NULL DEFAULT 0,
    fecha_envio   DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    -- Estado real del envío (ver migración 002): 'pendiente' al insertar,
    -- 'enviado' (con enviado_en) o 'error' (con el mensaje) cuando termina.
    estado        ENUM('pendiente','enviado','error') NOT NULL DEFAULT 'pendiente',
    enviado_en    DATETIME NULL,
    error         TEXT NULL,
    PRIMARY KEY (id),
    KEY idx_notif_usuario_leida (id_usuario, leida),
    KEY idx_notif_prestamo (id_prestamo),
    KEY idx_notif_libro (id_libro),
    CONSTRAINT fk_notif_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuarios(id) ON DELETE CASCADE,
    CONSTRAINT fk_notif_prestamo FOREIGN KEY (id_prestamo)
        REFERENCES prestamos(id) ON DELETE CASCADE,
    CONSTRAINT fk_notif_libro FOREIGN KEY (id_libro)
        REFERENCES libros(id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

-- ---------------------------------------------------------------------
-- SECCIONES (pantallas del sistema, para el selector de "Reportar un problema")
-- Los INSERT van acá y no en 02_seed.sql porque la app las necesita
-- en todas las bases, no son datos de prueba.
-- ---------------------------------------------------------------------
CREATE TABLE secciones (
    id           INT UNSIGNED NOT NULL AUTO_INCREMENT,
    nombre       VARCHAR(100) NOT NULL,
    orden        SMALLINT UNSIGNED NOT NULL DEFAULT 0,
    -- Qué roles pueden elegirla al reportar (el super-admin las ve todas).
    para_lector  TINYINT(1) NOT NULL DEFAULT 0,
    para_admin   TINYINT(1) NOT NULL DEFAULT 0,
    activo       TINYINT(1) NOT NULL DEFAULT 1,
    PRIMARY KEY (id),
    UNIQUE KEY uq_secciones_nombre (nombre)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

INSERT INTO secciones (nombre, orden, para_lector, para_admin) VALUES
    ('Catálogo', 1, 1, 1),
    ('Mis préstamos', 2, 1, 0),
    ('Reservas', 3, 1, 0),
    ('Perfil', 4, 1, 0),
    ('Panel', 5, 0, 1),
    ('Gestión catálogo', 6, 0, 1),
    ('Préstamos', 7, 0, 1),
    ('Usuarios', 8, 0, 1),
    ('Configuración', 9, 0, 1);

-- ---------------------------------------------------------------------
-- REPORTES DE PROBLEMAS
-- id_seccion es NULL solo en reportes viejos (ver migración 009);
-- la API la exige en todos los nuevos.
-- ---------------------------------------------------------------------
CREATE TABLE reportes_problemas (
    id                     INT UNSIGNED NOT NULL AUTO_INCREMENT,
    id_usuario             INT UNSIGNED NOT NULL,
    id_organizacion        INT UNSIGNED NOT NULL,
    id_seccion             INT UNSIGNED NULL,
    id_libro               INT UNSIGNED NULL,
    descripcion            TEXT NOT NULL,
    estado                 ENUM('abierto','en_revision','resuelto') NOT NULL DEFAULT 'abierto',
    -- Registro de Soporte (ver migración 011): quién lo tomó, quién lo
    -- resolvió y qué se hizo. Solo lo ve el super admin.
    id_tomado_por          INT UNSIGNED NULL,
    fecha_tomado           DATETIME NULL,
    id_resuelto_por        INT UNSIGNED NULL,
    fecha_resuelto         DATETIME NULL,
    comentario_resolucion  TEXT NULL,
    fecha_reporte          DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_reportes_org_estado (id_organizacion, estado),
    KEY idx_reportes_usuario (id_usuario),
    KEY idx_reportes_libro (id_libro),
    KEY idx_reportes_seccion (id_seccion),
    CONSTRAINT fk_reportes_usuario FOREIGN KEY (id_usuario)
        REFERENCES usuarios(id) ON DELETE CASCADE,
    CONSTRAINT fk_reportes_org FOREIGN KEY (id_organizacion)
        REFERENCES organizaciones(id) ON DELETE CASCADE,
    CONSTRAINT fk_reportes_libro FOREIGN KEY (id_libro)
        REFERENCES libros(id) ON DELETE SET NULL,
    CONSTRAINT fk_reportes_seccion FOREIGN KEY (id_seccion)
        REFERENCES secciones(id) ON DELETE RESTRICT,
    CONSTRAINT fk_reportes_tomado_por FOREIGN KEY (id_tomado_por)
        REFERENCES usuarios(id) ON DELETE SET NULL,
    CONSTRAINT fk_reportes_resuelto_por FOREIGN KEY (id_resuelto_por)
        REFERENCES usuarios(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

CREATE TABLE envios_email (
    id          INT UNSIGNED NOT NULL AUTO_INCREMENT,
    correo      VARCHAR(150) NOT NULL,
    tipo        ENUM('registro','invitacion') NOT NULL,
    estado      ENUM('enviado','error') NOT NULL,
    error       TEXT NULL,
    fecha       DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_envios_correo (correo),
    KEY idx_envios_tipo_fecha (tipo, fecha)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;