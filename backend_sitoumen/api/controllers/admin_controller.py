from api.models.guide_model import list_all_guides
from api.models.user_model import find_user_by_email, find_user_by_id, find_users_by_ids, list_users_without_sensitive, update_user
from api.models.visit_model import distinct_tourist_ids_with_reservations

SUPPORTED_ROLES = {'guide', 'touriste', 'admin'}


def _sanitize_user(user):
    if not user:
        return None
    sanitized = {**user}
    sanitized.pop('password', None)
    sanitized.pop('tokens', None)
    return sanitized


def get_users():
    users = [user for user in list_users_without_sensitive() if user.get('role') in SUPPORTED_ROLES]
    return {'users': users}, 200


def get_dashboard_stats():
    users = [user for user in list_users_without_sensitive() if user.get('role') in SUPPORTED_ROLES]
    guides = list_all_guides()

    tourist_users = [user for user in users if user.get('role') == 'touriste']
    tourist_ids = {user.get('_id') for user in tourist_users if user.get('_id')}

    guide_user_ids = {guide.get('user_id') for guide in guides if guide.get('user_id')}
    guide_users = find_users_by_ids(guide_user_ids)
    guide_users_map = {user.get('_id'): user for user in guide_users}

    guides_not_working = 0
    for guide in guides:
        is_pending = not bool(guide.get('is_validated'))
        linked_user = guide_users_map.get(guide.get('user_id'))
        is_blocked = linked_user is not None and linked_user.get('is_active') is False
        if is_pending or is_blocked:
            guides_not_working += 1

    tourist_ids_with_reservations = set(distinct_tourist_ids_with_reservations())
    tourists_with_reservations = len(tourist_ids_with_reservations.intersection(tourist_ids))

    return {
        'stats': {
            'guides_inscrits': len(guides),
            'guides_non_operationnels': guides_not_working,
            'touristes_inscrits': len(tourist_users),
            'touristes_avec_reservations': tourists_with_reservations,
        }
    }, 200


def get_my_profile(current_user):
    user = find_user_by_id(current_user.get('_id'))
    if not user or user.get('role') != 'admin':
        return {'error': 'Profil admin introuvable'}, 404
    return {'user': _sanitize_user(user)}, 200


def update_my_profile(current_user, payload):
    user = find_user_by_id(current_user.get('_id'))
    if not user or user.get('role') != 'admin':
        return {'error': 'Profil admin introuvable'}, 404

    updates = {}
    if 'nom' in payload:
        nom = str(payload.get('nom') or '').strip()
        if not nom:
            return {'error': 'Nom invalide'}, 400
        updates['nom'] = nom

    if 'prenom' in payload:
        prenom = str(payload.get('prenom') or '').strip()
        if not prenom:
            return {'error': 'Prenom invalide'}, 400
        updates['prenom'] = prenom

    if 'email' in payload:
        email = str(payload.get('email') or '').strip().lower()
        if not email:
            return {'error': 'Email invalide'}, 400
        existing = find_user_by_email(email)
        if existing and existing.get('_id') != user.get('_id'):
            return {'error': 'Email deja utilise'}, 400
        updates['email'] = email

    if 'password' in payload:
        password = str(payload.get('password') or '').strip()
        if not password:
            return {'error': 'Mot de passe invalide'}, 400
        updates['password'] = password

    if 'photo_profil' in payload:
        photo = str(payload.get('photo_profil') or '').strip()
        if not photo:
            return {'error': 'Photo de profil invalide'}, 400
        updates['photo_profil'] = photo

    if not updates:
        return {'error': 'Aucune donnee a mettre a jour'}, 400

    update_user(user.get('_id'), updates)
    updated_user = find_user_by_id(user.get('_id'))
    return {'user': _sanitize_user(updated_user)}, 200
