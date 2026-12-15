import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { formatDate, STATUS_LABELS } from '../utils';

const winnerLabel = (t) => `${t.ticketNumber} - ${t.customerName} (${t.cedula})`;

const cedulaFromWinner = (value) => {
  const m = String(value || '').match(/\((\d{7,8})\)\s*$/) || String(value || '').match(/\b(\d{7,8})\b/);
  return m ? m[1] : null;
};

const getDrawnCedulas = (raffles) => {
  const set = new Set();
  for (const r of raffles) {
    if (r.status !== 'drawn' || !r.winnerName) continue;
    for (const w of String(r.winnerName).split(',')) {
      const c = cedulaFromWinner(w.trim());
      if (c) set.add(c);
    }
  }
  return set;
};

const getPrizeFromDescription = (description) => {
  const line = String(description || '')
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l.toLowerCase().startsWith('premio:'));
  return line ? line.replace(/^premio:\s*/i, '') : '';
};

export default function AdminDrawPage() {
  const [raffles, setRaffles] = useState([]);
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);

  const [selectedRaffleIds, setSelectedRaffleIds] = useState([]);
  const [lastResults, setLastResults] = useState([]);

  // crear sorteos
  const [newTitle, setNewTitle] = useState('');
  const [newDesc, setNewDesc] = useState('');

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const [rafflesData, ticketsData] = await Promise.all([api.listRaffles(), api.listTickets()]);
      setRaffles(rafflesData);
      setTickets(ticketsData);
      setSelectedRaffleIds((prev) => {
        const valid = prev.filter((id) => rafflesData.some((r) => r.id === id && r.status !== 'drawn'));
        if (valid.length > 0) return valid;
        return rafflesData.filter((r) => r.status !== 'drawn').slice(0, 1).map((r) => r.id);
      });
    } catch (err) {
      setError(err.message || 'No se pudieron cargar los datos');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { load(); }, []);

  const availableRaffles = useMemo(() => raffles.filter((r) => r.status !== 'drawn'), [raffles]);
  const selectedRaffles = useMemo(
    () => availableRaffles.filter((r) => selectedRaffleIds.includes(r.id)),
    [availableRaffles, selectedRaffleIds],
  );

  const drawnCedulas = useMemo(() => getDrawnCedulas(raffles), [raffles]);

  const eligibleTickets = useMemo(() => {
    const map = new Map();
    for (const t of tickets) {
      const cedula = (t.cedula || '').trim();
      if (!cedula || drawnCedulas.has(cedula)) continue;
      if (!map.has(cedula)) map.set(cedula, t);
    }
    return Array.from(map.values());
  }, [tickets, drawnCedulas]);

  const toggleRaffle = (id) => {
    setSelectedRaffleIds((prev) => (
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    ));
  };

  const onCreateRaffle = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const created = await api.createRaffle({ title: newTitle.trim(), description: newDesc.trim() || undefined });
      await api.updateRaffle(created.id, { status: 'open' });
      setNewTitle('');
      setNewDesc('');
      setNotice(`Sorteo "${created.title}" creado y disponible.`);
      await load();
      setSelectedRaffleIds((prev) => Array.from(new Set([...prev, created.id])));
    } catch (err) {
      setError(err.message || 'No se pudo crear el sorteo');
    } finally {
      setSaving(false);
    }
  };

  const onDrawSelected = async () => {
    setError('');
    setNotice('');
    setLastResults([]);

    if (selectedRaffles.length === 0) {
      setError('Selecciona al menos un sorteo para sortear.');
      return;
    }
    if (eligibleTickets.length < selectedRaffles.length) {
      setError(
        `Solo hay ${eligibleTickets.length} ticket(s) disponible(s) y seleccionaste ${selectedRaffles.length} sorteo(s). ` +
        `No se pueden realizar más sorteos que tickets disponibles (un ganador por sorteo).`
      );
      return;
    }

    const ok = window.confirm(
      `¿Realizar ${selectedRaffles.length} sorteo(s) aleatorio(s)?\n\n${selectedRaffles.map((r) => `- ${r.title}`).join('\n')}\n\n` +
      `Se seleccionará 1 ganador por sorteo sin repetir personas.`
    );
    if (!ok) return;

    setSaving(true);
    try {
      const drawn = await api.drawMany(selectedRaffles.map((r) => r.id));
      const results = drawn.map((result) => ({
        raffleId: result.id,
        raffleTitle: result.title,
        winners: String(result.winnerName || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        prize: getPrizeFromDescription(result.description),
      }));
      setLastResults(results);
      setNotice(`Se realizaron ${results.length} sorteo(s) aleatorio(s).`);
      await load();
    } catch (err) {
      setError(err.message || 'No se pudieron realizar los sorteos');
    } finally {
      setSaving(false);
    }
  };

  const drawnRaffles = raffles.filter((r) => r.status === 'drawn');

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Administrador</p>
          <h1>Realizar sorteo</h1>
          <p className="muted">Crea varios sorteos, elige cuáles se realizan y el sistema selecciona 1 ganador aleatorio por sorteo sin repetir personas.</p>
        </div>
        <button className="btn btn-ghost" onClick={load} disabled={loading || saving}>Actualizar</button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <h2>1. Crear sorteos</h2>
            <p className="muted">Crea los sorteos que quieras realizar después.</p>
          </div>
          <form className="form" onSubmit={onCreateRaffle}>
            <label className="field">
              <span>Título del sorteo</span>
              <input value={newTitle} onChange={(e) => setNewTitle(e.target.value)} placeholder="Ej. Sorteo de facturas" required minLength={3} />
            </label>
            <label className="field">
              <span>Descripción (opcional)</span>
              <input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} placeholder="Detalle del sorteo" />
            </label>
            <button className="btn btn-primary" type="submit" disabled={saving}>
              {saving ? 'Creando...' : 'Crear sorteo'}
            </button>
          </form>

          <div className="divider" />

          <div className="card-header">
            <h2>2. Elegir sorteos a sortear</h2>
            <p className="muted">Puedes seleccionar varios a la vez.</p>
          </div>

          {availableRaffles.length === 0 ? (
            <div className="empty">No hay sorteos disponibles. Crea uno arriba.</div>
          ) : (
            <div className="raffle-pick-list">
              {availableRaffles.map((r) => {
                const checked = selectedRaffleIds.includes(r.id);
                return (
                  <label key={r.id} className={`participant-item selectable ${checked ? 'selected' : ''}`}>
                    <div className="participant-name">
                      <input type="checkbox" checked={checked} onChange={() => toggleRaffle(r.id)} />
                      <span>
                        <strong>{r.title}</strong>
                        <span className="muted"> · {STATUS_LABELS[r.status] || r.status}</span>
                      </span>
                    </div>
                  </label>
                );
              })}
            </div>
          )}

          <div className="raffle-summary">
            <div><strong>Sorteos seleccionados:</strong> {selectedRaffles.length}</div>
            <div><strong>Tickets disponibles:</strong> {eligibleTickets.length}</div>
            <div className="muted">Un ganador por sorteo. No se repiten ganadores de sorteos anteriores ni dentro de esta tanda.</div>
          </div>

          <button
            className="btn btn-primary"
            onClick={onDrawSelected}
            disabled={saving || loading || selectedRaffles.length === 0 || eligibleTickets.length === 0}
          >
            {saving ? 'Sorteando...' : 'Sortear seleccionados'}
          </button>
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Ganadores del sorteo</h2>
            <p className="muted">Aquí se muestran los resultados de la última tanda de sorteos.</p>
          </div>

          {lastResults.length > 0 ? (
            <div className="winners-list">
              {lastResults.map((result) => (
                <div key={result.raffleId} className="winner-result-item">
                  <div className="winner-result-body">
                    <div className="winner-result-name">{result.raffleTitle}</div>
                    {result.prize && <div className="muted">Premio: <strong>{result.prize}</strong></div>}
                    {result.winners.map((w, i) => (
                      <div key={`${w}-${i}`} className="raffle-winner-line">
                        <span className="winner-result-pos">{i + 1}</span>
                        <span><strong>{w}</strong> <span className="winner-tag">Ganador</span></span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="empty">Aún no se ha realizado una tanda de sorteos en esta vista.</div>
          )}
        </section>
      </div>

      {drawnRaffles.length > 0 && (
        <section className="card" style={{ marginTop: 22 }}>
          <div className="card-header">
            <h2>Historial de sorteos realizados</h2>
            <p className="muted">Ganadores guardados por sorteo.</p>
          </div>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  <th>Sorteo</th>
                  <th>Ganador(es)</th>
                  <th>Premio</th>
                  <th>Fecha</th>
                </tr>
              </thead>
              <tbody>
                {drawnRaffles.map((r) => {
                  const prizeText = getPrizeFromDescription(r.description) || '-';
                  return (
                    <tr key={r.id}>
                      <td>{r.title}</td>
                      <td><strong>{r.winnerName || '-'}</strong></td>
                      <td>{prizeText}</td>
                      <td className="muted">{formatDate(r.drawnAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
