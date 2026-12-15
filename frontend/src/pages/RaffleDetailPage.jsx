import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDate, STATUS_LABELS } from '../utils';

export default function RaffleDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isAdmin = user?.role === 'admin';

  const [raffle, setRaffle] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const [editTitle, setEditTitle] = useState('');
  const [editDescription, setEditDescription] = useState('');
  const [participantName, setParticipantName] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getRaffle(id);
      setRaffle(data);
      setEditTitle(data.title || '');
      setEditDescription(data.description || '');
    } catch (err) {
      setError(err.message || 'No se pudo cargar el sorteo');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  const canManageParticipants = isAdmin && raffle?.status === 'open';

  const statusActions = useMemo(() => {
    if (!raffle || !isAdmin) return [];
    const s = raffle.status;
    const actions = [];
    if (s === 'draft') actions.push({ label: 'Abrir sorteo', status: 'open' });
    if (s === 'open') actions.push({ label: 'Cerrar sorteo', status: 'closed' });
    if (s === 'closed') actions.push({ label: 'Reabrir sorteo', status: 'open' });
    return actions;
  }, [raffle, isAdmin]);

  const run = async (fn, successMsg) => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await fn();
      if (successMsg) setNotice(successMsg);
      await load();
    } catch (err) {
      setError(err.message || 'Ocurrió un error');
    } finally {
      setBusy(false);
    }
  };

  const onSave = async (e) => {
    e.preventDefault();
    await run(
      () => api.updateRaffle(id, { title: editTitle.trim(), description: editDescription.trim() || null }),
      'Sorteo actualizado.',
    );
  };

  const onChangeStatus = async (status) => {
    await run(() => api.updateRaffle(id, { status }), `Estado cambiado a "${STATUS_LABELS[status]}".`);
  };

  const onAddParticipant = async (e) => {
    e.preventDefault();
    const name = participantName.trim();
    if (!name) return;
    await run(() => api.addParticipant(id, name), 'Participante agregado.');
    setParticipantName('');
  };

  const onRemoveParticipant = async (name) => {
    await run(() => api.removeParticipant(id, name), 'Participante eliminado.');
  };

  const onDelete = async () => {
    const ok = window.confirm('¿Eliminar este sorteo? Esta acción no se puede deshacer.');
    if (!ok) return;
    setBusy(true);
    setError('');
    try {
      await api.deleteRaffle(id);
      navigate('/');
    } catch (err) {
      setError(err.message || 'No se pudo eliminar el sorteo');
      setBusy(false);
    }
  };

  if (loading) return <div className="page"><div className="muted">Cargando sorteo...</div></div>;
  if (error && !raffle) {
    return (
      <div className="page">
        <div className="alert alert-error">{error}</div>
        <Link className="btn" to="/">Volver</Link>
      </div>
    );
  }
  if (!raffle) return null;

  return (
    <div className="page">
      <div className="page-header row-between">
        <div>
          <p className="eyebrow"><Link className="link" to="/">Sorteos</Link> / Detalle</p>
          <h1>{raffle.title}</h1>
          <div className="meta-row">
            <span className={`status-pill status-${raffle.status}`}>{STATUS_LABELS[raffle.status] || raffle.status}</span>
            <span className="muted">Creado: {formatDate(raffle.createdAt)}</span>
            {raffle.createdBy?.name && <span className="muted">Por: {raffle.createdBy.name}</span>}
          </div>
        </div>
        <div className="header-actions">
          <button className="btn btn-ghost" onClick={load} disabled={busy}>Actualizar</button>
          {isAdmin && (
            <button className="btn btn-danger" onClick={onDelete} disabled={busy}>Eliminar</button>
          )}
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      {raffle.status === 'drawn' && (
        <div className="winner-banner card">
          <div className="winner-label">Ganador</div>
          <div className="winner-name">{raffle.winnerName}</div>
          <div className="muted">Sorteo realizado el {formatDate(raffle.drawnAt)}</div>
        </div>
      )}

      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <h2>Detalles</h2>
            <p className="muted">Edita la información básica del sorteo.</p>
          </div>
          {isAdmin ? (
            <>
              <form className="form" onSubmit={onSave}>
                <label className="field">
                  <span>Título</span>
                  <input value={editTitle} onChange={(e) => setEditTitle(e.target.value)} minLength={3} required disabled={raffle.status === 'drawn'} />
                </label>
                <label className="field">
                  <span>Descripción</span>
                  <textarea value={editDescription} onChange={(e) => setEditDescription(e.target.value)} rows={4} disabled={raffle.status === 'drawn'} />
                </label>
                <button className="btn btn-primary" type="submit" disabled={busy || raffle.status === 'drawn'}>
                  Guardar cambios
                </button>
              </form>

              <div className="divider" />
              <div className="card-header">
                <h3>Estado</h3>
                <p className="muted">Controla el ciclo de vida del sorteo.</p>
              </div>
              <div className="actions-row">
                {statusActions.length === 0 && <span className="muted">No hay cambios de estado disponibles.</span>}
                {statusActions.map((a) => (
                  <button key={a.status} className="btn" disabled={busy} onClick={() => onChangeStatus(a.status)}>
                    {a.label}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <div className="form">
              <div className="field">
                <span>Título</span>
                <p>{raffle.title}</p>
              </div>
              <div className="field">
                <span>Descripción</span>
                <p>{raffle.description || 'Sin descripción.'}</p>
              </div>
              <div className="field">
                <span>Estado</span>
                <p>{STATUS_LABELS[raffle.status] || raffle.status}</p>
              </div>
            </div>
          )}
        </section>

        <section className="card">
          <div className="card-header row-between">
            <div>
              <h2>Participantes</h2>
              <p className="muted">{raffle.participants?.length || 0} participante(s)</p>
            </div>
          </div>

          {isAdmin && <form className="form inline-form" onSubmit={onAddParticipant}>
            <label className="field" style={{ flex: 1 }}>
              <span>Nombre / identificador</span>
              <input
                value={participantName}
                onChange={(e) => setParticipantName(e.target.value)}
                placeholder="Ej. Juan Pérez"
                disabled={!canManageParticipants || busy}
              />
            </label>
            <button className="btn btn-primary" type="submit" disabled={!canManageParticipants || busy || !participantName.trim()}>
              Agregar
            </button>
          </form>}
          {isAdmin && !canManageParticipants && raffle.status !== 'drawn' && (
            <p className="muted small-note">Abre el sorteo para agregar o quitar participantes.</p>
          )}

          <div className="participants-list">
            {(raffle.participants || []).length === 0 ? (
              <div className="empty">Sin participantes aún.</div>
            ) : (
              (raffle.participants || []).map((p, idx) => (
                <div className="participant-item" key={`${p}-${idx}`}>
                  <div className="participant-name">
                    <span className="participant-index">{idx + 1}</span>
                    <span>{p}</span>
                    {raffle.winnerName === p && <span className="winner-tag">Ganador</span>}
                  </div>
                  {isAdmin && <button
                    className="btn btn-small btn-ghost"
                    onClick={() => onRemoveParticipant(p)}
                    disabled={!canManageParticipants || busy}
                    title={canManageParticipants ? 'Quitar' : 'Solo disponible cuando el sorteo está abierto'}
                  >
                    Quitar
                  </button>}
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
