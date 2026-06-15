from api.services.mongo import souvenirs_col


def create_souvenir(document):
    return souvenirs_col().insert_one(document)


def find_souvenir_by_id(souvenir_id):
    return souvenirs_col().find_one({'_id': souvenir_id})


def list_souvenirs_by_touriste(touriste_id):
    return list(souvenirs_col().find({'touriste_id': touriste_id}).sort('created_at', -1))


def list_public_souvenirs(limit=0):
    query = souvenirs_col().find({'visibilite': 'public'}).sort('created_at', -1)
    if limit and int(limit) > 0:
        query = query.limit(int(limit))
    return list(query)


def update_souvenir_fields(souvenir_id, fields):
    return souvenirs_col().update_one({'_id': souvenir_id}, {'$set': fields})


def delete_souvenir(souvenir_id):
    return souvenirs_col().delete_one({'_id': souvenir_id})


def append_souvenir_photo(souvenir_id, photo_url):
    return souvenirs_col().update_one({'_id': souvenir_id}, {'$push': {'photos': photo_url}})


def remove_souvenir_photo(souvenir_id, photo_url):
    return souvenirs_col().update_one({'_id': souvenir_id}, {'$pull': {'photos': photo_url}})


def add_souvenir_comment(souvenir_id, comment):
    return souvenirs_col().update_one(
        {'_id': souvenir_id},
        {
            '$push': {'comments': comment},
            '$inc': {'comments_count': 1},
        },
    )
