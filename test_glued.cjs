const fs = require('fs');
const vm = require('vm');
const src = fs.readFileSync('frontend/src/pages/TicketsPage.jsx', 'utf8');
const body = src.slice(src.indexOf('function normalizeText'), src.indexOf('export default function'));
const sandbox = { console };
vm.createContext(sandbox);
vm.runInContext(body + '\nglobalThis.parseInvoicesText = parseInvoicesText;\nglobalThis.splitInvoiceBlocks = splitInvoiceBlocks;', sandbox);

const locations = ['Candelaria Express','Castellana','Candelaria','Florida','Maraplus Ciudad Ojeda','AV10','La Fuente','Coches','Mall','Bella Vista','Norte','Limpia','Las Rubio','Coromoto','Cumbres','Mercedes','Indiomara','Ruices','Los Leones'];

// Exact text the user pasted, with blocks glued together (no blank lines between them)
const text = `Factura: 00110011
Cliente: Pedro Ramírez
Cédula: V-23456789
Teléfono: 04161234567
Sucursal: Los LeonesTicket Nº 00110012
Nombre del cliente: Lucía Fernández
C.I.: 34567890
Celular: 04245551111
Ubicación: RuicesNº de factura: 00110013
Razón social: Comercial El Progreso
RIF: J-45678901
WhatsApp: 04245552222
Sucursal: Cumbres#00110014
Nombre: Teresa Navas
Documento: 5678901
Teléfono: 04165553333
Tienda: IndiomaraFACTURA Nº 00110015
Nombre: Andrés Ortega
Cédula: V-6789012
Teléfono: 04245554444
Sucursal: Las RubioRecibo Nº 00110016
Cliente: Carmen Díaz
Cédula: V-78901234
Teléfono: 04161234568
Sucursal: CoromotoFactura: 00110017
Cliente: José Antonio Ríos
C.I.: 89012345
Celular: 04245556666
Ubicación: Bella VistaTicket: 00110018
Nombre del cliente: Rosa Medina
Documento: 9012345
Teléfono: 04165557777
Sucursal: LimpiaNº de ticket 00110019
Cliente: Miguel Ángel Torres
Cédula: V-11223345
WhatsApp: 04245558888
Ubicación: CochesFactura Nº 00110020
Razón social: Servicios Maraplus
RIF: G-22334455
Teléfono: 04165559999
Sucursal: Mall`;

const blocks = sandbox.splitInvoiceBlocks(text);
console.log('blocks:', blocks.length);
blocks.forEach((b, i) => console.log('BLOCK', i + 1, JSON.stringify(b.slice(0, 60))));
const result = sandbox.parseInvoicesText(text, locations);
console.log('count:', result.length);
result.forEach((r, i) => console.log(i + 1, JSON.stringify(r)));
