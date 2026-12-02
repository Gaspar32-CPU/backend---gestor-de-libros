-- Datos de prueba (solo desarrollo)
SET NAMES utf8mb4;

INSERT INTO planes (nombre, descripcion, precio_mensual, limite_usuarios) VALUES
  ('Básico',   'Para bibliotecas chicas',   0.00, 100),
  ('Estándar', 'Uso institucional',        49.00, 500),
  ('Premium',  'Sin límites prácticos',    99.00, 5000);

INSERT INTO organizaciones (nombre, id_plan, dominio, expiracion_suscripcion) VALUES
  ('Anima BT',    2, '@anima.edu.uy',       DATE_ADD(CURDATE(), INTERVAL 1 YEAR)),
  ('Providencia', 1, '@providencia.edu.uy', NULL),
  ('Anima btt',   2, '@test.com',           '2026-10-08');

INSERT INTO configuraciones (id_organizacion, nombre_app, logo, color_primario, color_secundario,
                             max_libros_por_usuario, lugar_retiro, lugar_devolucion, dias_prestamo,
                             permite_extension, max_extensiones, dias_extension, congelar_usuarios,
                             mensajes_personalizados) VALUES
  -- Anima BT: mensajes personalizados de prueba ("vencido" desactivado y
  -- "devolucion" sin guardar, para que el front lo complete con el default).
  (1, 'Biblioteca Anima BT',    NULL, '#1D4ED8', '#93C5FD', 3, 'Sala de tutores', 'Buzón de recepción',
      30, 1, 2, 30, 0,
      JSON_ARRAY(
        JSON_OBJECT('tipo', 'prestamo',
                    'mensaje', 'Hola {lector}, tu préstamo de "{libro}" está confirmado. Pasá a retirarlo por {lugar_retiro}.',
                    'activo', TRUE),
        JSON_OBJECT('tipo', 'recordatorio_vencimiento',
                    'mensaje', '{lector}, acordate que "{libro}" vence el {fecha_vencimiento}.',
                    'activo', TRUE),
        JSON_OBJECT('tipo', 'vencido',
                    'mensaje', 'El préstamo de "{libro}" venció el {fecha_vencimiento}. Devolvelo en {lugar_devolucion} cuanto antes.',
                    'activo', FALSE)
      )),
  (2, 'Biblioteca Providencia', NULL, '#1a1c20', '#bccee2', 3, 'Sala de dicaprio', NULL,
      20, 1, 1, 30, 0, NULL),
  (3, 'Biblioteca Anima BTT',   'https://www.ceaosa.com.uy/wp-content/uploads/2021/12/anima.png',
      '#047857', '#6EE7B7', 2, 'Recepción sede Anima BTT', NULL, 15, 1, 1, 30, 0, NULL);

-- Usuarios de prueba de Anima BT (org 1): un lector y un admin.
-- Contraseña de los dos: "password123"
-- El lector va primero: LAST_INSERT_ID() de un INSERT de varias filas devuelve el
-- id de la primera, y los datos de abajo (préstamos, reseñas) son del lector.
INSERT INTO usuarios (id_organizacion, ci, nombre, email, telefono, contrasena, rol) VALUES
  (1, '10000002', 'Lector Demo', 'lector@anima.edu.uy',      '099100002',
   '$2b$10$CsPYZnO.L4G/AiV/.iKh5.yvMlopWoT8cHAY/m4tuWLhVy0TUoYde', 'lector'),
  (1, '10000001', 'Admin Uno',   'admin@anima.edu.uy',       '099100001',
   '$2b$10$CsPYZnO.L4G/AiV/.iKh5.yvMlopWoT8cHAY/m4tuWLhVy0TUoYde', 'admin_organizacion');
SET @id_lector = LAST_INSERT_ID();

