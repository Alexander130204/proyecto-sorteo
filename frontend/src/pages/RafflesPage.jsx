import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDate, STATUS_LABELS } from '../utils';

const emptyForm = { title: '', description: '' };

export default function RafflesPage() {
  const { isManager } = useAuth();
  const [raffles, setRaffles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listRaffles();
      setRaffles(data);
    } catch (err) {
      setError(err.message || 'Error al cargar sorteos');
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
      await api.createRaffle({
        title: form.title.trim(),
        description: form.description.trim() || undefined,
      });
      setForm(emptyForm);
      setNotice('Sorteo creado.');
      await load();
    } catch (err) {
      setError(err.message || 'No se pudo crear el sorteo');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Gestión</p>
          <h1>Sorteos</h1>
          <p className="muted">Crea sorteos, gestiona participantes y realiza el ganador.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <h2>Nuevo sorteo</h2>
            <p className="muted">Disponible para gerentes y administradores.</p>
          </div>
          <form className="form" onSubmit={onCreate}>
            <label className="field">
              <span>Título</span>
              <input
                value={form.title}
                onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                placeholder="Ej. Sorteo aniversario"
                minLength={3}
                required
              />
            </label>
            <label className="field">
              <span>Descripción (opcional)</span>
              <textarea
                value={form.description}
                onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                placeholder="Detalles del sorteo" disabled
                rows={3}
              />
            </label>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? 'Creando...' : 'Crear sorteo'}
            </button>
          </form>
        </section>

        <section className="card">
          <div className="card-header row-between">
            <div>
              <h2>Listado</h2>
              <p className="muted">{raffles.length} sorteo(s)</p>
            </div>
            <button className="btn btn-ghost" onClick={load} disabled={loading}>Actualizar</button>
          </div>

          {loading ? (
            <div className="muted">Cargando sorteos...</div>
          ) : raffles.length === 0 ? (
            <div className="empty">No hay sorteos todavía. Crea el primero.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Título</th>
                    <th>Estado</th>
                    <th>Participantes</th>
                    <th>Ganador</th>
                    <th>Creado</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {raffles.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <div className="td-title">{r.title}</div>
                        {r.description && <div className="td-sub">{r.description}</div>}
                      </td>
                      <td>
                        <span className={`status-pill status-${r.status}`}>
                          {STATUS_LABELS[r.status] || r.status}
                        </span>
                      </td>
                      <td>{r.participants?.length ?? 0}</td>
                      <td>{r.winnerName || <span className="muted">-</span>}</td>
                      <td className="muted">{formatDate(r.createdAt)}</td>
                      <td className="td-actions">
                        <Link className="btn btn-small" to={`/raffles/${r.id}`}>Ver</Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {!isManager && (
            <p className="muted small-note">Nota: solo el gerente puede realizar el sorteo o eliminarlo.</p>
          )}
        </section>
      </div>
    </div>
  );
}
