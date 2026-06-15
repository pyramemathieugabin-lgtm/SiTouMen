from api.services.mongo import visits_col


def create_visit_request(document):
    return visits_col().insert_one(document)


def find_visit_by_id(request_id):
    return visits_col().find_one({'_id': request_id})


def list_visits_by_query(query):
    return list(visits_col().find(query).sort('created_at', -1))


def list_visits_by_date(date_visite, statut=None):
    query = {'date_visite': date_visite}
    if statut:
        query['statut'] = statut
    return list(visits_col().find(query))


def update_visit_status(request_id, guide_id, status):
    return visits_col().update_one({'_id': request_id, 'guide_id': guide_id}, {'$set': {'statut': status}})


def update_visit_paid(request_id, guide_id, paid):
    return visits_col().update_one({'_id': request_id, 'guide_id': guide_id}, {'$set': {'paid': paid}})


def distinct_tourist_ids_with_reservations():
    return [tourist_id for tourist_id in visits_col().distinct('touriste_id') if tourist_id]
