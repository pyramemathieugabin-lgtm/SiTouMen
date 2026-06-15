from datetime import datetime

from api.controllers.base_controller import to_object_id
from api.models.report_model import create_report, list_reports, update_report_status


def create_user_report(current_user, payload):
    cible = payload.get('cible')
    motif = payload.get('motif')
    if not cible or not motif:
        return {'error': 'cible et motif sont obligatoires'}, 400

    doc = {
        'cible': cible,
        'motif': motif,
        'statut': 'a_traiter',
        'created_by': current_user['_id'],
        'created_at': datetime.utcnow(),
    }
    inserted = create_report(doc)
    return {'message': 'Signalement cree', 'report_id': str(inserted.inserted_id)}, 201


def get_reports():
    return {'reports': list_reports()}, 200


def set_report_status(report_id_str, payload):
    statut = payload.get('statut')
    if statut not in {'a_traiter', 'traite'}:
        return {'error': "statut doit etre 'a_traiter' ou 'traite'"}, 400

    report_id = to_object_id(report_id_str)
    if not report_id:
        return {'error': 'report_id invalide'}, 400

    result = update_report_status(report_id, statut)
    if result.matched_count == 0:
        return {'error': 'Signalement introuvable'}, 404

    return {'message': 'Signalement mis a jour'}, 200
