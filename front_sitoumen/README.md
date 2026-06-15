# Sitoumen

Application frontend React/Vite connectee au backend Django + MongoDB.

## Prerequis

- Node.js 20+
- npm 10+
- Backend Django lance sur `http://127.0.0.1:8000`

## Installation

```bash
npm install
```

## Configuration API

1. Copier `.env.example` en `.env`
2. Verifier:

```bash
VITE_API_BASE_URL=http://127.0.0.1:8000/api
```

## Demarrage

```bash
npm run dev
```

## Build production

```bash
npm run build
```

## Compte administrateur demo

- Email: `admin@sitoumen.mg`
- Mot de passe: `admin123`

## Modules connectes au backend

- Inscription / Connexion (admin, guide, touriste)
- Recherche de guide
- Demande de visite
- Espace guide (accepter/refuser)
- Messagerie
- Administration (validation guides, utilisateurs, signalements)
