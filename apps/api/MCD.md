:
:
ENVOYER, 0N PARTICIPATION, 11 INVITATION
:
INVITATION: id_invitation, email_destinataire, statut, date_envoi, date_expiration
:
CONCERNER, 0N VOYAGE, 11 INVITATION

:
:
:
REDIGER, 0N PARTICIPATION, 11 MESSAGE
MESSAGE: id_message, contenu, date_publication
COMMUNIQUER, 0N VOYAGE, 11 MESSAGE
:

UTILISATEUR: id_utilisateur, nom, prenom, email, mot_de_passe_hash, preferences_voyage, date_inscription
PARTICIPER, 0N UTILISATEUR, 11 PARTICIPATION
PARTICIPATION: id_participation, role, date_adhesion
:
REJOINDRE, 11 PARTICIPATION, 1N VOYAGE
:
VOYAGE: id_voyage, titre, description, date_debut, date_fin

:
DISPOSER, 01 PARTICIPATION, 11 BUDGET
PERSONNALISER, 01 PARTICIPATION, 01 PLANIFICATEUR
:
:
:
CONTENIR, 1N VOYAGE, 11 PLANIFICATEUR

BUDGET: id_budget, montant_max, devise
:
:
AJOUTER, 0N PLANIFICATEUR, 11 TACHE
PLANIFICATEUR: id_planificateur, titre, type_planificateur, date_creation
:
:

COMPRENDRE, 0N BUDGET, 11 POSTE_BUDGETAIRE
:
TACHE: id_tache, titre, description, type_element, terminee, date_echeance
:
ORGANISER, 0N PLANIFICATEUR, 11 ETAPE
:
:

POSTE_BUDGETAIRE: id_poste, libelle, montant_prevu, montant_reel, statut, adresse, reference_reservation, notes
:
DESTINATION: id_destination, nom, pays, latitude, longitude
LOCALISER, 0N DESTINATION, 11 ETAPE
ETAPE: id_etape, date_arrivee, date_depart, ordre
PARTIR, 0N ETAPE, 11 TRANSPORT
:

CLASSER, 0N CATEGORIE_BUDGET, 11 POSTE_BUDGETAIRE
:
:
:
PREVOIR, 0N ETAPE, 11 ACTIVITE
ARRIVER, 0N ETAPE, 11 TRANSPORT
TRANSPORT: id_transport, moyen_transport, date_depart, date_arrivee, details

CATEGORIE_BUDGET: id_categorie, categorie, sous_categorie
:
:
:
ACTIVITE: id_activite, titre, categorie, description, date_debut, date_fin, adresse
:
:

ALIMENTER, 0N VOYAGE, 11 MOUVEMENT_CAGNOTTE
MOUVEMENT_CAGNOTTE: id_mouvement, type_mouvement, montant, motif, date_mouvement
EFFECTUER, 0N PARTICIPATION, 01 MOUVEMENT_CAGNOTTE
