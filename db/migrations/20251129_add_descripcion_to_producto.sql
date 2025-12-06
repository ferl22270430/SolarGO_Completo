-- Agregar campo descripcion a la tabla producto
ALTER TABLE `producto` 
ADD COLUMN `descripcion` TEXT NULL AFTER `nombre`;

-- Agregar campo descripcion a la tabla categoria si no existe
ALTER TABLE `categoria` 
ADD COLUMN `descripcion` TEXT NULL AFTER `nombre`;
