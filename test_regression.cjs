const fs = require('fs');
const vm = require('vm');
const src = fs.readFileSync('frontend/src/pages/TicketsPage.jsx', 'utf8');
const body = src.slice(src.indexOf('function normalizeText'), src.indexOf('export default function'));
const sandbox = { console };
vm.createContext(sandbox);
vm.runInContext(body + '\nglobalThis.parseInvoicesText = parseInvoicesText;', sandbox);
const locations = ['Candelaria Express','Castellana','Candelaria','Florida','Maraplus Ciudad Ojeda','AV10','La Fuente','Coches','Mall','Bella Vista','Norte','Limpia','Las Rubio','Coromoto','Cumbres','Mercedes','Indiomara','Ruices','Los Leones'];

const single = `FACTURA DE VENTA\nFactura: 00012345\nFecha: 02/12/2026\nCliente: Juan Pérez\nCédula: V-12345678\nTeléfono: 04141234567\nSucursal: Castellana\n\nProducto: Arroz 1 kg\nTotal: Bs. 180,00`;

const five = `FACTURA DE VENTA\nFactura: 00012345\nFecha: 02/12/2026\nCliente: Juan Pérez\nCédula: V-12345678\nTeléfono: 04141234567\nSucursal: Castellana\n\nProducto: Arroz 1 kg\nTotal: Bs. 180,00\n\nMARAPLUS EXPRESS\nTicket Nº 00874521\nNombre del cliente: María González\nC.I.: 20345678\nCelular: 04245551234\nUbicación: Candelaria Express\n\nDetalle: Aceite 1 L\nTotal: Bs. 95,00\n\n================================\n        FACTURA COMERCIAL\n================================\nNº de factura: 00991234\nRazón social: Distribuidora Los Ángeles\nRIF: J-30456789\nWhatsApp: 04245559876\nSucursal: AV10\n\nDescripción              Total\nServicio de limpieza     Bs. 560\n================================\n\n#0004567\nFecha: 10/12/2026\nDocumento: 8765432\nTeléfono: 04165554321\nTienda: Florida\n\nDetalle: Pan dejamón\nTotal: Bs. 45,00\n\nFACTURA Nº 00778899\nFecha: 16/12/2026\nNombre: Ana María Rodríguez\nCédula: V-11223344\nTeléfono: 04245551234\nSucursal: Maraplus Ciudad Ojeda\n\nProducto: Harina 1 kg\nTotal: Bs. 320,00`;

for (const [label, text] of [['single', single], ['five', five]]) {
  const r = sandbox.parseInvoicesText(text, locations);
  console.log(label, 'count:', r.length, r.map((x) => x.ticketNumber).join(','));
}
