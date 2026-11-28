
import { NavLink, Outlet, useNavigate } from 'react-router-dom'
import './AdminLayout.css'

function AdminLayout({ onLogout }) {
  const navigate = useNavigate()

  const handleLogout = () => {
    onLogout()
    navigate('/admin/login')
  }

  return (
    <div className="admin-layout">
      <aside className="admin-sidebar">
        <div className="admin-brand">
          <div className="admin-brand-logo">NC</div>
          <div>
            <h2>NexusCore</h2>
            <span>ADMINISTRACIÓN</span>
          </div>
        </div>

        <div className="admin-menu-label">MENÚ PRINCIPAL</div>

        <nav className="admin-navigation">
          <NavLink
            to="/admin"
            end
            className={({ isActive }) => isActive ? 'admin-nav-link active' : 'admin-nav-link'}
          >
            <span>▦</span>
            Resumen general
          </NavLink>

          <NavLink
            to="/admin/productos"
            className={({ isActive }) => isActive ? 'admin-nav-link active' : 'admin-nav-link'}
          >
            <span>▣</span>
            Productos
          </NavLink>

          <NavLink
            to="/admin/pedidos"
            className={({ isActive }) => isActive ? 'admin-nav-link active' : 'admin-nav-link'}
          >
            <span>▤</span>
            Pedidos
          </NavLink>
        </nav>

        <div className="admin-sidebar-bottom">
          <div className="admin-user-info">
            <div className="admin-user-avatar">A</div>
            <div>
              <strong>Administrador</strong>
              <span>Acceso autorizado</span>
            </div>
          </div>

          <button className="admin-logout-button" onClick={handleLogout}>
            <span>↪</span>
            Cerrar sesión
          </button>
        </div>
      </aside>

      <main className="admin-main">
        <header className="admin-topbar">
          <div>
            <span className="admin-topbar-label">NEXUSCORE STORE</span>
            <h1>Panel administrativo</h1>
          </div>

          <div className="admin-status">
            <span></span>
            Sistema conectado
          </div>
        </header>

        <section className="admin-content">
          <Outlet />
        </section>
      </main>
    </div>
  )
}

export default AdminLayout
