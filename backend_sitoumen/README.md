# Backend Sitoumen (Django + MongoDB)

## Prerequis

- Python 3.11+
- MongoDB local ou distant

## Installation

```bash
cd backend_sitoumen
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
```

## Configuration

1. Copier `.env.example` en `.env`
2. Ajuster `MONGODB_URI` si necessaire
3. La base utilisee est `sitoumen_db`

## Initialiser la base MongoDB

```bash
python manage.py init_mongo
```

Cette commande:
- initialise explicitement la base `sitoumen_db`
- cree les collections de bootstrap

Pour creer volontairement le compte admin de demonstration:

```bash
python manage.py init_mongo --seed-admin
```

## Lancement

```bash
cd backend_sitoumen
.venv\Scripts\activate
python manage.py runserver
```

API disponible sur `http://127.0.0.1:8000/api`.

## Structure MVC

- `api/models/`: acces donnees MongoDB (Model)
- `api/controllers/`: logique metier (Controller)
- `api/views/`: handlers HTTP Django (View)
- `api/urls.py`: routage vers les views
- `api/services/mongo.py`: connexion MongoDB et collections

## Compte admin demo

- email: `admin@sitoumen.mg`
- password: `admin123`

## Endpoints principaux

- `GET /api/health/`
- `POST /api/auth/register/guide/`
- `POST /api/auth/register/tourist/`
- `POST /api/auth/login/`
- `POST /api/auth/logout/`
- `GET /api/guides/search/?localisation=&langue=&specialite=`
- `POST /api/visits/`
- `GET /api/visits/mine/`
- `PATCH /api/visits/{request_id}/status/`
- `POST /api/messages/`
- `GET /api/messages/{visit_request_id}/`
- `POST /api/reports/`
- `GET /api/admin/guides/pending/`
- `PATCH /api/admin/guides/{guide_id}/validate/`
- `GET /api/admin/users/`
- `GET /api/admin/reports/`
- `PATCH /api/admin/reports/{report_id}/status/`

## Authentification

Toutes les routes protegees utilisent:

`Authorization: Bearer <token>`

Token obtenu via `POST /api/auth/login/`.
