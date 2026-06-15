# Cahier des charges fonctionnel - Sitoumen

## 1. Présentation du projet

Sitoumen est une plateforme web complète dédiée au tourisme, permettant la mise en relation entre touristes et guides locaux, ainsi que la gestion de circuits touristiques, sites touristiques, souvenirs et expériences. La plateforme vise à promouvoir le tourisme local en facilitant l'accès direct aux guides et ressources touristiques authentiques.

## 2. Acteurs du système

### Administrateur
- Gère la plateforme globale
- Valide et modère les comptes des guides
- Administre les sites touristiques (ajout, modification, suppression)
- Gère les utilisateurs (guides et touristes)
- Consulte et traite les signalements et rapports
- Supervise les circuits et souvenirs

### Guide touristique
- Crée et gère son compte professionnel
- Complète son profil détaillé (expérience, langues, spécialités, galerie photos)
- Crée et gère des circuits touristiques
- Reçoit et traite des demandes de visite
- Communique avec les touristes via messagerie
- Accepte ou refuse des réservations
- Gère ses sites touristiques associés

### Touriste
- Crée un compte personnel
- Recherche des guides touristiques par critères variés
- Consulte les profils détaillés des guides
- Explore les circuits touristiques disponibles
- Envoie des demandes de visite aux guides
- Communique via la messagerie intégrée
- Laisse des avis et critiques sur les expériences
- Achète des souvenirs touristiques

## 3. Fonctionnement global

1. **Inscription et validation** : Les guides s'inscrivent et soumettent leur profil pour validation par l'administrateur
2. **Création de contenu** : Les guides créent des circuits et gèrent leurs sites touristiques
3. **Recherche et découverte** : Les touristes explorent les circuits, sites et profils de guides
4. **Mise en relation** : Les touristes contactent les guides pour organiser des visites
5. **Réservation et communication** : Gestion des demandes, acceptation et messagerie
6. **Expérience post-visite** : Avis, critiques et achat de souvenirs

## 4. Modules applicatifs

### Authentification et gestion des comptes
- Inscription et connexion pour guides et touristes
- Gestion des profils avec photos et informations détaillées
- Validation des comptes guides par l'administrateur

### Gestion des circuits touristiques
- Création et modification de circuits par les guides
- Consultation des circuits par les touristes
- Détails des circuits avec photos et descriptions

### Gestion des sites touristiques
- Administration des sites par l'administrateur
- Association des sites aux guides
- Visites et exploration des sites

### Recherche et mise en relation
- Recherche avancée de guides par localisation, langue, spécialité
- Consultation des profils guides avec galeries photos
- Système de demandes de visite

### Messagerie et communication
- Messagerie générale pour communications touristiques
- Messages directs entre guides et touristes
- Notifications et gestion des conversations

### Système d'avis et critiques
- Publication d'avis par les touristes
- Consultation des critiques par les utilisateurs
- Modération par l'administrateur

### Gestion des souvenirs
- Catalogue de souvenirs touristiques
- Gestion des photos de produits
- Achat et gestion des souvenirs

### Administration et modération
- Gestion des utilisateurs (guides et touristes)
- Validation et modération des comptes guides
- Traitement des signalements et rapports
- Supervision du contenu (circuits, sites, souvenirs)

## 5. Données d'inscription et profils

### Guide touristique
- Informations personnelles : nom, prénom, sexe, date de naissance, téléphone, email
- Authentification : mot de passe sécurisé
- Profil professionnel : photo de profil, localisation (ville/région)
- Compétences : langues parlées, expérience (années), spécialités (nature, culture, aventure, ville, parc national)
- Description : présentation personnelle, numéro de carte professionnelle/licence
- Galerie : photos de profil et sites touristiques
- Circuits : création et gestion de circuits associés

### Touriste
- Informations personnelles : nom, prénom, nationalité, sexe (optionnel), email, téléphone
- Authentification : mot de passe sécurisé
- Profil : photo de profil, langue préférée, pays de résidence
- Préférences : centres d'intérêt (nature, culture, aventure, plage, découverte)
- Historique : visites effectuées, avis donnés

### Administrateur
- Accès privilégié à toutes les fonctionnalités de gestion
- Pouvoirs de validation, modération et suppression de contenu

## 6. Fonctionnalités techniques

### Architecture
- Backend : Django REST Framework avec base de données SQLite et MongoDB pour certains services
- Frontend : React.js avec Vite pour une expérience utilisateur moderne
- API REST pour la communication entre frontend et backend
- Gestion des médias (photos de profils, circuits, sites, souvenirs)

### Sécurité
- Authentification JWT
- Gestion des rôles et permissions
- Validation des données d'entrée
- Protection contre les attaques courantes (CORS, etc.)

### Interface utilisateur
- Design responsive pour mobile et desktop
- Navigation intuitive avec sidebar et navbar
- Gestion des états avec React Context
- Upload et gestion de fichiers média

## 7. Avantages visés

- Mise en relation directe et authentique entre guides locaux et touristes
- Suppression des intermédiaires coûteux
- Promotion du tourisme durable et local
- Facilité d'accès aux guides professionnels validés
- Découverte enrichie des destinations avec circuits personnalisés
- Contribution économique aux communautés locales
- Plateforme complète intégrant tous les aspects du voyage touristique
