import { useEffect, useMemo, useState } from 'react';
import { api } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { formatDate } from '../utils';
import { LOCATIONS } from '../constants';

const emptyForm = { ticketNumber: '', customerName: '', cedula: '', phone: '', location: '', notes: '' };

const normalizeTicketValue = (value) => String(value || '').trim().toLowerCase();
const ticketKey = (ticket) =>
  `${normalizeTicketValue(ticket.ticketNumber)}\u0000${normalizeTicketValue(ticket.location)}`;

function normalizeText(text) {
  return String(text || '')
    .replace(/\r/g, '\n')
    .replace(/[\t]+/g, ' ')
    .replace(/[ ]{2,}/g, ' ')
    .trim();
}

function parseInvoiceText(raw, knownLocations = []) {
  const text = normalizeText(raw);
  const lines = text.split(/\n+/).map((l) => l.trim()).filter(Boolean);
  const joined = lines.join(' | ');

  const pick = (patterns) => {
    for (const re of patterns) {
      const m = joined.match(re) || text.match(re);
      if (m && m[1]) return String(m[1]).trim();
    }
    return '';
  };

  let ticketNumber = pick([
    /(?:factura|ticket|recibo|n[°ºo.]*(?:ro)?(?:\s*de\s*(?:factura|ticket))?|#)\s*[:#-]?\s*([0-9]{1,50})/i,
  ]);
  if (!ticketNumber) {
    const nums = joined.match(/\b\d{4,50}\b/g) || [];
    ticketNumber = nums[0] || '';
  }

  let cedula = pick([
    /(?:c[ée]dula|c\.?i\.?|rif|documento)\s*[:#-]?\s*[VvJjEePpGg]?[-.\s]*([0-9]{7,8})/i,
    /\b[VvJjEe][- ]?([0-9]{7,8})\b/,
  ]);
  if (!cedula) {
    const m = joined.match(/\b(\d{7,8})\b/);
    cedula = m ? m[1] : '';
  }

  let phone = pick([
    /(?:tel[ée]fono|telf|celular|whatsapp|contacto)\s*[:#-]?\s*([+]?\d[\d\s-]{9,14}\d)/i,
  ]);
  if (!phone) {
    const m = joined.replace(/[^\d+]/g, ' ').match(/\b(0?4\d{9}|0?2\d{9}|\+?58\d{10})\b/);
    phone = m ? m[1] : '';
  }
  phone = (phone || '').replace(/\D/g, '').slice(0, 11);

  let customerName = pick([
    /(?:nombre(?:\s+del\s+cliente)?|cliente|raz[óo]n\s+social)\s*[:#-]\s*([A-Za-zÁÉÍÓÚÜÑáéíóúüñ' ]{2,150})/i,
  ]);
  if (!customerName) {
    const nameLine = lines.find((l) =>
      /^[A-Za-zÁÉÍÓÚÜÑáéíóúüñ' ]{5,150}$/.test(l) &&
      !/factura|ticket|cedula|cédula|telefono|teléfono|total|monto|fecha|direccion|dirección|sucursal|ubicacion|ubicación/i.test(l)
    );
    customerName = nameLine || '';
  }
  customerName = customerName
    .replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ' ]/g, ' ')
    .replace(/\s{2,}/g, ' ')
    .trim()
    .slice(0, 150);

  let location = '';
  const lower = text.toLowerCase();
  for (const loc of knownLocations) {
    if (lower.includes(String(loc).toLowerCase())) { location = loc; break; }
  }
  if (!location) {
    location = pick([/(?:sucursal|ubicaci[óo]n|tienda)\s*[:#-]\s*([A-Za-zÁÉÍÓÚÜÑáéíóúüñ0-9 .'-]{2,80})/i]);
    location = String(location || '').replace(/\s{2,}/g, ' ').trim().slice(0, 120);
  }

  return { ticketNumber, customerName, cedula, phone, location };
}

const INVOICE_MARKER_RE = /(?:factura|ticket|recibo|invoice)[^\d\n]{0,30}\d{1,50}|n[°ºo.]*\s+de\s+(?:factura|ticket)[^\d\n]{0,10}\d{1,50}|#[^\d\n]{0,5}\d{1,50}/gi;

function splitInvoiceBlocks(raw) {
  const text = normalizeText(raw);
  const matches = [];
  for (const m of text.matchAll(INVOICE_MARKER_RE)) {
    matches.push({ index: m.index, end: m.index + m[0].length });
  }
  if (matches.length === 0) return [text].filter(Boolean);

  matches.sort((a, b) => a.index - b.index);
  const starts = [];
  let lastEnd = -1;
  for (const m of matches) {
    if (m.index >= lastEnd) {
      starts.push(m.index);
      lastEnd = m.end;
    }
  }
  if (starts.length === 0) return [text].filter(Boolean);

  return starts.map((start, i) => {
    const end = i + 1 < starts.length ? starts[i + 1] : text.length;
    return text.slice(start, end).trim();
  });
}

function normalizeHeader(value) {
  return String(value || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]/g, '');
}

function resolveLocation(raw, knownLocations = []) {
  const value = String(raw || '').trim();
  if (!value) return '';
  const norm = normalizeHeader(value);
  if (!norm) return '';
  for (const loc of knownLocations) {
    const n = normalizeHeader(loc);
    if (n && norm === n) return loc;
  }
  const aliases = {
    av10: 'AV10', bellavista: 'Bella Vista', lalimpia: 'Limpia', limpia: 'Limpia',
    rubio: 'Las Rubio', lasrubio: 'Las Rubio', fuente: 'La Fuente', lafuente: 'La Fuente',
    mallsanfrancisco: 'Mall', mall: 'Mall', mallcentro: 'Mall', ojeda: 'Maraplus Ciudad Ojeda',
    maraplusciudadojeda: 'Maraplus Ciudad Ojeda', lacastellana: 'Castellana', castellana: 'Castellana',
    losruices: 'Ruices', ruices: 'Ruices', intersalud: 'Intersalud', laestrella: 'La Estrella',
    supersalud: 'Supersalud', candelariaexpress: 'Candelaria Express', candelaria: 'Candelaria',
    florida: 'Florida', norte: 'Norte', mercedes: 'Mercedes', coromoto: 'Coromoto',
    cumbres: 'Cumbres', losleones: 'Los Leones', coches: 'Coches', indiomara: 'Indiomara',
  };
  if (aliases[norm]) {
    const mapped = aliases[norm];
    const found = knownLocations.find((l) => normalizeHeader(l) === normalizeHeader(mapped));
    return found || mapped;
  }
  let best = '';
  for (const loc of knownLocations) {
    const n = normalizeHeader(loc);
    if (n && (norm.includes(n) || n.includes(norm))) {
      if (!best || n.length > normalizeHeader(best).length) best = loc;
    }
  }
  return best || value.slice(0, 120);
}

function parseDelimitedInvoices(raw, knownLocations = []) {
  const lines = String(raw || '').replace(/\r/g, '\n').split('\n').map((l) => l.trimEnd()).filter((l) => l.trim().length > 0);
  if (lines.length < 2) return null;
  const first = lines[0].replace(/^\uFEFF/, '');
  const delim = ['\t', ';', '|', ','].find((d) => first.includes(d));
  if (!delim) return null;
  const split = (line) => line.replace(/^\uFEFF/, '').split(delim).map((c) => String(c || '').trim());
  const headers = split(first).map(normalizeHeader);
  const idx = (names) => headers.findIndex((h) => names.includes(h));
  const iTicket = idx(['factura','ticket','nrofactura','numerofactura','numeroticket','nroticket','nro','numero','no','nofactura','recibo','nrodefactura']);
  const iName = idx(['nombre','nombredelcliente','cliente','nombrecliente','razonsocial','nombres','nombreyapellido']);
  const iCedula = idx(['cedula','ceduladeidentidad','ci','rif','documento','cedulaidentidad','cedularif']);
  const iPhone = idx(['telefono','telf','celular','whatsapp','contacto','tlf','telefonocelular']);
  const iLoc = idx(['farmacia','sucursal','ubicacion','tienda','local','sede']);
  const iNotes = idx(['nota','notas','observacion','observaciones']);
  const headerHits = [iTicket,iName,iCedula,iPhone,iLoc].filter((i)=>i>=0).length;
  if (headerHits < 2 || (iTicket < 0 && iName < 0)) return null;
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = split(lines[i]);
    if (cols.every((c) => !c)) continue;
    const ticketNumber = (iTicket >= 0 ? (cols[iTicket] || '') : '').replace(/\D/g, '').slice(0, 50);
    const customerName = (iName >= 0 ? (cols[iName] || '') : '').replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ ]/g, ' ').replace(/\s{2,}/g, ' ').trim().slice(0, 150);
    const cedula = (iCedula >= 0 ? (cols[iCedula] || '') : '').replace(/\D/g, '').slice(0, 8);
    const phoneRaw = (iPhone >= 0 ? (cols[iPhone] || '') : '').replace(/\D/g, '');
    const phone = phoneRaw.length === 10 ? ('0' + phoneRaw).slice(0, 11) : phoneRaw.slice(0, 11);
    const location = resolveLocation(iLoc >= 0 ? (cols[iLoc] || '') : '', knownLocations);
    if (!ticketNumber && !customerName && !cedula && !phone && !location) continue;
    rows.push({ ticketNumber, customerName, cedula, phone, location, notes: iNotes >= 0 ? (cols[iNotes] || '').trim() : '' });
  }
  return rows.length ? rows : null;
}

function parseInvoicesText(raw, knownLocations = []) {
  const delimited = parseDelimitedInvoices(raw, knownLocations);
  if (delimited) return delimited;
  return splitInvoiceBlocks(raw).map((block) => parseInvoiceText(block, knownLocations));
}

export default function TicketsPage() {
  const { isManager, isAdmin, user } = useAuth();
  const canManageTickets = isManager || isAdmin;
  const [tickets, setTickets] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [form, setForm] = useState({ ...emptyForm, location: user?.location || '' });
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState(null); // { current, total }
  const [invoiceText, setInvoiceText] = useState('');
  const [parsingNote, setParsingNote] = useState('');
  const [autoSaveOnLoad, setAutoSaveOnLoad] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [selectedIds, setSelectedIds] = useState(() => new Set());
  const [deleting, setDeleting] = useState(false);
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

  const parsedBatch = useMemo(() => parseInvoicesText(invoiceText, locations), [invoiceText, locations]);
  const parsedPreview = parsedBatch[0] || {};
  const selectedTickets = tickets.filter((t) => selectedIds.has(t.id));
  const allSelected = tickets.length > 0 && selectedTickets.length === tickets.length;

  const toggleSelect = (id) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const toggleSelectAll = () => {
    setSelectedIds(allSelected ? new Set() : new Set(tickets.map((t) => t.id)));
  };

  const buildPayloadFromParsed = (parsed) => ({
    ticketNumber: (parsed.ticketNumber || '').trim(),
    customerName: (parsed.customerName || '').trim(),
    cedula: (parsed.cedula || '').trim(),
    phone: (parsed.phone || '').trim(),
    location: (parsed.location || form.location || user?.location || '').trim(),
    notes: (form.notes || '').trim() || undefined,
  });

  const missingRequired = (payload) => {
    const missing = [];
    if (!payload.ticketNumber) missing.push('número de ticket/factura');
    if (!payload.customerName) missing.push('nombre');
    if (!/^\d{7,8}$/.test(payload.cedula || '')) missing.push('cédula (7-8 dígitos)');
    if (!/^\d{10,11}$/.test(payload.phone || '')) missing.push('teléfono (10-11 dígitos)');
    if (!payload.location) missing.push('ubicación');
    return missing;
  };

  const applyParsedToForm = (parsed) => {
    setForm((f) => ({
      ...f,
      ticketNumber: parsed.ticketNumber || f.ticketNumber,
      customerName: parsed.customerName || f.customerName,
      cedula: parsed.cedula || f.cedula,
      phone: parsed.phone || f.phone,
      location: parsed.location || f.location || user?.location || '',
    }));
  };

  const detectedLabels = (parsed) => [
    parsed.ticketNumber ? 'ticket' : null,
    parsed.customerName ? 'nombre' : null,
    parsed.cedula ? 'cédula' : null,
    parsed.phone ? 'teléfono' : null,
    parsed.location ? 'ubicación' : null,
  ].filter(Boolean);

  const onAutofill = () => {
    const first = parsedBatch[0] || {};
    const hasAny = first.ticketNumber || first.customerName || first.cedula || first.phone || first.location;
    if (!hasAny) {
      setParsingNote('No se detectaron datos. Revisa el texto o completa el formulario manualmente.');
      return first;
    }
    applyParsedToForm(first);
    const found = detectedLabels(first);
    const suffix = parsedBatch.length > 1
      ? ` Se detectaron ${parsedBatch.length} factura(s)/ticket(s); usa "Guardar" para registrarlos todos.`
      : '';
    setParsingNote(found.length ? `Datos detectados: ${found.join(', ')}. Revisa antes de guardar.${suffix}` : 'No se detectaron datos.');
    return first;
  };

  const saveBatch = async (parsedList) => {
    const items = parsedList.map((parsed) => ({ payload: buildPayloadFromParsed(parsed) }));
    items.forEach((item) => { item.missing = missingRequired(item.payload); });
    const seenTicketKeys = new Set(tickets.map(ticketKey));
    const duplicates = [];
    items.forEach((item) => {
      if (item.missing.length > 0) return;
      const key = ticketKey(item.payload);
      if (seenTicketKeys.has(key)) {
        item.duplicate = true;
        duplicates.push(item);
      } else {
        seenTicketKeys.add(key);
      }
    });
    const valid = items.filter((item) => item.missing.length === 0 && !item.duplicate);
    const invalid = items.filter((item) => item.missing.length > 0);

    if (valid.length === 0) {
      if (items.length > 0) applyParsedToForm(items[0].payload);
      if (duplicates.length > 0) {
        setError(`No se guardaron las facturas repetidas en la misma sucursal: ${duplicates.map(({ payload }) => payload.ticketNumber).join(', ')}.`);
        setParsingNote('Revisa los números repetidos antes de guardar.');
      } else {
        setError('');
        setParsingNote(
          items.length > 1
            ? `No se pudo guardar: faltan datos en ${invalid.length} factura(s). Completa el formulario manualmente.`
            : `Faltan datos para guardar automáticamente: ${invalid[0]?.missing.join(', ') || 'datos incompletos'}. Completa el formulario y guarda manualmente.`
        );
      }
      return false;
    }

    setSaving(true);
    setSaveProgress({ current: 0, total: valid.length });
    setError('');
    setNotice('');
    const saved = [];
    const failed = duplicates.map(({ payload }) =>
      `${payload.ticketNumber}: ya existe en la sucursal ${payload.location}`
    );
    for (let i = 0; i < valid.length; i++) {
      const { payload } = valid[i];
      setSaveProgress({ current: i + 1, total: valid.length });
      try {
        await api.createTicket(payload);
        saved.push(payload.ticketNumber);
      } catch (err) {
        failed.push(`${payload.ticketNumber}: ${err.message || 'error al registrar'}`);
      }
    }
    setSaving(false);
    setSaveProgress(null);

    const allSaved = saved.length === items.length;
    if (saved.length > 0) {
      setNotice(
        items.length > 1
          ? `${saved.length} de ${items.length} ticket(s)/factura(s) registrados: ${saved.join(', ')}.`
          : `Ticket/factura ${saved[0]} registrado automáticamente.`
      );
    }
    if (allSaved) {
      setForm({ ...emptyForm, location: user?.location || '' });
      setInvoiceText('');
      setParsingNote('');
    } else {
      const problems = [];
      if (invalid.length > 0) problems.push(`${invalid.length} con datos incompletos (${invalid[0].missing.join(', ')})`);
      if (failed.length > 0) problems.push(`${failed.length} con error: ${failed.join('; ')}`);
      setError(`No se guardaron todos: ${problems.join('. ')}.`);
      if (invalid.length > 0) applyParsedToForm(invalid[0].payload);
      setParsingNote('Revisa los datos marcados, completa lo que falta y vuelve a guardar.');
    }
    await load();
    return allSaved;
  };

  const onAutofillAndSave = async () => {
    const hasAny = parsedBatch.some((p) => p.ticketNumber || p.customerName || p.cedula || p.phone || p.location);
    if (!hasAny) {
      setParsingNote('No se detectaron datos para guardar. Revisa el texto.');
      return;
    }
    if (parsedBatch[0]) applyParsedToForm(parsedBatch[0]);
    await saveBatch(parsedBatch);
  };

  const processInvoiceFile = async (file, { autoSave = autoSaveOnLoad } = {}) => {
    if (!file) return;
    setError('');
    setNotice('');
    try {
      const text = await file.text();
      setInvoiceText(text);
      const batch = parseInvoicesText(text, locations);
      const hasAny = batch.some((p) => p.ticketNumber || p.customerName || p.cedula || p.phone || p.location);
      if (batch[0]) applyParsedToForm(batch[0]);

      if (!hasAny) {
        setParsingNote(`Archivo cargado: ${file.name}. No se detectaron datos para autocompletar.`);
        return;
      }

      if (autoSave) {
        setParsingNote(
          batch.length > 1
            ? `Archivo cargado: ${file.name}. Se detectaron ${batch.length} factura(s)/ticket(s). Guardando todas...`
            : `Archivo cargado: ${file.name}. Guardando automáticamente...`
        );
        await saveBatch(batch);
      } else {
        const found = detectedLabels(batch[0] || {});
        setParsingNote(
          batch.length > 1
            ? `Archivo cargado: ${file.name}. Se detectaron ${batch.length} factura(s)/ticket(s): ${batch.map((p, i) => p.ticketNumber || `#${i + 1}`).join(', ')}. Presiona "Guardar" para registrarlas todas.`
            : `Archivo cargado: ${file.name}. Datos detectados: ${found.join(', ')}.`
        );
      }
    } catch {
      setParsingNote('No se pudo leer el archivo. Pega el texto de la factura manualmente.');
    }
  };

  const onInvoiceFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await processInvoiceFile(file);
    e.target.value = '';
  };

  const onDragOverInvoice = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!saving) setIsDragging(true);
  };

  const onDragLeaveInvoice = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragging(false);
  };

  const onDropInvoice = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (saving) return;
    const file = e.dataTransfer?.files?.[0];
    if (!file) return;
    await processInvoiceFile(file);
  };

  const onCreate = async (e) => {
    e.preventDefault();
    const payload = {
      ticketNumber: form.ticketNumber.trim(),
      customerName: form.customerName.trim(),
      cedula: form.cedula.trim(),
      phone: form.phone.trim(),
      location: form.location?.trim(),
      notes: form.notes.trim() || undefined,
    };
    if (tickets.some((ticket) => ticketKey(ticket) === ticketKey(payload))) {
      setError('Ya existe un ticket/factura con ese número en esta sucursal.');
      return;
    }

    setSaving(true);
    setSaveProgress({ current: 1, total: 1 });
    setError('');
    setNotice('');
    try {
      await api.createTicket(payload);
      setForm({ ...emptyForm, location: user?.location || '' });
      setInvoiceText('');
      setParsingNote('');
      setNotice('Ticket/factura registrado.');
      await load();
    } catch (err) {
      setError(err.message || 'No se pudo registrar el ticket');
    } finally {
      setSaving(false);
      setSaveProgress(null);
    }
  };

  const onDelete = async (t) => {
    const ok = window.confirm(`¿Eliminar el ticket/factura "${t.ticketNumber}"?`);
    if (!ok) return;
    setError('');
    try {
      await api.deleteTicket(t.id);
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(t.id);
        return next;
      });
      await load();
    } catch (err) {
      setError(err.message || 'No se pudo eliminar');
    }
  };

  const onDeleteSelected = async () => {
    const chosen = tickets.filter((t) => selectedIds.has(t.id));
    if (chosen.length === 0) return;
    const ok = window.confirm(`¿Eliminar ${chosen.length} ticket(s)/factura(s) seleccionado(s)?`);
    if (!ok) return;
    setError('');
    setNotice('');
    setDeleting(true);
    try {
      for (const t of chosen) {
        await api.deleteTicket(t.id);
      }
      setSelectedIds(new Set());
      setNotice(`${chosen.length} ticket(s)/factura(s) eliminado(s).`);
    } catch (err) {
      setError(err.message || 'No se pudieron eliminar los tickets seleccionados');
    } finally {
      setDeleting(false);
      await load();
    }
  };

  return (
    <div className="page">
      <div className="page-header">
        <div>
          <p className="eyebrow">Registro</p>
          <h1>Tickets / Facturas</h1>
          <p className="muted">Gerentes y administradores pueden registrar tickets (facturas) con los datos del cliente. Los administradores también los usan para elegir ganadores.</p>
        </div>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {notice && <div className="alert alert-success">{notice}</div>}

      <div className="grid-2">
        {canManageTickets && (
          <section className="card">
            <div className="card-header">
              <h2>Registrar ticket</h2>
              <p className="muted">Ingresa la factura/ticket y los datos del cliente.</p>
            </div>

            <div className="form" style={{ marginBottom: 18 }}>
              <label className="field">
                <span>Autocompletar desde factura (texto)</span>
                <div
                  className={`dropzone ${isDragging ? 'dragover' : ''} ${saving ? 'disabled' : ''}`}
                  onDragEnter={onDragOverInvoice}
                  onDragOver={onDragOverInvoice}
                  onDragLeave={onDragLeaveInvoice}
                  onDrop={onDropInvoice}
                >
                  <textarea
                    value={invoiceText}
                    onChange={(e) => setInvoiceText(e.target.value)}
                    rows={5}
                    placeholder={'Pega aquí el texto de la factura...\nEj:\nFactura: 00012345\nCliente: Juan Pérez\nCédula: V-12345678\nTeléfono: 04141234567\nSucursal: Candelaria'}
                  />
                  {isDragging && (
                    <div className="dropzone-hint dropzone-hint-overlay" aria-hidden="true">
                      <strong>Suelta el archivo para cargarlo</strong>
                    </div>
                  )}
                </div>
                <small className="muted">Pega una o varias facturas/tickets, o carga un archivo de texto. El sistema detecta cada factura y las guarda todas juntas.</small>
              </label>

              <div className="autofill-toolbar">
                <label className="autofill-check">
                  <input
                    type="checkbox"
                    checked={autoSaveOnLoad}
                    onChange={(e) => setAutoSaveOnLoad(e.target.checked)}
                  />
                  <span>Guardar todas automáticamente al cargar TXT</span>
                </label>

                <div className="autofill-actions">
                  <button type="button" className="autofill-btn" onClick={onAutofill} disabled={!invoiceText.trim() || saving}>
                    Autocompletar
                  </button>
                  <button type="button" className={`autofill-btn autofill-btn-primary${saving ? ' btn-loading' : ''}`} onClick={onAutofillAndSave} disabled={!invoiceText.trim() || saving}>
                    {saving && <span className="spinner spinner-sm" aria-hidden="true" />}
                    {saving
                      ? (saveProgress && saveProgress.total > 1
                        ? `Guardando ${saveProgress.current}/${saveProgress.total}...`
                        : 'Guardando...')
                      : parsedBatch.length > 1 ? `Guardar ${parsedBatch.length}` : 'Guardar'}
                  </button>
                  <label className="autofill-btn autofill-btn-file" title="Cargar archivo TXT">
                    <svg viewBox="0 0 24 24" aria-hidden="true" className="autofill-icon">
                      <path d="M12 16V4m0 0L8 8m4-4 4 4M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3" />
                    </svg>
                    <input type="file" accept=".txt,.csv,.json,.xml,.html,text/plain,text/*" onChange={onInvoiceFile} style={{ display: 'none' }} />
                  </label>
                </div>
              </div>

              {invoiceText.trim() && (
                <small className="muted">
                  {parsedBatch.length > 1 ? (
                    `Se detectaron ${parsedBatch.length} factura(s)/ticket(s): ${parsedBatch.map((p, i) => p.ticketNumber || `#${i + 1}`).join(', ')}.`
                  ) : (
                    `Vista previa detectada: ${[
                      parsedPreview.ticketNumber ? `Ticket ${parsedPreview.ticketNumber}` : null,
                      parsedPreview.customerName ? `Cliente ${parsedPreview.customerName}` : null,
                      parsedPreview.cedula ? `Cédula ${parsedPreview.cedula}` : null,
                      parsedPreview.phone ? `Teléfono ${parsedPreview.phone}` : null,
                      parsedPreview.location ? `Ubicación ${parsedPreview.location}` : null,
                    ].filter(Boolean).join(' · ') || 'sin datos detectados'}`
                  )}
                </small>
              )}

              {saving && (
                <div className="saving-indicator" role="status" aria-live="polite">
                  <span className="spinner" aria-hidden="true" />
                  <span>
                    {saveProgress && saveProgress.total > 1
                      ? `Subiendo tickets a la base de datos (${saveProgress.current} de ${saveProgress.total})...`
                      : 'Subiendo ticket a la base de datos...'}
                  </span>
                </div>
              )}

              {parsingNote && <div className="alert" style={{ marginBottom: 0, background: '#f5f8ff', borderColor: '#dbe6fb', color: '#35507a' }}>{parsingNote}</div>}
            </div>

            <div className="divider" />

            <form className="form" onSubmit={onCreate}>
              <label className="field">
                <span>Nº de ticket / factura</span>
                <input
                  value={form.ticketNumber}
                  onChange={(e) => setForm((f) => ({ ...f, ticketNumber: e.target.value.replace(/\D/g, '').slice(0, 50) }))}
                  required
                  inputMode="numeric"
                  minLength={1}
                  maxLength={50}
                  pattern="[0-9]{1,50}"
                  placeholder="Solo números. Ej: 000123"
                />
                <small className="muted">El número de ticket/factura debe contener solo dígitos (máximo 50).</small>
              </label>
              <label className="field">
                <span>Nombre del cliente</span>
                <input
                  value={form.customerName}
                  onChange={(e) => setForm((f) => ({ ...f, customerName: e.target.value.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ' ]/g, '').slice(0, 150) }))}
                  required
                  minLength={2}
                  maxLength={150}
                  title="Solo se permiten letras y espacios"
                  placeholder="Nombre y apellido"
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
              <button className={`btn btn-primary${saving ? ' btn-loading' : ''}`} type="submit" disabled={saving}>
                {saving && <span className="spinner spinner-sm" aria-hidden="true" />}
                {saving
                  ? (saveProgress && saveProgress.total > 1
                    ? `Guardando ${saveProgress.current}/${saveProgress.total}...`
                    : 'Guardando...')
                  : 'Registrar ticket'}
              </button>
            </form>
          </section>
        )}

        <section className="card" style={!canManageTickets ? { gridColumn: '1 / -1' } : undefined}>
          <div className="card-header row-between">
            <div>
              <h2>Tickets registrados</h2>
              <p className="muted">{tickets.length} ticket(s)</p>
            </div>
            <div className="table-actions">
              {canManageTickets && selectedTickets.length > 0 && (
                <button className="btn btn-small btn-danger" onClick={onDeleteSelected} disabled={deleting}>
                  {deleting ? 'Eliminando...' : `Eliminar seleccionados (${selectedTickets.length})`}
                </button>
              )}
              <button className="btn btn-ghost" onClick={load} disabled={loading}>Actualizar</button>
            </div>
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
                    {canManageTickets && (
                      <th style={{ width: 36 }}>
                        <input type="checkbox" checked={allSelected} onChange={toggleSelectAll} aria-label="Seleccionar todos los tickets" disabled={tickets.length === 0} />
                      </th>
                    )}
                    <th>Ticket / Factura</th>
                    <th>Cliente</th>
                    <th>Cédula</th>
                    <th>Teléfono</th>
                    <th>Ubicación</th>
                    <th>Registrado por</th>
                    <th>Fecha</th>
                    {canManageTickets && <th></th>}
                  </tr>
                </thead>
                <tbody>
                  {tickets.map((t) => (
                    <tr key={t.id} className={selectedIds.has(t.id) ? 'row-selected' : ''}>
                      {canManageTickets && (
                        <td>
                          <input type="checkbox" checked={selectedIds.has(t.id)} onChange={() => toggleSelect(t.id)} aria-label={`Seleccionar ticket ${t.ticketNumber}`} />
                        </td>
                      )}
                      <td><strong>{t.ticketNumber}</strong></td>
                      <td>{t.customerName}</td>
                      <td className="muted">{t.cedula || '-'}</td>
                      <td className="muted">{t.phone || '-'}</td>
                      <td className="muted">{t.location || '-'}</td>
                      <td className="muted">{t.createdBy?.name || '-'}</td>
                      <td className="muted">{formatDate(t.createdAt)}</td>
                      {canManageTickets && (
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
