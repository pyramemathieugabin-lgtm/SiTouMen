from api.services.mongo import circuits_col


def create_circuit(document):
    return circuits_col().insert_one(document)


def find_circuit_by_id(circuit_id):
    return circuits_col().find_one({'_id': circuit_id})


def list_circuits(filters=None):
    query = filters or {}
    return list(circuits_col().find(query).sort('created_at', -1))


def list_circuits_sorted_by_date(filters=None, limit=None):
    query = filters or {}
    cursor = circuits_col().find(query).sort('created_at', -1)
    if isinstance(limit, int) and limit > 0:
        cursor = cursor.limit(limit)
    return list(cursor)


def list_circuits_by_guide(guide_id):
    return list(circuits_col().find({'guide_id': guide_id}).sort('created_at', -1))


def update_circuit_fields(circuit_id, fields):
    return circuits_col().update_one({'_id': circuit_id}, {'$set': fields})


def delete_circuit(circuit_id):
    return circuits_col().delete_one({'_id': circuit_id})


def append_circuit_photo(circuit_id, photo_url):
    return circuits_col().update_one({'_id': circuit_id}, {'$push': {'photos': photo_url}})


def remove_circuit_photo(circuit_id, photo_url):
    return circuits_col().update_one({'_id': circuit_id}, {'$pull': {'photos': photo_url}})
