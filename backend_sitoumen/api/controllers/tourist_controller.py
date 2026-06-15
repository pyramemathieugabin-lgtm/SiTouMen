from api.controllers.base_controller import to_object_id
from api.models.user_model import find_user_by_id, update_user

ALLOWED_INTERESTS = {'nature', 'culture', 'aventure', 'plage', 'decouverte'}


def _strip_sensitive(user_doc):
    if not user_doc:
        return None
    user_doc = dict(user_doc)
    user_doc.pop('password', None)
    user_doc.pop('tokens', None)
    return user_doc


def get_my_profile(current_user):
    user = find_user_by_id(current_user['_id'])
    if not user:
        return {'error': 'Profil touriste introuvable'}, 404
    return {'tourist': _strip_sensitive(user)}, 200


def update_my_profile(current_user, payload):
    fields = {}
    for key in ['nom', 'prenom', 'nationalite', 'sexe', 'telephone', 'langue_preferee', 'pays_residence']:
        if key in payload:
            fields[key] = payload.get(key, '')

    if 'centres_interet' in payload:
        centres = payload.get('centres_interet') or []
        invalid = [c for c in centres if c not in ALLOWED_INTERESTS]
        if invalid:
            return {'error': "Centres d'interet invalides"}, 400
        fields['centres_interet'] = centres

    if 'photo_profil' in payload and payload.get('photo_profil'):
        fields['photo_profil'] = payload.get('photo_profil')

    if not fields:
        return {'error': 'Aucune donnee a mettre a jour'}, 400

    update_user(current_user['_id'], fields)
    updated = find_user_by_id(current_user['_id'])
    return {'tourist': _strip_sensitive(updated)}, 200


def _serialize_public_tourist(user_doc):
    if not user_doc:
        return None
    return {
        'id': user_doc.get('_id'),
        'nom': user_doc.get('nom'),
        'prenom': user_doc.get('prenom'),
        'photo_profil': user_doc.get('photo_profil'),
        'nationalite': user_doc.get('nationalite', ''),
        'langue_preferee': user_doc.get('langue_preferee', ''),
        'pays_residence': user_doc.get('pays_residence', ''),
        'role': user_doc.get('role'),
    }


def get_public_tourist_profile(tourist_id_str):
    tourist_id = to_object_id(tourist_id_str)
    if not tourist_id:
        return {'error': 'tourist_id invalide'}, 400

    tourist = find_user_by_id(tourist_id)
    if not tourist or tourist.get('role') != 'touriste' or tourist.get('is_active') is False:
        return {'error': 'Profil touriste introuvable'}, 404

    return {'tourist': _serialize_public_tourist(tourist)}, 200
