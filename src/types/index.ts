// src/types/index.ts — Pharmy-C v4.3

export interface User {
  id:                 number;
  uuid?:              string;
  nom:                string;
  email:              string;
  telephone?:         string;
  role:               string;
  pharmacie_id?:      number | null;
  est_actif:          boolean;
  confirmation_email: boolean;
}

export interface Menu {
  id:         number;
  name:       string;
  path:       string;
  icon?:      string;
  order?:     number;
  is_active?: boolean;
  children?:  Menu[];
}

export interface Pharmacie {
  id:             number;
  code:           string;
  nom:            string;
  email:          string;
  nif?:           string;
  stat?:          string;
  adresse?:       string;
  telephone?:     string;
  logo?:          string;
  devise?:        string;
  date_creation?: string;
  owner_user_id?: number;
}

export interface Produit {
  id:                   number;
  code:                 string;
  nom:                  string;
  description?:         string;
  prix_vente:           number;
  prix_gros?:           number;
  prix_plaquette?:      number;   // hybrid_property backend
  prix_piece?:          number;   // hybrid_property backend
  // FIX #1 : prix_achat ajouté — propagé depuis LigneBonCommande à la réception
  prix_achat?:          number;
  stock_boite:          number;
  quantite_par_boite:   number;
  pieces_par_plaquette: number;
  stock_total_piece:    number;
  date_expiration?:     string;
  seuil_alerte:         number;
  categorie?:           string;
  image_url?:           string;
  id_pharmacie:         number;
  is_deleted:           boolean;
}

export interface Client {
  id:             number;
  code:           string;
  nom:            string;
  email?:         string;
  telephone?:     string;
  adresse?:       string;
  date_creation?: string;
  id_pharmacie?:  number;
}

export interface ItemCommande {
  id_produit:         number;
  quantite_boite:     number;
  quantite_plaquette: number;
  quantite_piece:     number;
  prix_unitaire?:     number;
}

export interface DetailVente {
  id:            number;
  id_produit:    number;
  quantite:      number;
  prix_unitaire: number;
  total_ligne:   number;
  produit_nom?:  string;
  prix_boite?:       number;
  prix_plaquette?:   number;
  prix_piece?:       number;
}

export interface Paiement {
  id:            number;
  id_vente:      number;
  montant:       number;
  moyen:         string;
  date_paiement: string;
}

export interface Vente {
  id:              number;
  code:            string;
  id_pharmacie:    number;
  id_client?:      number;
  id_utilisateur?: number;
  client_nom?:     string;
  date_vente:      string;
  total:           number;
  montant_paye:    number;
  reste_a_payer:   number;
  moyen_paiement?: string;
  statut:          string;
  is_deleted:      boolean;
  details?:        DetailVente[];
  paiements?:      Paiement[];
}

export interface Notification {
  id:           number;
  id_pharmacie: number;
  id_produit?:  number;
  id_vente?:    number;
  type_notif:   string;
  titre?:       string;
  message:      string;
  priorite?:    number;
  destinataire?: string;
  lu:           boolean;
  date_notif:   string;
}

export interface Historique {
  id:              number;
  id_utilisateur?: number;
  id_pharmacie:    number;
  action:          string;
  entity_type:     string;
  entity_id?:      number;
  old_value?:      string;
  new_value?:      string;
  date_action:     string;
}

export interface Role {
  id:           number;
  name:         string;
  description?: string;
}

export interface Employe {
  id:                 number;
  uuid:               string;
  nom:                string;
  email:              string;
  telephone?:         string;
  id_role?:           number;
  role_name?:         string;
  id_pharmacie?:      number;
  est_actif:          boolean;
  confirmation_email: boolean;
}

// FIX #3 : interface pour la création d'entrée (avec prix d'achat)
export interface EntreeStockCreate {
  id_produit:           number;
  quantite:             number;
  type_entree?:         string;
  fournisseur?:         string;
  id_fournisseur?:      number;  
  date_entree?:         string;
  prix_achat_unitaire?: number;   // finance v4.3
  montant_achat?:       number;   // finance v4.3
  notes?:               string;
  
}

// FIX #2 : champs financiers ajoutés
export interface EntreeStock {
  id:                   number;
  id_produit:           number;
  quantite:             number;
  type_entree:          string;
  
  fournisseur?:         string;
  date_entree:          string;
  produit_nom?:         string;
  // finance v4.3
  prix_achat_unitaire?: number;
  montant_achat?:       number;
  bc_code?:             string;
  fournisseur_nom?:     string;
  fournisseur_id?:      number;
  bc_id?:               number;
  has_prix?:            boolean;
  id_fournisseur?: number;

}

export interface SortieStock {
  id:           number;
  id_produit:   number;
  quantite:     number;
  motif:        string;
  date_sortie:  string;
  produit_nom?: string;
}

