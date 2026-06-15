from datetime import datetime, timedelta

from api.controllers.base_controller import to_object_id
from api.models.guide_model import find_guide_by_id, find_guide_by_user_id
from api.models.user_model import find_users_by_ids
from api.models.visit_model import (
    create_visit_request,
    find_visit_by_id,
    list_visits_by_query,
    update_visit_paid,
    update_visit_status,
)


def create_request(current_user, payload):
    guide_id_str = payload.get('guide_id')
    date_visite = payload.get('date_visite')
    message = payload.get('message')
    raison_visite = payload.get('raison_visite') or message
    duree_visite = payload.get('duree_visite')
    duree_unite = payload.get('duree_unite') or 'jours'
    circuit_nom = payload.get('circuit_nom')
    circuit_id = payload.get('circuit_id')
    if not guide_id_str or not date_visite or not duree_visite:
        return {'error': 'guide_id, date_visite et duree_visite sont obligatoires'}, 400

    guide_id = to_object_id(guide_id_str)
    if not guide_id:
        return {'error': 'guide_id invalide'}, 400

    guide = find_guide_by_id(guide_id)
    if not guide or not guide.get('is_validated'):
        return {'error': 'Guide non trouve ou non valide'}, 404

    try:
        duration_value = float(duree_visite)
    except (TypeError, ValueError):
        return {'error': 'duree_visite invalide'}, 400

    try:
        start_date = datetime.fromisoformat(date_visite)
    except (TypeError, ValueError):
        return {'error': 'date_visite invalide'}, 400

    if duree_unite == 'heures':
        end_date = start_date + timedelta(hours=duration_value)
    else:
        end_date = start_date + timedelta(days=duration_value)

    doc = {
        'guide_id': guide_id,
        'touriste_id': current_user['_id'],
        'date_visite': date_visite,
        'date_fin_visite': end_date.isoformat(),
        'duree_visite': duration_value,
        'duree_unite': duree_unite,
        'raison_visite': raison_visite or '',
        'message': message or '',
        'circuit_nom': circuit_nom or '',
        'circuit_id': circuit_id or '',
        'statut': 'en_attente',
        'paid': False,
        'created_at': datetime.utcnow(),
    }
    inserted = create_visit_request(doc)
    return {'message': 'Demande envoyee', 'request_id': str(inserted.inserted_id)}, 201


def _attach_other_user(requests, role):
    if not requests:
        return requests

    if role == 'guide':
        other_ids = {req.get('touriste_id') for req in requests if req.get('touriste_id')}
    else:
        other_ids = set()
        for req in requests:
            guide_id = req.get('guide_id')
            if guide_id:
                guide = find_guide_by_id(guide_id)
                if guide and guide.get('user_id'):
                    other_ids.add(guide['user_id'])

    users = find_users_by_ids(other_ids)
    users_map = {u['_id']: u for u in users}

    for req in requests:
        if role == 'guide':
            user = users_map.get(req.get('touriste_id'))
        else:
            guide = find_guide_by_id(req.get('guide_id')) if req.get('guide_id') else None
            user = users_map.get(guide['user_id']) if guide and guide.get('user_id') else None
        if user:
            req['other_user'] = {
                'id': user.get('_id'),
                'nom': user.get('nom'),
                'prenom': user.get('prenom'),
                'photo_profil': user.get('photo_profil'),
            }
    return requests


def list_my_requests(current_user):
    role = current_user.get('role')
    if role == 'touriste':
        query = {'touriste_id': current_user['_id']}
    elif role == 'guide':
        guide = find_guide_by_user_id(current_user['_id'])
        if not guide:
            return {'requests': []}, 200
        query = {'guide_id': guide['_id']}
    else:
        query = {}

    requests = list_visits_by_query(query)
    requests = _attach_other_user(requests, role)
    return {'requests': requests}, 200


def set_request_status(current_user, request_id_str, payload):
    status = payload.get('statut')
    if status not in {'acceptee', 'refusee'}:
        return {'error': "Le statut doit etre 'acceptee' ou 'refusee'"}, 400

    request_id = to_object_id(request_id_str)
    if not request_id:
        return {'error': 'request_id invalide'}, 400

    guide = find_guide_by_user_id(current_user['_id'])
    if not guide:
        return {'error': 'Profil guide introuvable'}, 404

    request_doc = find_visit_by_id(request_id)
    if not request_doc:
        return {'error': 'Demande introuvable'}, 404

    result = update_visit_status(request_id, guide['_id'], status)
    if result.matched_count == 0:
        return {'error': 'Demande introuvable'}, 404

    return {'message': 'Statut mis a jour'}, 200


def set_request_paid(current_user, request_id_str, payload):
    paid = payload.get('paid')
    if paid is None:
        return {'error': 'paid manquant'}, 400

    request_id = to_object_id(request_id_str)
    if not request_id:
        return {'error': 'request_id invalide'}, 400

    if current_user.get('role') == 'guide':
        guide = find_guide_by_user_id(current_user['_id'])
        if not guide:
            return {'error': 'Profil guide introuvable'}, 404
        guide_id = guide['_id']
    else:
        guide_id = None

    request_doc = find_visit_by_id(request_id)
    if not request_doc:
        return {'error': 'Demande introuvable'}, 404

    if guide_id and request_doc.get('guide_id') != guide_id:
        return {'error': 'Acces refuse'}, 403

    result = update_visit_paid(request_id, request_doc.get('guide_id'), bool(paid))
    if result.matched_count == 0:
        return {'error': 'Demande introuvable'}, 404

    return {'message': 'Paiement mis a jour'}, 200
