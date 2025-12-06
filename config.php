<?php
// config.php
$DB_HOST = 'localhost';
$DB_NAME = 'solar_go';   // tu BD
$DB_USER = 'root';       // o el usuario que creaste (p.ej. solar_go)
$DB_PASS = '';           // contraseña si tienes

$options = [
  PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
  PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
  PDO::ATTR_EMULATE_PREPARES => false,
];

try {
  $pdo = new PDO("mysql:host=$DB_HOST;dbname=$DB_NAME;charset=utf8mb4",
                 $DB_USER, $DB_PASS, $options);
} catch (Throwable $e) {
  http_response_code(500);
  exit('Error BD: '.$e->getMessage());
}
