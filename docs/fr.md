# myVAILLANT

Pilotez chaudières et pompes à chaleur Vaillant via le cloud myVAILLANT.

## Installation

Dans Gladys, ouvrez **Intégrations**, puis la boutique des intégrations externes. Cherchez **myVAILLANT** et cliquez sur **Installer**. Attendez le démarrage du conteneur.

## Configuration

Renseignez l'onglet **Configuration** : votre **identifiant** et votre **mot de passe** myVAILLANT (le compte de l'application myVAILLANT), la **marque**, le **pays** du compte et l'**intervalle de rafraîchissement** (60 s minimum, 300 s par défaut). Utilisez le bouton **Tester la connexion**, puis lancez une recherche dans Gladys pour ajouter les appareils. La double authentification n'est pas prise en charge.

## Appareils

Pour chaque système du compte : un appareil **système** (température extérieure, pression d'eau), un appareil par **zone de chauffage** (température ambiante, activité du chauffage, température cible modifiable) et un appareil **eau chaude** (température du ballon, température cible).

## Scènes et tableaux de bord

**Déclencheurs** : _Chauffage démarré ou arrêté_ (par zone, filtre sur l'état) et _Pression d'eau basse_ (sous 1 bar). **Actions** : _Régler une température cible_ (zone ou eau chaude, résultat : température appliquée) et _Actualiser les données_. **Widget** : _Vue d'ensemble du chauffage_ avec les températures extérieure, d'eau chaude et des zones, ce qui chauffe, et un bouton d'actualisation. Sur une zone qui suit son programme horaire, une nouvelle cible est une dérogation temporaire de quelques heures.

## À savoir

L'intégration a besoin d'Internet : elle dialogue avec le cloud Vaillant, qui n'a pas d'API publique officielle. Elle suit la bibliothèque libre myPyllant et peut cesser de fonctionner si Vaillant modifie le service. Votre mot de passe reste dans Gladys et n'est jamais journalisé.

## Aide

Une question ou un problème ? Demandez sur le [forum de la communauté Gladys](https://community.gladysassistant.com) ou ouvrez une issue sur le [dépôt GitHub](https://github.com/gboulvin/gladys-myvaillant/issues).
