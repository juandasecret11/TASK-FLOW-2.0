-- TASK FLOW: tabla propia para las tareas de la versión nueva.
-- La tabla anterior `tasks` se conserva sin cambios.
CREATE DATABASE IF NOT EXISTS taskflow_db
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE taskflow_db;

CREATE TABLE IF NOT EXISTS tasks_v2 (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  title VARCHAR(120) NOT NULL,
  category VARCHAR(50) NOT NULL DEFAULT 'General',
  due_date DATE NULL,
  priority ENUM('Baja', 'Media', 'Alta') NOT NULL DEFAULT 'Media',
  done TINYINT(1) NOT NULL DEFAULT 0,
  created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_tasks_v2_done_due (done, due_date),
  INDEX idx_tasks_v2_category (category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

