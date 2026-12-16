import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { formatDate, STATUS_LABELS } from '../utils';

const cedulaFromWinner = (value) => {
  const m = String(value || '').match(/\((\d{7,8})\)\s*$/) || String(value || '').match(/\b(\d{7,8})\b/);
  return m ? m[1] : null;
};

const locationFromWinner = (winner, tickets) => {
  const savedLocation = String(winner || '').match(/\s\u00B7\s*(.+)$/)?.[1]?.trim();
  if (savedLocation) return savedLocation;
  const cedula = cedulaFromWinner(winner);
  return tickets.find((ticket) => (ticket.cedula || '').trim() === cedula)?.location?.trim() || '';
};

const hasTicketWinnerLabels = (winners) =>
  winners.length > 0 && winners.every((winner) =>
    /^\s*\d{1,50}\s*-\s*.+?\s+\(\d{7,8}\)(?:\s*·\s*.+)?\s*$/.test(winner)
  );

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
  const [selectedLocation, setSelectedLocation] = useState('');
  const [winnerCount, setWinnerCount] = useState('1');
  const [lastResults, setLastResults] = useState([]);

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

  const availableRaffles = useMemo(
    () => raffles.filter((r) => r.status !== 'drawn'),
    [raffles],
  );
  const selectedRaffles = useMemo(
    () => availableRaffles.filter((r) => selectedRaffleIds.includes(r.id)),
    [availableRaffles, selectedRaffleIds],
  );

  const drawnCedulas = useMemo(() => getDrawnCedulas(raffles), [raffles]);
  const locations = useMemo(
    () => Array.from(new Set(tickets.map((ticket) => ticket.location?.trim()).filter(Boolean)))
      .sort((a, b) => a.localeCompare(b, 'es')),
    [tickets],
  );

  const eligibleTickets = useMemo(() => {
    const map = new Map();
    for (const t of tickets) {
      const cedula = (t.cedula || '').trim();
      if (!cedula || drawnCedulas.has(cedula)) continue;
      if (selectedLocation && t.location?.trim() !== selectedLocation) continue;
      if (!map.has(cedula)) map.set(cedula, t);
    }
    return Array.from(map.values());
  }, [tickets, drawnCedulas, selectedLocation]);

  const parsedWinnerCount = Number(winnerCount);
  const winnerCountIsValid = Number.isSafeInteger(parsedWinnerCount) && parsedWinnerCount > 0;
  const requiredTicketCount = selectedRaffles.length * parsedWinnerCount;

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
    if (!winnerCountIsValid) {
      setError('Indica una cantidad válida de ganadores por sorteo.');
      return;
    }
    if (eligibleTickets.length < requiredTicketCount) {
      setError(
        `Solo hay ${eligibleTickets.length} ticket(s) disponible(s) y se necesitan ${requiredTicketCount} ` +
        `para ${selectedRaffles.length} sorteo(s) con ${parsedWinnerCount} ganador(es) cada uno.`
      );
      return;
    }

    const ok = window.confirm(
      `¿Realizar ${selectedRaffles.length} sorteo(s) aleatorio(s)?\n\n${selectedRaffles.map((r) => `- ${r.title}`).join('\n')}\n\n` +
      `Se seleccionarán ${parsedWinnerCount} ganador(es) por sorteo sin repetir personas.`
    );
    if (!ok) return;

    setSaving(true);
    try {
      const drawn = await api.drawMany(
        selectedRaffles.map((r) => r.id),
        selectedLocation || undefined,
        parsedWinnerCount,
      );
      const results = drawn.map((result) => ({
        raffleId: result.id,
        raffleTitle: result.title,
        winners: String(result.winnerName || '')
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        prize: getPrizeFromDescription(result.description),
        winnerFinalizedAt: result.winnerFinalizedAt,
      }));
      setLastResults(results);
      setNotice(`Se realizaron ${results.length} sorteo(s), con ${parsedWinnerCount} ganador(es) cada uno.`);
      await load();
    } catch (err) {
      setError(err.message || 'No se pudieron realizar los sorteos');
    } finally {
      setSaving(false);
    }
  };

  const onReroll = async (result) => {
    const ok = window.confirm(
      `¿Volver a sortear "${result.raffleTitle}"? El ganador o los ganadores actuales pueden volver a salir.`
    );
    if (!ok) return;

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const updated = await api.rerollRaffle(result.raffleId, selectedLocation || undefined);
      setLastResults((previous) => previous.map((item) => (
        item.raffleId === updated.id
          ? {
            ...item,
            raffleTitle: updated.title,
            winners: String(updated.winnerName || '').split(',').map((winner) => winner.trim()).filter(Boolean),
            prize: getPrizeFromDescription(updated.description),
          }
          : item
      )));
      setNotice(`Se volvió a sortear "${updated.title}".`);
      await load();
    } catch (err) {
      setError(err.message || 'No se pudo volver a sortear');
    } finally {
      setSaving(false);
    }
  };

  const onFinalizeWinners = async (result) => {
    const ok = window.confirm(
      `¿Confirmar los ganadores de "${result.raffleTitle}"? Se eliminarán los tickets ganadores de todo el sorteo, incluso si el filtro de ubicación oculta alguno, y ya no podrás volver a sortearlo.`
    );
    if (!ok) return;

    setSaving(true);
    setError('');
    setNotice('');
    try {
      const { raffle: finalizedRaffle, deletedTickets } = await api.finalizeRaffleWinners(result.raffleId);
      setLastResults((previous) => previous.map((item) => (
        item.raffleId === finalizedRaffle.id
          ? { ...item, winnerFinalizedAt: finalizedRaffle.winnerFinalizedAt }
          : item
      )));
      setNotice(
        `Ganadores de "${finalizedRaffle.title}" confirmados. Se eliminaron ${deletedTickets} ticket(s).`
      );
      await load();
    } catch (err) {
      setError(err.message || 'No se pudieron confirmar los ganadores');
    } finally {
      setSaving(false);
    }
  };

  const resultsForLocation = lastResults
    .map((result) => ({
      ...result,
      winners: result.winners.filter((winner) => !selectedLocation || locationFromWinner(winner, tickets) === selectedLocation),
    }))
    .filter((result) => result.winners.length > 0);

  const drawnRaffles = raffles
    .filter((raffle) => raffle.status === 'drawn')
    .map((raffle) => ({
      ...raffle,
      winners: String(raffle.winnerName || '')
        .split(',')
        .map((winner) => winner.trim())
        .filter((winner) => !selectedLocation || locationFromWinner(winner, tickets) === selectedLocation),
    }))
    .filter((raffle) => raffle.winners.length > 0);

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Administrador</p>
          <h1>Realizar sorteo</h1>
          <p className="muted">Crea sorteos abiertos, filtra los tickets por ubicación y elige cuántos ganadores tendrá cada sorteo.</p>
        </div>
        <button className="btn btn-ghost" onClick={load} disabled={loading || saving}>Actualizar</button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="grid-2">
        <section className="card">
          <div className="card-header">
            <h2>1. Crear sorteo</h2>
            <p className="muted">Cada sorteo se crea abierto y listo para realizarse.</p>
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

          <label className="field">
            <span>Filtrar tickets y ganadores por sucursal / ubicación</span>
            <select value={selectedLocation} onChange={(e) => setSelectedLocation(e.target.value)}>
              <option value="">Todas las ubicaciones</option>
              {locations.map((location) => <option key={location} value={location}>{location}</option>)}
            </select>
          </label>
          <p className="muted small-note">
            {eligibleTickets.length} ticket(s) elegible(s) en {selectedLocation || 'todas las ubicaciones'}.
          </p>

          <div className="divider" />

          <label className="field">
            <span>Ganadores por sorteo</span>
            <input
              type="number"
              min="1"
              step="1"
              value={winnerCount}
              onChange={(e) => setWinnerCount(e.target.value)}
              required
            />
          </label>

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
            <div><strong>Ganadores requeridos:</strong> {winnerCountIsValid ? requiredTicketCount : '-'}</div>
            <div className="muted">Cada sorteo tendrá la cantidad indicada. No se repiten personas en la tanda.</div>
          </div>

          <button
            className="btn btn-primary"
            onClick={onDrawSelected}
            disabled={saving || loading || selectedRaffles.length === 0 || !winnerCountIsValid || eligibleTickets.length < requiredTicketCount}
          >
            {saving ? 'Sorteando...' : 'Sortear seleccionados'}
          </button>
        </section>

        <section className="card">
          <div className="card-header">
            <h2>Ganadores del sorteo</h2>
            <p className="muted">Aquí se muestran los resultados de la última tanda de sorteos.</p>
          </div>

          {resultsForLocation.length > 0 ? (
            <div className="winners-list">
              {resultsForLocation.map((result) => (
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
                    <div className="actions-row">
                      {!result.winnerFinalizedAt && (
                        <>
                          <button className="btn btn-small" onClick={() => onReroll(result)} disabled={saving || loading}>
                            Volver a sortear
                          </button>
                          {hasTicketWinnerLabels(result.winners) && (
                            <button className="btn btn-small btn-danger" onClick={() => onFinalizeWinners(result)} disabled={saving || loading}>
                              Confirmar ganadores y eliminar tickets
                            </button>
                          )}
                        </>
                      )}
                      {result.winnerFinalizedAt && <span className="muted">Ganadores confirmados · Tickets eliminados</span>}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : lastResults.length > 0 ? (
            <div className="empty">No hay ganadores en {selectedLocation}.</div>
          ) : (
            <div className="empty">Aún no se ha realizado una tanda de sorteos en esta vista.</div>
          )}
        </section>
      </div>

      {drawnRaffles.length > 0 ? (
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
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {drawnRaffles.map((r) => {
                  const prizeText = getPrizeFromDescription(r.description) || '-';
                  return (
                    <tr key={r.id}>
                      <td>{r.title}</td>
                      <td><strong>{r.winners.join(', ')}</strong></td>
                      <td>{prizeText}</td>
                      <td className="muted">{formatDate(r.drawnAt)}</td>
                      <td className="td-actions">
                        {r.winnerFinalizedAt ? (
                          <span className="muted">Confirmado · tickets eliminados</span>
                        ) : (
                          <div className="actions-row">
                            <button
                              className="btn btn-small"
                              onClick={() => onReroll({ raffleId: r.id, raffleTitle: r.title })}
                              disabled={saving || loading}
                            >
                              Volver a sortear
                            </button>
                            {hasTicketWinnerLabels(r.winners) && (
                              <button
                                className="btn btn-small btn-danger"
                                onClick={() => onFinalizeWinners({
                                  raffleId: r.id,
                                  raffleTitle: r.title,
                                })}
                                disabled={saving || loading}
                              >
                                Confirmar y eliminar tickets
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : selectedLocation && (
        <section className="card" style={{ marginTop: 22 }}>
          <div className="empty">No hay ganadores registrados en {selectedLocation}.</div>
        </section>
      )}
    </div>
  );
}
