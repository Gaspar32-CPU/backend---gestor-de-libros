-- Newsletter de recomendaciones por mail (tipo 'recomendacion').
--
-- configuraciones.enviar_recomendaciones: cada organización puede apagar el
-- mail para sus usuarios. Arranca activado (también en las que ya existían).
--
-- notificaciones.id_libro: libro al que enlaza la notificación (KAN-233) y
-- forma de no recomendarle dos veces el mismo libro a un usuario.
ALTER TABLE configuraciones
    ADD COLUMN enviar_recomendaciones TINYINT(1) NOT NULL DEFAULT 1 AFTER mensajes_personalizados;

ALTER TABLE notificaciones
    ADD COLUMN id_libro INT UNSIGNED NULL AFTER id_prestamo,
    ADD KEY idx_notif_libro (id_libro),
    ADD CONSTRAINT fk_notif_libro FOREIGN KEY (id_libro)
        REFERENCES libros(id) ON DELETE CASCADE;
