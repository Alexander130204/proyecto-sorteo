import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../api/client';
import { formatDate, STATUS_LABELS } from '../utils';

function BarChart({ data }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  return (
    <div className="simple-chart">
      {data.map((d) => (
        <div key={d.label} className="simple-chart-row">
          <div className="simple-chart-label">{d.label}</div>
          <div className="simple-chart-track">
            <div className="simple-chart-bar" style={{ width: `${(d.value / max) * 100}%`, background: d.color || 'var(--primary)' }}>
              <span className="simple-chart-value">{d.value}</span>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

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

  useEffect(() => { load(); }, []);

  const stats = useMemo(() => {
    const total = raffles.length;
    const drawn = raffles.filter((r) => r.status === 'drawn').length;
    const open = raffles.filter((r) => r.status === 'open').length;
    const closed = raffles.filter((r) => r.status === 'closed').length;
    const winners = raffles.filter((r) => r.status === 'drawn' && r.winnerName).length;
    return { total, drawn, open, closed, winners };
  }, [raffles]);

  const chartData = [
    { label: 'Abiertos', value: stats.open, color: '#22a06a' },
    { label: 'Cerrados', value: stats.closed, color: '#d39a1f' },
    { label: 'Realizados', value: stats.drawn, color: '#3b82f6' },
  ];

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Gestión</p>
          <h1>Sorteos</h1>
          <p className="muted">Consulta los sorteos disponibles, sus resultados y el resumen general.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      <section className="card" style={{ marginBottom: 22 }}>
        <div className="card-header row-between">
          <div>
            <h2>Resumen de sorteos</h2>
            <p className="muted">Gráfica general (visible para gerentes y administradores).</p>
          </div>
          <button className="btn btn-ghost" onClick={load} disabled={loading}>Actualizar</button>
        </div>
        <div className="stats-grid">
          <div className="stat-box"><div className="stat-value">{stats.total}</div><div className="stat-label">Total</div></div>
          <div className="stat-box"><div className="stat-value">{stats.open}</div><div className="stat-label">Abiertos</div></div>
          <div className="stat-box"><div className="stat-value">{stats.drawn}</div><div className="stat-label">Realizados</div></div>
          <div className="stat-box"><div className="stat-value">{stats.winners}</div><div className="stat-label">Con ganador</div></div>
        </div>
        <BarChart data={chartData} />
      </section>

      <section className="card">
        <div className="card-header row-between">
          <div>
            <h2>Listado</h2>
            <p className="muted">{raffles.length} sorteo(s)</p>
          </div>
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
