from datetime import datetime

from api.controllers.base_controller import to_object_id
from api.models.guide_model import find_guide_by_id
from api.models.review_model import create_review, list_all_reviews_by_guide, list_reviews_by_guide


def create_review_for_guide(current_user, payload):
    guide_id_str = payload.get('guide_id')
    note = payload.get('note')
    commentaire = payload.get('commentaire', '').strip()

    if not guide_id_str or note is None:
        return {'error': 'guide_id et note sont obligatoires'}, 400

    guide_id = to_object_id(guide_id_str)
    if not guide_id:
        return {'error': 'guide_id invalide'}, 400

    guide = find_guide_by_id(guide_id)
    if not guide:
        return {'error': 'Guide introuvable'}, 404

    try:
        note_val = int(note)
    except (TypeError, ValueError):
        return {'error': 'Note invalide'}, 400

    if note_val < 1 or note_val > 5:
        return {'error': 'La note doit etre entre 1 et 5'}, 400

    if not commentaire:
        return {'error': 'Commentaire obligatoire'}, 400

    doc = {
        'guide_id': guide_id,
        'touriste_id': current_user['_id'],
        'touriste_nom': current_user.get('nom', ''),
        'touriste_prenom': current_user.get('prenom', ''),
        'note': note_val,
        'commentaire': commentaire,
        'created_at': datetime.utcnow(),
    }
    inserted = create_review(doc)
    return {'message': 'Avis ajoute', 'review_id': str(inserted.inserted_id)}, 201


def list_reviews_for_guide(guide_id_str, limit=10):
    guide_id = to_object_id(guide_id_str)
    if not guide_id:
        return {'error': 'guide_id invalide'}, 400

    guide = find_guide_by_id(guide_id)
    if not guide:
        return {'error': 'Guide introuvable'}, 404

    reviews = list_reviews_by_guide(guide_id, limit=limit)
    all_reviews = list_all_reviews_by_guide(guide_id)
    if all_reviews:
        avg = sum([r.get('note', 0) for r in all_reviews]) / len(all_reviews)
    else:
        avg = 0

    return {
        'reviews': reviews,
        'average': round(avg, 2) if avg else 0,
        'count': len(all_reviews),
    }, 200