INSERT INTO libros (id_organizacion, titulo, autor, generos, editorial, isbn, fecha_pub, stock, portada) VALUES
  (1, 'Cien años de soledad',      'Gabriel García Márquez', JSON_ARRAY('Novela'),          'Sudamericana', '9780307474728', '1967-05-30', 3, 'https://covers.openlibrary.org/b/isbn/9780307474728-L.jpg'),
  (1, 'Fahrenheit 451',            'Ray Bradbury',           JSON_ARRAY('Ciencia ficción'), 'Ballantine',   '9781451673319', '1953-10-19', 2, 'https://covers.openlibrary.org/b/isbn/9781451673319-L.jpg'),
  (1, 'Rayuela',                   'Julio Cortázar',         JSON_ARRAY('Novela'),          'Sudamericana', '9788437604572', '1963-06-28', 2, 'https://covers.openlibrary.org/b/isbn/9788437604572-L.jpg'),
  (1, 'Breve historia del tiempo', 'Stephen Hawking',        JSON_ARRAY('Ciencia'),         'Bantam',       '9780553380163', '1988-04-01', 1, 'https://covers.openlibrary.org/b/isbn/9780553380163-L.jpg'),
  (2, 'El nombre de la rosa',      'Umberto Eco',            JSON_ARRAY('Novela'),          'Lumen',        '9788497592802', '1980-01-01', 2, 'https://covers.openlibrary.org/b/isbn/9788497592802-L.jpg'),
  (1, '1984',                                  'George Orwell',              JSON_ARRAY('Distopía'),           'Debolsillo',    '9780451524935', '1949-06-08', 4, 'https://covers.openlibrary.org/b/isbn/9780451524935-L.jpg'),
  (1, 'Don Quijote de la Mancha',               'Miguel de Cervantes',        JSON_ARRAY('Clásico'),            'Cátedra',       '9788420412146', '1605-01-01', 4, 'https://covers.openlibrary.org/b/isbn/9788420412146-L.jpg'),
  (1, 'Harry Potter y la piedra filosofal',     'J. K. Rowling',              JSON_ARRAY('Fantasía'),           'Salamandra',    '9788478884452', '1997-06-26', 6, 'https://covers.openlibrary.org/b/isbn/9788478884452-L.jpg'),
  (1, 'Sapiens: De animales a dioses',          'Yuval Noah Harari',          JSON_ARRAY('Ensayo / Historia'),  'Debate',        '9780062316097', '2011-01-01', 3, 'https://covers.openlibrary.org/b/isbn/9780062316097-L.jpg'),
  (1, 'El amor en los tiempos del cólera',      'Gabriel García Márquez',     JSON_ARRAY('Romance'),            'Oveja Negra',   '9780307389732', '1985-01-01', 2, 'https://covers.openlibrary.org/b/isbn/9780307389732-L.jpg'),
  (1, 'Crónica de una muerte anunciada',        'Gabriel García Márquez',     JSON_ARRAY('Novela corta'),       'Plaza & Janés', '9788497592077', '1981-01-01', 3, 'https://covers.openlibrary.org/b/isbn/9788497592077-L.jpg'),
  (2, 'El principito',                          'Antoine de Saint-Exupéry',   JSON_ARRAY('Infantil'),           'Salamandra',    '9788478887198', '1943-04-06', 5, 'https://covers.openlibrary.org/b/isbn/9788478887198-L.jpg'),
  (1, 'Ficciones',                              'Jorge Luis Borges',          JSON_ARRAY('Cuento'),             'Debolsillo',    '9788499089183', '1944-01-01', 2, 'https://covers.openlibrary.org/b/isbn/9788499089183-L.jpg'),
  (2, 'El túnel',                               'Ernesto Sabato',             JSON_ARRAY('Novela'),             'Seix Barral',   '9788432217600', '1948-01-01', 1, 'https://covers.openlibrary.org/b/isbn/9788432217600-L.jpg'),
  (1, 'Los detectives salvajes',                'Roberto Bolaño',             JSON_ARRAY('Novela'),             'Anagrama',      '9788433968365', '1998-01-01', 2, 'https://covers.openlibrary.org/b/isbn/9788433968365-L.jpg');

INSERT INTO prestamos (id_usuario, id_libro, id_organizacion, fecha_devolucion_esperada, lugar_retiro, estado) VALUES
  (@id_lector, 1, 1, DATE_ADD(NOW(), INTERVAL 30 DAY), 'Mostrador principal', 'activo'),
  (@id_lector, 2, 1, DATE_SUB(NOW(), INTERVAL 3 DAY),  'Mostrador principal', 'atrasado');

INSERT INTO resenas (id_usuario, id_libro, id_organizacion, calificacion, comentario) VALUES
  (@id_lector, 1, 1, 5, 'Excelente, muy recomendable.'),
  (@id_lector, 2, 1, 4, NULL);

INSERT INTO notificaciones (id_usuario, id_prestamo, tipo, mensaje) VALUES
  (@id_lector, 2, 'vencimiento_1_dia', 'Tu préstamo de Fahrenheit 451 está atrasado.');
