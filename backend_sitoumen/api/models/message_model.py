from api.services.mongo import messages_col


def create_message(document):
    return messages_col().insert_one(document)


def list_messages_for_visit(visit_request_id):
    return list(messages_col().find({'visit_request_id': visit_request_id}).sort('created_at', 1))


def mark_messages_read(visit_request_id, user_id):
    return messages_col().update_many(
        {'visit_request_id': visit_request_id, 'read_by': {'$ne': user_id}},
        {'$addToSet': {'read_by': user_id}}
    )


def count_unread_for_user(visit_request_id, user_id):
    return messages_col().count_documents({'visit_request_id': visit_request_id, 'read_by': {'$ne': user_id}})
