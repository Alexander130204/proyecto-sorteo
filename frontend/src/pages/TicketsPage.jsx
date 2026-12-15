import { useEffect, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils';
import { LOCATIONS } from '../constants';

const emptyForm = { ticketNumber: '', customerName: '', cedula: '', phone: '', location: '', notes: '' };

export default function TicketsPage() {
  const { isManager, user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({ ...emptyForm, location: user?.location || '' });
  const [saving, setSaving] = useState(false);
  const locations = Array.from(new Set([...LOCATIONS, user?.location].filter(Boolean)));

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.listTickets();
      setTickets(data);
    } catch (err) {
      setError(err.message || 'No se pudieron cargar los tickets');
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
      await api.createTicket({
        ticketNumber: form.ticketNumber.trim(),
        customerName: form.customerName.trim(),
        cedula: form.cedula.trim(),
        phone: form.phone.trim(),
        location: form.location.trim(),
        notes: form.notes.trim() || undefined,
      });
      setForm({ ...emptyForm, location: user?.location || '' });
      setNotice('Ticket/factura registrado.');
      await load();
    } catch (err) {
      setError(err.message || 'No se pudo registrar el ticket');
    } finally {
      setSaving(false);
    }
  };

  const onDelete = async (t) => {
    const ok = window.confirm(`¿Eliminar el ticket/factura "${t.ticketNumber}"?`);
    if (!ok) return;
    setError('');
    try {
      await api.deleteTicket(t.id);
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
          <h1>Tickets / Facturas</h1>
          <p className="muted">Los gerentes registran los tickets (facturas) con los datos del cliente. Los administradores los usan para elegir ganadores.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="grid-2">
        {isManager && (
          <section className="card">
            <div className="card-header">
              <h2>Registrar ticket</h2>
              <p className="muted">Ingresa la factura/ticket y los datos del cliente.</p>
            </div>
            <form className="form" onSubmit={onCreate}>
              <label className="field">
                <span>N° de ticket / factura</span>
                <input
                  value={form.ticketNumber}
                  onChange={(e) => setForm((f) => ({ ...f, ticketNumber: e.target.value.replace(/\D/g, '').slice(0, 50) }))}
                  required
                  inputMode="numeric"
                  minLength={1}
                  maxLength={50}
                  pattern="[0-9]{1,50}"
                  placeholder="Solo números, Ej. 000123"
                />
                <small className="muted">El número de ticket/factura debe contener solo dígitos (máximo 50).</small>
              </label>
              <label className="field">
                <span>Nombre del cliente</span>
                <input
                  value={form.customerName}
                  onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value.replace(/[^\p{L} ]/gu, '').slice(0, 150) }))}
                  required
                  minLength={2}
                  maxLength={150}
                  title="Solo se permiten letras y espacios"
                  placeholder="Nombre del cliente"
                />
                <small className="muted">Solo letras y espacios (sin números ni caracteres especiales).</small>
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
                <span>Sucursal / ubicación</span>
                <select
                  value={form.location}
                  onChange={(e) => setForm((f) => ({ ...f, location: e.target.value }))}
                  required
                >
                  <option value="">Selecciona una ubicación...</option>
                  {locations.map((location) => (
                    <option key={location} value={location}>{location}</option>
                  ))}
                </select>
                <small className="muted">Se propone la ubicación asignada a tu cuenta; puedes cambiarla para este ticket.</small>
              </label>
              <label className="field">
                <span>Notas (opcional)</span>
                <input value={form.notes} onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))} placeholder="Observación" />
              </label>
              <button className="btn btn-primary" type="submit" disabled={saving}>
                {saving ? 'Guardando...' : 'Registrar ticket'}
              </button>
            </form>
          </section>
        )}

        <section className="card" style={!isManager ? { gridColumn: '1 / -1' } : undefined}>
          <div className="card-header row-between">
            <div>
              <h2>Tickets registrados</h2>
              <p className="muted">{tickets.length} ticket(s)</p>
            </div>
            <button className="btn btn-ghost" onClick={load} disabled={loading}>Actualizar</button>
          </div>

          {loading ? (
            <div className="muted">Cargando tickets...</div>
          ) : tickets.length === 0 ? (
            <div className="empty">No hay tickets registrados.</div>
          ) : (
            <div className="table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Ticket / Factura</th>
                    <th>Cliente</th>
                    <th>Cédula</th>
                    <th>Teléfono</th>
                    <th>Ubicación</th>
                    <th>Registrado por</th>
                    <th>Fecha</th>
                    {isManager && <th></th>}
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((t) => (
                    <tr key={t.id}>
                      <td><strong>{t.ticketNumber}</strong></td>
                      <td>{t.customerName}</td>
                      <td className="muted">{t.cedula || '-'}</td>
                      <td className="muted">{t.phone || '-'}</td>
                      <td className="muted">{t.location || '-'}</td>
                      <td className="muted">{t.createdBy?.name || '-'}</td>
                      <td className="muted">{formatDate(t.createdAt)}</td>
                      {isManager && (
                        <td className="td-actions">
                          <button className="btn btn-small btn-danger" onClick={() => onDelete(t)}>Eliminar</button>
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
