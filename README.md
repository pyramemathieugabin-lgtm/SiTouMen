# Projet Sitoumen

Ce dossier contient:

- `front_sitoumen`: frontend React/Vite
- `backend_sitoumen`: backend Django + MongoDB
- `docs`: cahier des charges

## Lancer le backend Django/MongoDB

```bash
cd backend_sitoumen
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
python manage.py init_mongo
python manage.py runserver
```

## Lancer le frontend React

```bash
cd front_sitoumen
npm install
npm run dev
```

## Configuration

- Backend `.env`:
  - `MONGODB_URI`
  - `MONGODB_DB_NAME=sitoumen_db`
- Frontend `.env`:
  - `VITE_API_BASE_URL=http://127.0.0.1:8000/api`

## Specification fonctionnelle

- [docs/CAHIER_DES_CHARGES.md](docs/CAHIER_DES_CHARGES.md)
