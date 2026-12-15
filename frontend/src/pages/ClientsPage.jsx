import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils';

const emptyForm = { name: '', cedula: '', phone: '', notes: '' };

export default function ClientsPage() {
  const { isManager } = useAuth();
  const [clients, setClients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listClients();
      setClients(data);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar los clientes');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const onCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      await api.createClient({
        name: form.name.trim(),
        cedula: form.cedula.trim(),
        phone: form.phone.trim(),
        notes: form.notes.trim() || undefined,
      });
      setForm(emptyForm);
      setNotice('Cliente registrado.');
      await load();
    } catch (err) {
      setError(err.message || 'No se pudo registrar el cliente');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (c) => {
    const ok = window.confirm(`¿Eliminar al cliente "${c.name}"?`);
    if (!ok) return;
    setError('');
    try {
      await api.deleteClient(c.id);
      await load();
    } catch (err) {
      setError(err.message || 'No se pudo eliminar');
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Registro</p>
          <h1>Clientes</h1>
          <p className="muted">Los gerentes registran clientes. Los administradores los usan para elegir ganadores de sorteos.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="grid-2">
        {isManager && (
          <section className="card">
            <div className="card-header">
              <h2>Registrar cliente</h2>
              <p className="muted">Agrega un cliente para que participe en sorteos.</p>
            </div>
            <form className="form" onSubmit={onCreate}>
              <label className="field">
                <span>Nombre</span>
                <input value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required minLength={2} placeholder="Nombre del cliente" />
              </label>
              <label className="field">
                <span>Cédula</span>
                <input
                  value={form.cedula}
                  onChange={(e) => setForm((f) => ({ ...f, cedula: e.target.value.replace(/\D/g, '').slice(0, 8) }))}
                  required
                  inputMode="numeric"
                  minLength={7}
                  maxLength={8}
                  pattern="[0-9]{7,8}"
                  placeholder="7 a 8 dígitos"
                />
                <small className="muted">Cédula venezolana: 7 a 8 dígitos numéricos.</small>
              </label>
              <label className="field">
                <span>Teléfono</span>
                <input
                  value={form.phone}
                  onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value.replace(/\D/g, '').slice(0, 11) }))}
                  required
                  inputMode="numeric"
                  minLength={10}
                  maxLength={11}
                  pattern="[0-9]{10,11}"
                  placeholder="Ej. 04141234567"
                />
                <small className="muted">Teléfono venezolano: 10 a 11 dígitos numéricos.</small>
              </label>
              <label className="field">
                <span>Notas (opcional)</span>
                <input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Observación" />
              </label>
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'Guardando...' : 'Registrar cliente'}
              </button>
            </form>
          </section>
        )}

        <section className="card" style={!isManager ? { gridColumn: '1 / -1' } : undefined}>
          <div className="card-header row-between">
            <div>
              <h2>Clientes registrados</h2>
              <p className="muted">{clients.length} cliente(s)</p>
            </div>
            <button className="btn btn-ghost" onClick={load} disabled={loading}>Actualizar</button>
          </div>

          {loading ? (
            <div className="muted">Cargando clientes...</div>
          ) : clients.length === 0 ? (
            <div className="empty">No hay clientes registrados.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Cédula</th>
                    <th>Teléfono</th>
                    <th>Registrado por</th>
                    <th>Fecha</th>
                    {isManager && <th></th>}
                  </tr>
                </thead>
                <tbody>
                  {clients.map((c) => (
                    <tr key={c.id}>
                      <td>{c.name}</td>
                      <td className="muted">{c.cedula || '-'}</td>
                      <td className="muted">{c.phone || '-'}</td>
                      <td className="muted">{c.createdBy?.name || '-'}</td>
                      <td className="muted">{formatDate(c.createdAt)}</td>
                      {isManager && (
                        <td className="td-actions">
                          <button className="btn btn-small btn-danger" onClick={() => onDelete(c)}>Eliminar</button>
                        </td>
                      )}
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
