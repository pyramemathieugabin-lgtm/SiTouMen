from datetime import datetime

from api.controllers.base_controller import to_object_id
from api.models.direct_message_model import (
    create_direct_message,
    has_direct_message_from_to,
    list_direct_messages_between,
    list_direct_messages_for_user,
    mark_direct_messages_read,
)
from api.models.guide_model import find_guide_by_user_id
from api.models.user_model import find_user_by_id, find_users_by_ids
from api.models.visit_model import list_visits_by_query


def _serialize_user(user_doc):
    if not user_doc:
        return None
    return {
        'id': user_doc.get('_id'),
        'nom': user_doc.get('nom'),
        'prenom': user_doc.get('prenom'),
        'photo_profil': user_doc.get('photo_profil'),
        'role': user_doc.get('role'),
    }


def _serialize_message(message_doc):
    return {
        '_id': message_doc.get('_id'),
        'sender_id': message_doc.get('sender_id'),
        'receiver_id': message_doc.get('receiver_id'),
        'contenu': message_doc.get('contenu', ''),
        'created_at': message_doc.get('created_at'),
        'read_by': message_doc.get('read_by') or [],
    }


def _conversation_key(user_a_id, user_b_id):
    ids = sorted([str(user_a_id), str(user_b_id)])
    return f'{ids[0]}::{ids[1]}'


def _guide_has_reservation_with_tourist(guide_user_id, tourist_user_id):
    guide = find_guide_by_user_id(guide_user_id)
    if not guide:
        return False
    visits = list_visits_by_query({'guide_id': guide.get('_id'), 'touriste_id': tourist_user_id})
    return len(visits) > 0


def _check_send_permission(current_user, target_user):
    current_role = current_user.get('role')
    target_role = target_user.get('role')
    if current_role == 'guide' and target_role == 'touriste':
        has_reservation = _guide_has_reservation_with_tourist(current_user.get('_id'), target_user.get('_id'))
        tourist_started = has_direct_message_from_to(target_user.get('_id'), current_user.get('_id'))
        if not has_reservation and not tourist_started:
            return False, "Un guide ne peut pas envoyer le premier message a un touriste sans reservation ou message initial du touriste."
    return True, ''


def list_conversations(current_user):
    current_id = current_user.get('_id')
    messages = list_direct_messages_for_user(current_id)
    if not messages:
        return {'conversations': []}, 200

    latest_by_key = {}
    other_ids = set()
    for msg in messages:
        key = msg.get('conversation_key')
        if not key or key in latest_by_key:
            continue
        latest_by_key[key] = msg
        sender_id = msg.get('sender_id')
        receiver_id = msg.get('receiver_id')
        other_id = receiver_id if sender_id == current_id else sender_id
        if other_id:
            other_ids.add(other_id)

    users_map = {u.get('_id'): u for u in find_users_by_ids(other_ids)}
    payload = []
    for msg in latest_by_key.values():
        sender_id = msg.get('sender_id')
        receiver_id = msg.get('receiver_id')
        other_id = receiver_id if sender_id == current_id else sender_id
        unread = sender_id == other_id and current_id not in (msg.get('read_by') or [])
        payload.append(
            {
                'conversation_key': msg.get('conversation_key'),
                'other_user': _serialize_user(users_map.get(other_id)),
                'last_message': _serialize_message(msg),
                'unread': bool(unread),
            }
        )

    payload.sort(key=lambda x: x.get('last_message', {}).get('created_at') or datetime.min, reverse=True)
    return {'conversations': payload}, 200


def get_unread_count(current_user):
    current_id = current_user.get('_id')
    messages = list_direct_messages_for_user(current_id)
    if not messages:
        return {'unread_count': 0}, 200

    unread_by_conversation = {}
    for msg in messages:
        key = msg.get('conversation_key')
        if not key:
            continue
        is_unread = msg.get('sender_id') != current_id and current_id not in (msg.get('read_by') or [])
        unread_by_conversation[key] = unread_by_conversation.get(key, False) or is_unread

    unread_count = sum(1 for value in unread_by_conversation.values() if value)
    return {'unread_count': unread_count}, 200


def get_thread(current_user, target_user_id_str):
    target_user_id = to_object_id(target_user_id_str)
    if not target_user_id:
        return {'error': 'target_user_id invalide'}, 400

    target = find_user_by_id(target_user_id)
    if not target:
        return {'error': 'Utilisateur introuvable'}, 404

    current_id = current_user.get('_id')
    if current_id == target_user_id:
        return {'error': 'Conversation invalide'}, 400

    messages = list_direct_messages_between(current_id, target_user_id)
    mark_direct_messages_read(target_user_id, current_id)
    can_send, reason = _check_send_permission(current_user, target)

    return {
        'other_user': _serialize_user(target),
        'messages': [_serialize_message(msg) for msg in messages],
        'can_send': can_send,
        'send_block_reason': reason,
    }, 200


def send_direct(current_user, target_user_id_str, payload):
    target_user_id = to_object_id(target_user_id_str)
    if not target_user_id:
        return {'error': 'target_user_id invalide'}, 400

    target = find_user_by_id(target_user_id)
    if not target:
        return {'error': 'Utilisateur introuvable'}, 404

    current_id = current_user.get('_id')
    if current_id == target_user_id:
        return {'error': "Vous ne pouvez pas vous envoyer un message a vous-meme"}, 400

    content = str(payload.get('contenu') or '').strip()
    if not content:
        return {'error': 'contenu manquant'}, 400

    can_send, reason = _check_send_permission(current_user, target)
    if not can_send:
        return {'error': reason}, 403

    doc = {
        'conversation_key': _conversation_key(current_id, target_user_id),
        'participant_ids': [current_id, target_user_id],
        'sender_id': current_id,
        'receiver_id': target_user_id,
        'contenu': content,
        'created_at': datetime.utcnow(),
        'read_by': [current_id],
    }
    inserted = create_direct_message(doc)

    return {
        'message': 'Message envoye',
        'direct_message_id': str(inserted.inserted_id),
    }, 201
