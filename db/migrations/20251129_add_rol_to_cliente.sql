-- Migration: add rol column to cliente to align with application code
ALTER TABLE cliente ADD COLUMN rol ENUM('admin','cliente') NOT NULL DEFAULT 'cliente';
-- Optionally migrate existing admin from usuario table if needed:
-- UPDATE cliente SET rol='admin' WHERE email='admin@solar-go.local';
-- You can drop table usuario if unused:
-- DROP TABLE usuario;