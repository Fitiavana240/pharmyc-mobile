import { useState } from 'react';
import { Alert } from 'react-native';
import { usePrinter } from '../context/PrinterContext';
import { factureService } from '../services/factureService';

// Interface identique à celle que vous aviez (à conserver)
export interface TicketData {
  pharmacie: {
    nom: string; adresse: string; telephone: string; email: string;
    nif: string; stat: string; devise: string;
  };
  facture: {
    code: string; numero: number; type: string; date: string;
    montant_ht: number; taux_tva: number; montant_tva: number;
    montant_ttc: number; montant_remise: number; notes: string;
  };
  client: { nom: string; telephone: string; };
  lignes: Array<{ produit_nom: string; quantite: number; prix_unitaire: number; total_ligne: number; }>;
  paiements: Array<{ moyen: string; montant: number; }>;
  caisse: { total_ttc: number; montant_paye: number; monnaie_rendue: number; moyen_principal: string; };
  vendeur: string;
}

function formatMontant(montant: number, devise: string): string {
  if (devise === 'MGA') return `${Math.round(montant).toLocaleString('fr-MG')} Ar`;
  return `${montant.toFixed(2)} ${devise}`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString('fr-FR', {
    day: '2-digit', month: '2-digit', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function buildTicketLines(data: TicketData, largeur: 58 | 80): string[] {
  const cols = largeur === 80 ? 48 : 32;
  const devise = data.pharmacie.devise || 'MGA';
  const fmt = (n: number) => formatMontant(n, devise);
  const divider = '─'.repeat(cols);
  const dividerDouble = '═'.repeat(cols);
  const center = (txt: string) => ' '.repeat(Math.max(0, Math.floor((cols - txt.length) / 2))) + txt;
  const lr = (l: string, r: string) => l + ' '.repeat(Math.max(1, cols - l.length - r.length)) + r;

  const lines: string[] = [];
  lines.push(center(data.pharmacie.nom.toUpperCase()));
  if (data.pharmacie.adresse) lines.push(center(data.pharmacie.adresse));
  if (data.pharmacie.telephone) lines.push(center(`Tél : ${data.pharmacie.telephone}`));
  if (data.pharmacie.nif) lines.push(center(`NIF : ${data.pharmacie.nif}`));
  lines.push(dividerDouble);
  lines.push(center(data.facture.type));
  lines.push(center(`N° ${data.facture.numero}`));
  lines.push(center(formatDate(data.facture.date)));
  lines.push(divider);
  lines.push(`Client : ${data.client.nom}`);
  if (data.client.telephone) lines.push(`Tél    : ${data.client.telephone}`);
  lines.push(divider);
  lines.push(lr('ARTICLE', 'TOTAL'));
  lines.push(divider);
  for (const ligne of data.lignes) {
    lines.push(ligne.produit_nom.substring(0, cols - 2));
    lines.push(lr(`  ${ligne.quantite} x ${fmt(ligne.prix_unitaire)}`, fmt(ligne.total_ligne)));
  }
  lines.push(divider);
  if (data.facture.montant_remise > 0) lines.push(lr('Remise', `- ${fmt(data.facture.montant_remise)}`));
  if (data.facture.taux_tva > 0) {
    lines.push(lr('HT', fmt(data.facture.montant_ht)));
    lines.push(lr(`TVA (${data.facture.taux_tva}%)`, fmt(data.facture.montant_tva)));
  }
  lines.push(dividerDouble);
  lines.push(lr('TOTAL TTC', fmt(data.caisse.total_ttc)));
  lines.push(dividerDouble);
  for (const p of data.paiements) lines.push(lr(p.moyen.toUpperCase(), fmt(p.montant)));
  if (data.caisse.monnaie_rendue > 0) lines.push(lr('MONNAIE RENDUE', fmt(data.caisse.monnaie_rendue)));
  lines.push(divider);
  if (data.facture.notes) lines.push(data.facture.notes);
  lines.push(center('Merci de votre confiance !'));
  if (data.vendeur) lines.push(center(`Vendeur : ${data.vendeur}`));
  lines.push('', '', '');
  return lines;
}

export function usePrintTicket() {
  const { config, isConfigured } = usePrinter();
  const [printing, setPrinting] = useState(false);

  const printFromFacture = async (factureId: number) => {
    await _print(() => factureService.getTicketData(factureId));
  };
  const printFromVente = async (venteId: number) => {
    await _print(() => factureService.getTicketDepuisVente(venteId));
  };

  const _print = async (fetcher: () => Promise<any>) => {
    if (!isConfigured) {
      Alert.alert('Imprimante non configurée', 'Configurez votre imprimante dans Mon Compte → Imprimante.');
      return;
    }

    setPrinting(true);
    try {
      const res = await fetcher();
      const data: TicketData = (res as any)?.data ?? res;
      const ticketText = buildTicketLines(data, config.paperWidth).join('\n');

      // ============================================================
      // 🔁 ZONE DE SIMULATION (remplace l'appel à l'imprimante)
      // ============================================================
      Alert.alert(
        '🧾 APERÇU TICKET (mode test)',
        ticketText.length > 500 ? ticketText.substring(0, 500) + '…' : ticketText,
        [
          { text: 'OK', onPress: () => console.log('Ticket complet :\n', ticketText) },
          { text: 'Copier', onPress: () => console.log(ticketText) }
        ]
      );
      // ============================================================
    } catch (err: any) {
      Alert.alert('Erreur', err?.message || 'Impossible de générer le ticket.');
    } finally {
      setPrinting(false);
    }
  };

  return { printing, printFromFacture, printFromVente };
}