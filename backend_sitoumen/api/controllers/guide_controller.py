from api.controllers.base_controller import to_object_id
from api.models.guide_model import (
    append_gallery_photo,
    find_guide_by_id,
    find_guide_by_user_id,
    list_all_guides,
    list_pending_guides,
    list_validated_guides,
    remove_gallery_photo,
    update_guide_fields,
    validate_guide,
)
from api.models.review_model import review_stats_by_guide_ids
from api.models.user_model import (
    find_user_by_email,
    find_user_by_id,
    find_users_by_ids,
    set_guide_validation,
    update_user,
)
from api.models.visit_model import list_visits_by_date

SPECIALTIES_GUIDE = {'nature', 'culture', 'aventure', 'ville', 'parc national'}


def _to_float(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _to_int(value):
    try:
        return int(value)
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


def _compute_profile_completion(guide):
    checks = [
        ("telephone_whatsapp", "Contact WhatsApp"),
        ("licence_guide", "Carte de guide"),
        ("assurance_professionnelle", "Assurance professionnelle"),
        ("certification_guide", "Certification"),
        ("competences", "Competences professionnelles"),
        ("experiences_professionnelles", "Experiences professionnelles"),
        ("specialisation_touristique", "Specialisation touristique"),
        ("description", "Presentation du profil"),
        ("langues_parlees", "Langues parlees"),
        ("experience", "Experience"),
        ("localisation", "Localisation"),
    ]

    completed = []
    missing = []
    for key, label in checks:
        value = guide.get(key)
        is_completed = False
        if isinstance(value, list):
            is_completed = len([item for item in value if str(item).strip()]) > 0
        elif key == "experience":
            numeric = _to_int(value)
            is_completed = numeric is not None and numeric >= 0
        else:
            is_completed = bool(str(value or "").strip())

        if is_completed:
            completed.append({"key": key, "label": label})
        else:
            missing.append({"key": key, "label": label})

    total = len(checks)
    done = len(completed)
    percentage = int(round((done / total) * 100)) if total else 0
    return {
        "percentage": percentage,
        "completed_count": done,
        "total_count": total,
        "is_complete": percentage == 100,
        "completed_fields": completed,
        "missing_fields": missing,
    }

def search_guides(filters):
    location = filters.get('localisation', '').strip().lower()
    language = filters.get('langue', '').strip().lower()
    specialty = filters.get('specialite', '').strip().lower()
    disponibilite = filters.get('disponibilite', '').strip()

    results = []
    guides = list_validated_guides()
    occupied_guides = set()
    if disponibilite:
        visits = list_visits_by_date(disponibilite, 'acceptee')
        occupied_guides = {visit.get('guide_id') for visit in visits if visit.get('guide_id')}

    for guide in guides:
        if location and location not in str(guide.get('localisation', '')).lower():
            continue
        langs = [str(l).lower() for l in guide.get('langues_parlees', [])]
        if language and all(language not in l for l in langs):
            continue
        if specialty and specialty != str(guide.get('specialite', '')).lower():
            continue
        if disponibilite and guide.get('_id') in occupied_guides:
            continue
        results.append(guide)

    stats = review_stats_by_guide_ids({guide.get('_id') for guide in results if guide.get('_id')})
    for guide in results:
        stat = stats.get(guide.get('_id'))
        guide['rating'] = (stat or {}).get('avg_note', 0)
        guide['reviews_count'] = (stat or {}).get('count', 0)
        if not guide.get('specialisation_touristique'):
            guide['specialisation_touristique'] = guide.get('specialite', '')
        guide['profile_completion'] = _compute_profile_completion(guide)

    user_ids = {g.get('user_id') for g in results if g.get('user_id')}
    users = find_users_by_ids(user_ids)
    users_map = {u['_id']: u for u in users}
    for guide in results:
        user = users_map.get(guide.get('user_id'))
        if user:
            guide['photo_profil'] = user.get('photo_profil')

    return {'guides': results}, 200


def pending_guides():
    return {'guides': list_pending_guides()}, 200


def admin_list_guides():
    guides = list_all_guides()
    if not guides:
        return {'guides': []}, 200

    user_ids = {guide.get('user_id') for guide in guides if guide.get('user_id')}
    users = find_users_by_ids(user_ids)
    users_map = {user['_id']: user for user in users}
    stats = review_stats_by_guide_ids({guide.get('_id') for guide in guides if guide.get('_id')})

    for guide in guides:
        user = users_map.get(guide.get('user_id'))
        if user:
            guide['photo_profil'] = user.get('photo_profil')
            guide['email'] = user.get('email')
            guide['telephone'] = user.get('telephone')
            guide['is_active'] = user.get('is_active', True)
        else:
            guide['is_active'] = False

        if not guide.get('specialisation_touristique'):
            guide['specialisation_touristique'] = guide.get('specialite', '')

        stat = stats.get(guide.get('_id'))
        guide['rating'] = (stat or {}).get('avg_note', 0)
        guide['reviews_count'] = (stat or {}).get('count', 0)
        guide['profile_completion'] = _compute_profile_completion(guide)

    return {'guides': guides}, 200


def approve_guide(guide_id_str):
    guide_id = to_object_id(guide_id_str)
    if not guide_id:
        return {'error': 'guide_id invalide'}, 400

    guide = find_guide_by_id(guide_id)
    if not guide:
        return {'error': 'Guide introuvable'}, 404

    validate_guide(guide_id)
    set_guide_validation(guide['user_id'], True)
    return {'message': 'Guide valide'}, 200


def set_guide_active_status(guide_id_str, is_active):
    guide_id = to_object_id(guide_id_str)
    if not guide_id:
        return {'error': 'guide_id invalide'}, 400

    guide = find_guide_by_id(guide_id)
    if not guide:
        return {'error': 'Guide introuvable'}, 404

    user_id = guide.get('user_id')
    if not user_id:
        return {'error': 'Utilisateur du guide introuvable'}, 404

    update_user(user_id, {'is_active': bool(is_active)})
    return {'message': 'Statut du guide mis a jour'}, 200


def get_my_profile(current_user):
    guide = find_guide_by_user_id(current_user['_id'])
    if not guide:
        return {'error': 'Profil guide introuvable'}, 404
    if not guide.get('specialisation_touristique'):
        guide['specialisation_touristique'] = guide.get('specialite', '')
    user = find_user_by_id(guide.get('user_id')) if guide.get('user_id') else None
    if user:
        guide['email'] = user.get('email')
        guide['telephone'] = user.get('telephone')
        if not guide.get('telephone_whatsapp'):
            guide['telephone_whatsapp'] = user.get('telephone_whatsapp') or user.get('telephone')
    guide['profile_completion'] = _compute_profile_completion(guide)
    return {'guide': guide}, 200


def get_public_profile(guide_id_str):
    guide_id = to_object_id(guide_id_str)
    if not guide_id:
        return {'error': 'guide_id invalide'}, 400

    guide = find_guide_by_id(guide_id)
    if not guide or not guide.get('is_validated'):
        return {'error': 'Guide introuvable'}, 404

    stats = review_stats_by_guide_ids({guide_id})
    stat = stats.get(guide_id, {})
    guide['rating'] = stat.get('avg_note', 0)
    guide['reviews_count'] = stat.get('count', 0)
    user = find_user_by_id(guide.get('user_id')) if guide.get('user_id') else None
    if user:
        guide['photo_profil'] = user.get('photo_profil')
        guide['email'] = user.get('email')
        guide['telephone'] = user.get('telephone')
        if not guide.get('telephone_whatsapp'):
            guide['telephone_whatsapp'] = user.get('telephone_whatsapp') or user.get('telephone')
    if not guide.get('specialisation_touristique'):
        guide['specialisation_touristique'] = guide.get('specialite', '')
    guide['profile_completion'] = _compute_profile_completion(guide)
    return {'guide': guide}, 200


def update_my_profile(current_user, payload):
    guide = find_guide_by_user_id(current_user['_id'])
    if not guide:
        return {'error': 'Profil guide introuvable'}, 404

    fields = {}
    user_fields = {}
    if 'description' in payload:
        fields['description'] = payload.get('description', '')
    if 'langues_parlees' in payload:
        fields['langues_parlees'] = payload.get('langues_parlees', [])
    if 'competences' in payload:
        fields['competences'] = payload.get('competences', [])
    if 'prix' in payload:
        prix_val = _to_float(payload.get('prix'))
        if prix_val is None:
            return {'error': 'Prix invalide'}, 400
        fields['prix'] = prix_val
    if 'specialite' in payload:
        specialite = payload.get('specialite')
        if specialite and specialite not in SPECIALTIES_GUIDE:
            return {'error': 'Specialite guide invalide'}, 400
        fields['specialite'] = specialite
    if 'specialisation_touristique' in payload:
        fields['specialisation_touristique'] = str(payload.get('specialisation_touristique') or '').strip()
    if 'experience' in payload:
        exp_val = _to_int(payload.get('experience'))
        if exp_val is None:
            return {'error': 'Experience invalide'}, 400
        fields['experience'] = exp_val
    if 'assurance_professionnelle' in payload:
        fields['assurance_professionnelle'] = str(payload.get('assurance_professionnelle') or '').strip()
    if 'certification_guide' in payload:
        fields['certification_guide'] = str(payload.get('certification_guide') or '').strip()
    if 'experiences_professionnelles' in payload:
        fields['experiences_professionnelles'] = _to_list(payload.get('experiences_professionnelles'))
    if 'licence_guide' in payload:
        fields['licence_guide'] = str(payload.get('licence_guide') or '').strip()
    if 'telephone_whatsapp' in payload:
        fields['telephone_whatsapp'] = str(payload.get('telephone_whatsapp') or '').strip()
        user_fields['telephone_whatsapp'] = fields['telephone_whatsapp']
    if 'email' in payload:
        next_email = str(payload.get('email') or '').strip().lower()
        if not next_email:
            return {'error': 'Email invalide'}, 400
        existing = find_user_by_email(next_email)
        if existing and existing.get('_id') != current_user.get('_id'):
            return {'error': 'Email deja utilise'}, 400
        user_fields['email'] = next_email
    if 'password' in payload:
        next_password = str(payload.get('password') or '').strip()
        if not next_password:
            return {'error': 'Mot de passe invalide'}, 400
        user_fields['password'] = next_password

    final_whatsapp = (fields.get('telephone_whatsapp') or guide.get('telephone_whatsapp') or "").strip()
    if not final_whatsapp:
        return {'error': 'Le contact WhatsApp est obligatoire pour un guide'}, 400

    if not fields and not user_fields:
        return {'error': 'Aucune donnee a mettre a jour'}, 400

    if fields:
        update_guide_fields(guide['_id'], fields)
    if user_fields:
        update_user(current_user['_id'], user_fields)
    updated = find_guide_by_id(guide['_id'])
    if not updated.get('specialisation_touristique'):
        updated['specialisation_touristique'] = updated.get('specialite', '')
    updated_user = find_user_by_id(updated.get('user_id')) if updated.get('user_id') else None
    if updated_user:
        updated['email'] = updated_user.get('email')
        updated['telephone'] = updated_user.get('telephone')
        if not updated.get('telephone_whatsapp'):
            updated['telephone_whatsapp'] = updated_user.get('telephone_whatsapp') or updated_user.get('telephone')
    updated['profile_completion'] = _compute_profile_completion(updated)
    return {'guide': updated}, 200


def add_gallery_photo(current_user, photo_url):
    guide = find_guide_by_user_id(current_user['_id'])
    if not guide:
        return {'error': 'Profil guide introuvable'}, 404

    append_gallery_photo(guide['_id'], photo_url)
    updated = find_guide_by_id(guide['_id'])
    return {'guide': updated}, 200


def delete_gallery_photo(current_user, photo_url):
    guide = find_guide_by_user_id(current_user['_id'])
    if not guide:
        return {'error': 'Profil guide introuvable'}, 404

    remove_gallery_photo(guide['_id'], photo_url)
    updated = find_guide_by_id(guide['_id'])
    return {'guide': updated}, 200


def update_gallery_order(current_user, gallery):
    guide = find_guide_by_user_id(current_user['_id'])
    if not guide:
        return {'error': 'Profil guide introuvable'}, 404

    update_guide_fields(guide['_id'], {'gallery': gallery})
    updated = find_guide_by_id(guide['_id'])
    return {'guide': updated}, 200
