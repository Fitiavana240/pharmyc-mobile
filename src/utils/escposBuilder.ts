// src/utils/escposBuilder.ts
export function buildTicketData(
  vente: any,
  details: any[],
  pharmacieNom: string = 'PHARMACIE',
  pharmacieAdresse: string = '',
  pharmacieTel: string = ''
): string {
  const lines: string[] = [];
  const ESC = '\x1B';
  const GS = '\x1D';

  lines.push(ESC + '@');             // initialisation

  // En-tête centré
  lines.push(ESC + 'a' + '\x01');    // centrer
  lines.push(ESC + '!' + '\x10');    // double hauteur
  lines.push(pharmacieNom);
  lines.push(ESC + '!' + '\x00');    // normal
  if (pharmacieAdresse) lines.push(pharmacieAdresse);
  if (pharmacieTel) lines.push('Tél : ' + pharmacieTel);
  lines.push('--------------------------------');

  // Infos vente
  lines.push(ESC + 'a' + '\x00');    // aligner à gauche
  const date = new Date(vente.date_vente).toLocaleString('fr-FR');
  lines.push(`Date   : ${date}`);
  lines.push(`Vente N° : ${vente.code}`);
  if (vente.client_nom) lines.push(`Client  : ${vente.client_nom}`);
  lines.push('--------------------------------');

  // Articles
  lines.push(ESC + 'E' + '\x01');    // gras
  lines.push('Produit          Qté   P.U   Total');
  lines.push(ESC + 'E' + '\x00');

  details.forEach((d: any) => {
    const name = (d.produit_nom || 'Produit').padEnd(16).substring(0, 16);
    const qty = String(d.quantite).padStart(4);
    const pu = formatPrice(d.prix_unitaire).padStart(6);
    const total = formatPrice(d.total_ligne).padStart(8);
    lines.push(`${name} ${qty} ${pu} ${total}`);
  });

  lines.push('--------------------------------');

  // Totaux
  lines.push(ESC + 'E' + '\x01');
  lines.push(`TOTAL TTC         ${formatPrice(vente.total)}`.padStart(32));
  lines.push(ESC + 'E' + '\x00');
  const paye = vente.montant_paye || 0;
  const reste = vente.reste_a_payer || 0;
  if (reste > 0) {
    lines.push(`Payé  : ${formatPrice(paye)}`);
    lines.push(`Reste : ${formatPrice(reste)}`);
  }
  lines.push('--------------------------------');

  // Pied
  lines.push(ESC + 'a' + '\x01');
  lines.push('Merci de votre visite !');
  lines.push(GS + 'V' + '\x00');     // coupe partielle

  return lines.join('\n');
}

function formatPrice(val: number): string {
  return val.toLocaleString('fr-FR', { minimumFractionDigits: 0 }); // pour MGA (sans décimales)
}