document.addEventListener('DOMContentLoaded', async () => {
  const form = document.getElementById('formulario-login');
  const inputEmail = document.getElementById('login-email');
  const inputClave = document.getElementById('login-clave');
  const alerta = document.getElementById('mensaje-acceso');
  const btnLogin = document.getElementById('boton-login');

  function mostrarAlerta(mensaje, tipo = 'error') {
    if (!alerta) return;
    alerta.textContent = mensaje;
    alerta.className = `acceso__alerta acceso__alerta--${tipo}`;
    alerta.hidden = false;
  }

  // Si ya hay sesión activa, redirige directo al panel
  try {
    const res = await fetch('../api/auth.php?accion=estado', { credentials: 'same-origin' });
    const data = await res.json();
    if (data.autenticado) {
      window.location.href = 'admin.html';
      return;
    }
  } catch {
    // Continuar en login
  }

  form?.addEventListener('submit', async (e) => {
    e.preventDefault();
    alerta.hidden = true;
    btnLogin.disabled = true;
    btnLogin.textContent = 'Verificando...';

    try {
      const res = await fetch('../api/auth.php?accion=login', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: inputEmail.value.trim(),
          clave: inputClave.value,
        }),
      });
      const data = await res.json();

      if (!res.ok || !data.ok) {
        throw new Error(data.error || 'No se pudo iniciar sesión.');
      }

      mostrarAlerta('¡Acceso concedido! Abriendo panel...', 'exito');
      window.setTimeout(() => {
        window.location.href = 'admin.html';
      }, 450);
    } catch (err) {
      mostrarAlerta(err.message, 'error');
      btnLogin.disabled = false;
      btnLogin.textContent = 'Ingresar al panel';
    }
  });
});