from datetime import datetime

from api.models import user_model
from api.models.guide_model import create_guide
from api.utils.auth import create_token

SPECIALTIES_GUIDE = {'nature', 'culture', 'aventure', 'ville', 'parc national'}
INTERESTS_TOURIST = {'nature', 'culture', 'aventure', 'plage', 'decouverte'}
SUPPORTED_ROLES = {'guide', 'touriste', 'admin'}


def _to_float(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _to_list(value):
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    if value is None:
        return []
    as_text = str(value).strip()
    if not as_text:
        return []
    return [item.strip() for item in as_text.split(',') if item.strip()]


def register_guide(payload):
    required_scalars = [
        'nom', 'prenom', 'sexe', 'date_naissance', 'telephone', 'email', 'password',
        'photo_profil', 'localisation', 'experience', 'specialite',
        'description', 'licence_guide', 'assurance_professionnelle',
        'certification_guide', 'specialisation_touristique', 'telephone_whatsapp'
    ]
    missing = [f for f in required_scalars if not payload.get(f)]
    langues = _to_list(payload.get('langues_parlees'))
    competences = _to_list(payload.get('competences'))
    experiences_professionnelles = _to_list(payload.get('experiences_professionnelles'))
    if not langues:
        missing.append('langues_parlees')
    if not competences:
        missing.append('competences')
    if not experiences_professionnelles:
        missing.append('experiences_professionnelles')
    if missing:
        return {'error': f"Champs obligatoires manquants: {', '.join(missing)}"}, 400

    if payload.get('specialite') not in SPECIALTIES_GUIDE:
        return {'error': 'Specialite guide invalide'}, 400

    if user_model.find_user_by_email(payload['email']):
        return {'error': 'Email deja utilise'}, 400

    localisation_lat = _to_float(payload.get('localisation_lat'))
    localisation_lng = _to_float(payload.get('localisation_lng'))

    user_doc = {
        'role': 'guide',
        'nom': payload['nom'],
        'prenom': payload['prenom'],
        'sexe': payload['sexe'],
        'date_naissance': payload['date_naissance'],
        'telephone': payload['telephone'],
        'telephone_whatsapp': payload.get('telephone_whatsapp', ''),
        'email': payload['email'],
        'password': payload['password'],
        'photo_profil': payload['photo_profil'],
        'is_active': True,
        'is_validated': False,
        'tokens': [],
        'created_at': datetime.utcnow(),
    }
    inserted_user = user_model.create_user(user_doc)

    guide_doc = {
        'user_id': inserted_user.inserted_id,
        'nom': payload['nom'],
        'prenom': payload['prenom'],
        'localisation': payload['localisation'],
        'localisation_lat': localisation_lat,
        'localisation_lng': localisation_lng,
        'localisation_geo': [localisation_lng, localisation_lat] if localisation_lat is not None and localisation_lng is not None else None,
        'langues_parlees': langues,
        'experience': int(payload['experience']),
        'specialite': payload['specialite'],
        'specialisation_touristique': payload.get('specialisation_touristique', payload['specialite']),
        'description': payload['description'],
        'prix': float(payload.get('prix', 0)),
        'licence_guide': payload['licence_guide'],
        'telephone_whatsapp': payload.get('telephone_whatsapp', ''),
        'assurance_professionnelle': payload['assurance_professionnelle'],
        'certification_guide': payload['certification_guide'],
        'competences': competences,
        'experiences_professionnelles': experiences_professionnelles,
        'is_validated': False,
        'created_at': datetime.utcnow(),
    }
    inserted_guide = create_guide(guide_doc)

    return {
        'message': 'Compte guide cree. En attente de validation admin.',
        'user_id': str(inserted_user.inserted_id),
        'guide_id': str(inserted_guide.inserted_id),
    }, 201


def register_tourist(payload):
    required = [
        'nom', 'prenom', 'nationalite', 'email', 'telephone', 'password',
        'photo_profil', 'langue_preferee', 'pays_residence', 'centres_interet'
    ]
    missing = [f for f in required if not payload.get(f)]
    if missing:
        return {'error': f"Champs obligatoires manquants: {', '.join(missing)}"}, 400

    invalid_interest = [c for c in payload.get('centres_interet', []) if c not in INTERESTS_TOURIST]
    if invalid_interest:
        return {'error': "Centres d'interet invalides"}, 400

    if user_model.find_user_by_email(payload['email']):
        return {'error': 'Email deja utilise'}, 400

    tourist_doc = {
        'role': 'touriste',
        'nom': payload['nom'],
        'prenom': payload['prenom'],
        'nationalite': payload['nationalite'],
        'sexe': payload.get('sexe', ''),
        'email': payload['email'],
        'telephone': payload['telephone'],
        'password': payload['password'],
        'photo_profil': payload['photo_profil'],
        'langue_preferee': payload['langue_preferee'],
        'pays_residence': payload['pays_residence'],
        'centres_interet': payload['centres_interet'],
        'is_active': True,
        'tokens': [],
        'created_at': datetime.utcnow(),
    }
    inserted = user_model.create_user(tourist_doc)
    return {'message': 'Compte touriste cree', 'user_id': str(inserted.inserted_id)}, 201


def login(payload):
    email = payload.get('email')
    password = payload.get('password')
    if not email or not password:
        return {'error': 'Email et mot de passe obligatoires'}, 400

    user = user_model.find_active_user_by_credentials(email, password)
    if not user:
        return {'error': 'Identifiants invalides'}, 401

    if user.get('role') not in SUPPORTED_ROLES:
        return {'error': 'Role utilisateur non supporte'}, 403

    token = create_token()
    user_model.append_token(user['_id'], token)

    serialized_user = {k: v for k, v in user.items() if k not in {'password', 'tokens'}}
    return {'token': token, 'user': serialized_user}, 200


def logout(current_user, current_token):
    user_model.remove_token(current_user['_id'], current_token)
    return {'message': 'Deconnexion reussie'}, 200
