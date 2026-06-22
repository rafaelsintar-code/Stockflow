import { useState, useEffect, useCallback } from 'react';
import {
  getUsers, createUser, deactivateUser, activateUser,
  extractUsers,
} from '../api';
import { Plus, X, Users, UserCheck, UserX, ShieldCheck, Shield } from 'lucide-react';

// ─── Modal: Crear usuario ─────────────────────────────────────────────────
function CreateUserModal({ onClose, onCreated }) {
  const [form, setForm]       = useState({ email: '', password: '', role: 'OPERATOR' });
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');

  const set = (key, val) => setForm(f => ({ ...f, [key]: val }));

  const handleSubmit = async e => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await createUser(form);
      onCreated();
    } catch (err) {
      setError(err.response?.data?.message || 'Error al crear el usuario.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 440 }}>
        <div className="modal-header">
          <span className="modal-title">Nuevo usuario</span>
          <button className="modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <form onSubmit={handleSubmit}>
          <div className="modal-body">
            {error && <div className="alert alert-error">{error}</div>}

            <div className="form-group">
              <label className="form-label">Email <span>*</span></label>
              <input
                className="form-input"
                type="email"
                value={form.email}
                onChange={e => set('email', e.target.value)}
                placeholder="usuario@empresa.com"
                required
                autoComplete="off"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Contraseña <span>*</span></label>
              <input
                className="form-input"
                type="password"
                value={form.password}
                onChange={e => set('password', e.target.value)}
                placeholder="Mín. 8 caracteres"
                required
                autoComplete="new-password"
              />
            </div>

            <div className="form-group">
              <label className="form-label">Rol <span>*</span></label>
              <select
                className="form-select"
                value={form.role}
                onChange={e => set('role', e.target.value)}
              >
                <option value="OPERATOR">Operador</option>
                <option value="ADMIN">Administrador</option>
              </select>
              <span style={{ fontSize: 11, color: 'var(--text-3)' }}>
                {form.role === 'ADMIN'
                  ? 'Acceso completo: productos, categorías, pedidos y usuarios.'
                  : 'Puede crear pedidos y ver productos y categorías.'}
              </span>
            </div>
          </div>
          <div className="modal-footer">
            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancelar</button>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading
                ? <span className="spinner" style={{ borderTopColor: 'white' }} />
                : <Plus size={14} />}
              Crear usuario
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Modal: Activar / Desactivar usuario ──────────────────────────────────

function ToggleModal({ user, onClose, onToggled }) {
  const isActive      = user.isActive;
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState('');   // ← FIX: estado de error inline

  const handleToggle = async () => {
    setLoading(true);
    setError('');
    try {
      if (isActive) {
        await deactivateUser(user.id);
      } else {
        await activateUser(user.id);
      }
      onToggled();
    } catch (err) {
      // FIX: antes usaba alert(). Ahora muestra el error dentro del modal,
      // igual que todos los demás modales de la aplicación.
      setError(err.response?.data?.message || 'Error al cambiar el estado del usuario.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="modal-overlay" onClick={e => e.target === e.currentTarget && onClose()}>
      <div className="modal" style={{ maxWidth: 400 }}>
        <div className="modal-header">
          <span className="modal-title">
            {isActive ? 'Desactivar usuario' : 'Activar usuario'}
          </span>
          <button className="modal-close" onClick={onClose}><X size={18} /></button>
        </div>
        <div className="modal-body">
          {/* FIX: error inline en lugar de alert() */}
          {error && <div className="alert alert-error">{error}</div>}

          <p style={{ fontSize: 13, color: 'var(--text-2)', lineHeight: 1.6 }}>
            {isActive
              ? <>¿Desactivar a <strong>{user.email}</strong>? No podrá iniciar sesión hasta que sea reactivado.</>
              : <>¿Activar a <strong>{user.email}</strong>? Volverá a tener acceso al sistema.</>
            }
          </p>
        </div>
        <div className="modal-footer">
          <button className="btn btn-secondary" onClick={onClose}>Cancelar</button>
          <button
            className={isActive ? 'btn btn-danger' : 'btn btn-primary'}
            onClick={handleToggle}
            disabled={loading}
          >
            {loading
              ? <span className="spinner" style={{ borderTopColor: isActive ? undefined : 'white' }} />
              : isActive
              ? <UserX size={14} />
              : <UserCheck size={14} />
            }
            {isActive ? 'Desactivar' : 'Activar'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Página principal ─────────────────────────────────────────────────────
export default function UsersPage() {
  const [users, setUsers]     = useState([]);
  const [loading, setLoading] = useState(false);
  const [modal, setModal]     = useState(null);

  const loadUsers = useCallback(() => {
    setLoading(true);
    getUsers()
      .then(r => setUsers(extractUsers(r)))
      .catch(() => setUsers([]))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadUsers(); }, [loadUsers]);

  const handleCreated = () => { setModal(null); loadUsers(); };
  const handleToggled = () => { setModal(null); loadUsers(); };

  const roleBadge = role =>
    role === 'ADMIN'
      ? <span className="badge badge-blue"><ShieldCheck size={10} /> Admin</span>
      : <span className="badge badge-gray"><Shield size={10} /> Operador</span>;

  return (
    <>
      <div className="page-header">
        <div>
          <h1 className="page-title">Usuarios</h1>
          <p className="page-subtitle">Gestión de cuentas y permisos</p>
        </div>
        <button className="btn btn-primary" onClick={() => setModal({ type: 'create' })}>
          <Plus size={15} /> Nuevo usuario
        </button>
      </div>

      <div className="page-body">
        <div className="card">
          <div className="card-header">
            <span className="card-title">Cuentas registradas</span>
            <span style={{ fontSize: 12, color: 'var(--text-3)' }}>
              {users.length} usuario{users.length !== 1 ? 's' : ''}
            </span>
          </div>

          {loading
            ? <div className="loading-wrap"><div className="spinner" /> Cargando…</div>
            : users.length === 0
            ? (
              <div className="empty-state">
                <Users size={40} />
                <p>No hay usuarios registrados</p>
              </div>
            )
            : (
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Email</th>
                      <th>Rol</th>
                      <th style={{ textAlign: 'center' }}>Estado</th>
                      <th>Registrado</th>
                      <th></th>
                    </tr>
                  </thead>
                  <tbody>
                    {users.map(u => (
                      <tr key={u.id}>
                        <td style={{ fontWeight: 600 }}>{u.email}</td>
                        <td>{roleBadge(u.role)}</td>
                        <td style={{ textAlign: 'center' }}>
                          {u.isActive
                            ? <span className="badge badge-green"><UserCheck size={10} /> Activo</span>
                            : <span className="badge badge-red"><UserX size={10} /> Inactivo</span>
                          }
                        </td>
                        <td style={{ fontSize: 12, color: 'var(--text-3)' }}>
                          {u.createdAt
                            ? new Date(u.createdAt).toLocaleDateString('es', { day: '2-digit', month: 'short', year: 'numeric' })
                            : '—'}
                        </td>
                        <td>
                          <button
                            className={`btn btn-sm ${u.isActive ? 'btn-secondary' : 'btn-primary'}`}
                            onClick={() => setModal({ type: 'toggle', user: u })}
                          >
                            {u.isActive
                              ? <><UserX size={12} /> Desactivar</>
                              : <><UserCheck size={12} /> Activar</>
                            }
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )
          }
        </div>
      </div>

      {modal?.type === 'create' && (
        <CreateUserModal onClose={() => setModal(null)} onCreated={handleCreated} />
      )}
      {modal?.type === 'toggle' && (
        <ToggleModal
          user={modal.user}
          onClose={() => setModal(null)}
          onToggled={handleToggled}
        />
      )}
    </>
  );
}
