from api.services.mongo import guides_col


def create_guide(document):
    return guides_col().insert_one(document)


def find_guide_by_id(guide_id):
    return guides_col().find_one({'_id': guide_id})


def find_guide_by_user_id(user_id):
    return guides_col().find_one({'user_id': user_id})


def list_validated_guides():
    return list(guides_col().find({'is_validated': True}))


def list_all_guides():
    return list(guides_col().find().sort('created_at', -1))


def list_pending_guides():
    return list(guides_col().find({'is_validated': False}).sort('created_at', -1))


def validate_guide(guide_id):
    return guides_col().update_one({'_id': guide_id}, {'$set': {'is_validated': True}})


def update_guide_fields(guide_id, fields):
    return guides_col().update_one({'_id': guide_id}, {'$set': fields})


def append_gallery_photo(guide_id, photo_url):
    return guides_col().update_one({'_id': guide_id}, {'$push': {'gallery': photo_url}})


def remove_gallery_photo(guide_id, photo_url):
    return guides_col().update_one({'_id': guide_id}, {'$pull': {'gallery': photo_url}})
