from api.services.mongo import users_col


def create_user(document):
    return users_col().insert_one(document)


def find_user_by_email(email):
    return users_col().find_one({'email': email})


def find_active_user_by_credentials(email, password):
    return users_col().find_one({'email': email, 'password': password, 'is_active': True})


def find_user_by_id(user_id):
    return users_col().find_one({'_id': user_id})


def find_users_by_ids(user_ids):
    if not user_ids:
        return []
    return list(users_col().find({'_id': {'$in': list(user_ids)}}))


def list_users():
    return list(users_col().find())


def list_users_without_sensitive():
    users = list_users()
    for user in users:
        user.pop('password', None)
        user.pop('tokens', None)
    return users


def update_user(user_id, updates):
    return users_col().update_one({'_id': user_id}, {'$set': updates})


def set_guide_validation(user_id, value):
    return update_user(user_id, {'is_validated': value})


def append_token(user_id, token):
    return users_col().update_one({'_id': user_id}, {'$push': {'tokens': token}})


def remove_token(user_id, token):
    return users_col().update_one({'_id': user_id}, {'$pull': {'tokens': token}})
