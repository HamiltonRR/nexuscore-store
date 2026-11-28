
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import './AdminLogin.css'

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000'

function AdminLogin({ onLogin }) {
  const navigate = useNavigate()

  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)

    try {
      const response = await fetch(`${API_URL}/api/admin/login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ username, password })
      })

      const data = await response.json()

      if (!response.ok) {
        throw new Error(data.error || 'No fue posible iniciar sesión')
      }

      onLogin(data.token)
      navigate('/admin')
    } catch (err) {
      setError(err.message || 'Error de conexión con el servidor')
    } finally {
      setLoading(false)
    }
  }

  return (
    <main className="admin-login-page">
      <form className="admin-login-card" onSubmit={handleSubmit}>
        <div className="admin-login-logo">NC</div>

        <h1>NexusCore Store</h1>
        <p className="admin-login-subtitle">Panel de administración</p>

        <div className="admin-login-field">
          <label htmlFor="username">Usuario</label>
          <input
            id="username"
            type="text"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            placeholder="Usuario administrativo"
            autoComplete="username"
            required
          />
        </div>

        <div className="admin-login-field">
          <label htmlFor="password">Contraseña</label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Contraseña"
            autoComplete="current-password"
            required
          />
        </div>

        {error && <div className="admin-login-error">{error}</div>}

        <button
          className="admin-login-button"
          type="submit"
          disabled={loading}
        >
          {loading ? 'Verificando...' : 'Iniciar sesión'}
        </button>

        <button
          className="admin-login-back"
          type="button"
          onClick={() => navigate('/')}
        >
          Volver a la tienda
        </button>

        <small className="admin-login-footer">
          Acceso exclusivo para personal autorizado
        </small>
      </form>
    </main>
  )
}

export default AdminLogin
