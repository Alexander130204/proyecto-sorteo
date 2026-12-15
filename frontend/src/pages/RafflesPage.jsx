import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { formatDate, STATUS_LABELS } from '../utils';

export default function RafflesPage() {
  const [raffles, setRaffles] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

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

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Gestión</p>
          <h1>Sorteos</h1>
          <p className="muted">Consulta los sorteos disponibles y sus resultados.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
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
          <div className="empty">No hay sorteos registrados.</div>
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
      </section>
    </div>
  );
}
