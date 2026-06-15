from datetime import datetime

from api.controllers.base_controller import to_object_id
from api.models.message_model import (
    count_unread_for_user,
    create_message,
    list_messages_for_visit,
    mark_messages_read,
)
from api.models.guide_model import find_guide_by_user_id
from api.models.visit_model import list_visits_by_query
from api.models.user_model import find_users_by_ids
from api.models.visit_model import find_visit_by_id


def _serialize_user(user_doc):
    if not user_doc:
        return None
    return {
        'id': user_doc.get('_id'),
        'nom': user_doc.get('nom'),
        'prenom': user_doc.get('prenom'),
        'photo_profil': user_doc.get('photo_profil'),
    }


def _can_access_visit(current_user, visit):
    role = current_user.get('role')
    if role == 'touriste':
        return visit.get('touriste_id') == current_user.get('_id')
    if role == 'guide':
        guide = find_guide_by_user_id(current_user.get('_id'))
        return bool(guide and visit.get('guide_id') == guide.get('_id'))
    return role == 'admin'


def create_chat_message(current_user, payload, attachment_url=None):
    visit_request_id_str = payload.get('visit_request_id')
    content = payload.get('contenu', '').strip()
    if not visit_request_id_str or (not content and not attachment_url):
        return {'error': 'visit_request_id et contenu ou piece jointe sont obligatoires'}, 400

    visit_request_id = to_object_id(visit_request_id_str)
    if not visit_request_id:
        return {'error': 'visit_request_id invalide'}, 400

    visit = find_visit_by_id(visit_request_id)
    if not visit:
        return {'error': 'Demande de visite introuvable'}, 404
    if not _can_access_visit(current_user, visit):
        return {'error': 'Acces refuse a cette conversation'}, 403

    doc = {
        'visit_request_id': visit_request_id,
        'sender_id': current_user['_id'],
        'contenu': content,
        'attachment_url': attachment_url,
        'created_at': datetime.utcnow(),
        'read_by': [current_user['_id']],
    }
    inserted = create_message(doc)
    return {'message': 'Message envoye', 'message_id': str(inserted.inserted_id)}, 201


def get_messages(current_user, visit_request_id_str):
    visit_request_id = to_object_id(visit_request_id_str)
    if not visit_request_id:
        return {'error': 'visit_request_id invalide'}, 400

    visit = find_visit_by_id(visit_request_id)
    if not visit:
        return {'error': 'Demande de visite introuvable'}, 404
    if not _can_access_visit(current_user, visit):
        return {'error': 'Acces refuse a cette conversation'}, 403

    messages = list_messages_for_visit(visit_request_id)
    sender_ids = {msg.get('sender_id') for msg in messages if msg.get('sender_id')}
    users = find_users_by_ids(sender_ids)
    users_map = {u['_id']: u for u in users}

    for msg in messages:
        msg['sender'] = _serialize_user(users_map.get(msg.get('sender_id')))

    mark_messages_read(visit_request_id, current_user['_id'])

    return {'messages': messages}, 200


def mark_read(current_user, visit_request_id_str):
    visit_request_id = to_object_id(visit_request_id_str)
    if not visit_request_id:
        return {'error': 'visit_request_id invalide'}, 400

    visit = find_visit_by_id(visit_request_id)
    if not visit:
        return {'error': 'Demande de visite introuvable'}, 404
    if not _can_access_visit(current_user, visit):
        return {'error': 'Acces refuse a cette conversation'}, 403

    mark_messages_read(visit_request_id, current_user['_id'])
    return {'message': 'Messages marques comme lus'}, 200


def get_unread_counts(current_user):
    role = current_user.get('role')
    if role == 'touriste':
        query = {'touriste_id': current_user['_id']}
    elif role == 'guide':
        guide = find_guide_by_user_id(current_user['_id'])
        if not guide:
            return {'counts': {}}, 200
        query = {'guide_id': guide['_id']}
    else:
        return {'counts': {}}, 200

    visits = list_visits_by_query(query)
    counts = {}
    for visit in visits:
        visit_id = visit.get('_id')
        if not visit_id:
            continue
        counts[str(visit_id)] = count_unread_for_user(visit_id, current_user['_id'])

    return {'counts': counts}, 200
