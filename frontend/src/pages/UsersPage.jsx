import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { formatDate, ROLE_LABELS } from '../utils';
import { LOCATIONS } from '../constants';

const emptyForm = { name: '', email: '', password: '', role: 'admin', location: '' };

export default function UsersPage() {
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listUsers();
      setUsers(data);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar los usuarios');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const onCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api.createUser({
        name: form.name.trim(),
        email: form.email.trim(),
        password: form.password,
        role: form.role,
        location: form.location || undefined,
      });
      setForm(emptyForm);
      setNotice('Usuario creado.');
      await load();
    } catch (err) {
      setError(err.message || 'No se pudo crear el usuario');
    } finally {
      setSaving(false);
    }
  };

  const onToggleActive = async (u) => {
    setError('');
    setNotice('');
    try {
      await api.updateUser(u.id, { active: !u.active });
      await load();
    } catch (err) {
      setError(err.message || 'No se pudo actualizar el usuario');
    }
  };

  const onDelete = async (u) => {
    const ok = window.confirm(`¿Eliminar al usuario "${u.name}"?`);
    if (!ok) return;
    setError('');
    setNotice('');
    try {
      await api.deleteUser(u.id);
      await load();
    } catch (err) {
      setError(err.message || 'No se pudo eliminar el usuario');
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Administración</p>
          <h1>Usuarios</h1>
          <p className="muted">Solo el administrador puede gestionar usuarios y roles.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <h2>Crear usuario</h2>
            <p className="muted">Crea administradores o gerentes.</p>
          </div>
          <form className="form" onSubmit={onCreate}>
            <label className="field">
              <span>Nombre</span>
              <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required minLength={2} />
            </label>
            <label className="field">
              <span>Correo o usuario</span>
              <input
                type="text"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="correo@ejemplo.com o usuario"
                required
                minLength={3}
              />
              <small className="muted">Puedes usar un correo o un nombre de usuario.</small>
            </label>
            <label className="field">
              <span>Contraseña</span>
              <input type="password" value={form.password} onChange={(e) => setForm((f) => ({ ...f, password: e.target.value }))} required minLength={6} />
            </label>
            <label className="field">
              <span>Rol</span>
              <select value={form.role} onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}>
                <option value="admin">Administrador</option>
                <option value="manager">Gerente</option>
              </select>
            </label>

            <label className="field">
              <span>Ubicación {form.role === 'manager' ? '(obligatoria para gerentes)' : '(opcional)'}</span>
              <select
                value={form.location}
                onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                required={form.role === 'manager'}
              >
                <option value="">Selecciona una ubicación...</option>
                {LOCATIONS.map((loc) => (
                  <option key={loc} value={loc}>{loc}</option>
                ))}
              </select>
              <small className="muted">Selecciona la sucursal/ubicación asignada.</small>
            </label>

            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? 'Creando...' : 'Crear usuario'}
            </button>
          </form>
        </section>

        <section className="card">
          <div className="card-header row-between">
            <div>
              <h2>Listado</h2>
              <p className="muted">{users.length} usuario(s)</p>
            </div>
            <button className="btn btn-ghost" onClick={load} disabled={loading}>Actualizar</button>
          </div>

          {loading ? (
            <div className="muted">Cargando usuarios...</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Correo / Usuario</th>
                    <th>Rol</th>
                    <th>Ubicación</th>
                    <th>Estado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td>{u.name}</td>
                      <td className="muted">{u.email}</td>
                      <td>
                        <span className={`role-badge role-${u.role}`}>{ROLE_LABELS[u.role] || u.role}</span>
                      </td>
                      <td className="muted">{u.location || '-'}</td>
                      <td>
                        <span className={`status-pill ${u.active ? 'status-open' : 'status-closed'}`}>
                          {u.active ? 'Activo' : 'Inactivo'}
                        </span>
                      </td>
                      <td className="td-actions">
                        <button className="btn btn-small btn-ghost" onClick={() => onToggleActive(u)}>
                          {u.active ? 'Desactivar' : 'Activar'}
                        </button>
                        <button className="btn btn-small btn-danger" onClick={() => onDelete(u)}>Eliminar</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