export interface Fournisseur {
  id:                   number;
  code:                 string;
  nom:                  string;
  email?:               string;
  telephone?:           string;
  adresse?:             string;
  contact_nom?:         string;
  nif?:                 string;
  conditions_paiement?: string;
  delai_livraison?:     number;
  actif:                boolean;
  notes?:               string;
  id_pharmacie:         number;
  created_at?:          string;   // AJOUTÉ
  updated_at?:          string; 
}


export interface PrixFournisseurItem {
  id_produit: number;
  produit_nom: string;
  prix_ht: number;
  prix_min_ht?: number;
  prix_max_ht?: number;
  nb_commandes: number;
  derniere_commande?: string;
}


export interface LigneBonCommande {
  id:                 number;
  id_produit:         number;
  quantite_commandee: number;
  quantite_recue:     number;
  prix_unitaire_ht:   number;
  total_ligne_ht:     number;
  produit_nom?:       string;
}

export interface BonCommande {
  id:                     number;
  code:                   string;
  id_pharmacie:           number;
  id_fournisseur:         number;
  fournisseur_nom?:       string;
  date_commande:          string;
  date_livraison_prevue?: string;
  date_livraison_reelle?: string;
  statut:                 string;
  total_ht:               number;
  total_ttc:              number;
  taux_tva:               number;
  notes?:                 string;
  lignes:                 LigneBonCommande[];
}

export interface LigneOrdonnance {
  id:                 number;
  id_produit?:        number;
  medicament_nom:     string;
  dosage?:            string;
  posologie?:         string;
  quantite_prescrite: number;
  quantite_dispensee: number;
  dispensee:          boolean;
}

export interface Ordonnance {
  id:                  number;
  code:                string;
  id_pharmacie:        number;
  id_client?:          number;
  id_vente?:           number;
  medecin_nom?:        string;
  medecin_telephone?:  string;
  specialite?:         string;
  patient_nom?:        string;
  patient_age?:        number;
  statut:              string;
  date_prescription:   string;
  date_expiration?:    string;
  date_dispensation?:  string;
  image_url?:          string;
  notes?:              string;
  lignes:              LigneOrdonnance[];
  created_at?:         string;
}

export interface LigneRetour {
  id:            number;
  id_produit:    number;
  quantite:      number;
  prix_unitaire: number;
  total_ligne:   number;
  etat_produit:  string;
  produit_nom?:  string;
}

export interface Retour {
  id:                  number;
  code:                string;
  id_pharmacie:        number;
  id_vente?:           number;
  id_client?:          number;
  motif:               string;
  type_retour:         string;
  statut:              string;
  montant_total:       number;
  montant_rembourse:   number;
  moyen_remboursement?: string;  // FIX #4
  restock_effectue:    boolean;
  notes?:              string;   // FIX #4
  date_retour:         string;
  date_traitement?:    string;
  lignes:              LigneRetour[];
}

export interface Facture {
  id:             number;
  code:           string;
  id_pharmacie:   number;
  id_vente?:      number;
  id_client?:     number;
  id_retour?:     number;
  type_facture:   string;
  numero_facture: number;
  date_facture:   string;
  date_echeance?: string;
  montant_ht:     number;
  taux_tva:       number;
  montant_tva:    number;
  montant_ttc:    number;
  montant_remise: number;
  statut:         string;
  pdf_url?:       string;
  notes?:         string;
  created_at?:    string;
}

export interface DashboardStats {
  ca_jour:                    number;
  ca_mois:                    number;
  nb_ventes_jour:             number;
  nb_ventes_mois:             number;
  stock_faible:               number;
  produits_expiration_proche: number;
  produits_rupture:           number;
  ticket_moyen_jour:          number;
  nb_ventes_confirmees?:      number;
  notificationsNonLues?:      number;
}

export interface PaginatedResponse<T> {
  total: number;
  items: T[];
  skip:  number;
  limit: number;
}

// ── Types Finance v4.3 ────────────────────────────────────────
export interface FinanceDashboard {
  mois:                    string;
  ca_mois:                 number;
  ca_mois_precedent:       number;
  evolution_ca_pct:        number;
  cout_achats_mois:        number;
  benefice_brut:           number;
  marge_brute_pct:         number;
  stock_valorise:          number;
  nb_entrees_mois:         number;
  nb_bc_receptiones_mois:  number;
  total_bc_mois:           number;
  has_prix_achat:          boolean;
  nb_produits_sans_prix:   number;
}

export interface FinanceMensuel {
  mois:          string;
  mois_court:    string;
  annee:         number;
  ca:            number;
  cout_achats:   number;
  benefice:      number;
  marge_pct:     number;
  nb_ventes:     number;
  has_prix_achat: boolean;
}

export interface FinanceProduit {
  id:                  number;
  nom:                 string;
  categorie?:          string;
  quantite_vendue:     number;
  ca:                  number;
  cout?:               number | null;
  benefice?:           number | null;
  marge_pct?:          number | null;
  prix_vente_boite:    number;
  prix_achat_boite:    number;
  prix_revient_piece?: number | null;
  stock_actuel:        number;
  has_prix_achat:      boolean;
}