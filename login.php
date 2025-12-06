<?php
session_start();
require __DIR__ . '/config.php';

// Validar método
if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
  http_response_code(405);
  exit('Método no permitido');
}

// Sanitizar entradas
$email = filter_input(INPUT_POST, 'email', FILTER_VALIDATE_EMAIL);
$pass  = $_POST['pass'] ?? '';

if (!$email || !$pass) {
  exit('Correo o contraseña inválidos.');
}

try {
  // Buscar usuario por email
  $stmt = $pdo->prepare("SELECT id, nombre, email, pass_hash, rol FROM usuario WHERE email = ?");
  $stmt->execute([$email]);
  $user = $stmt->fetch();

  if (!$user || !password_verify($pass, $user['pass_hash'])) {
    // Mensaje genérico para no filtrar info
    exit('Credenciales incorrectas.');
  }

  // OK -> setear sesión
  $_SESSION['user_id'] = $user['id'];
  $_SESSION['user_name'] = $user['nombre'];
  $_SESSION['user_role'] = $user['rol'];

  // Redirigir a un dashboard simple
  header("Location: dashboard.php");
  exit;

} catch (Throwable $e) {
  http_response_code(500);
  exit('Error: '.$e->getMessage());
}
