from api.services.mongo import direct_messages_col


def create_direct_message(document):
    return direct_messages_col().insert_one(document)


def list_direct_messages_between(user_a_id, user_b_id):
    return list(
        direct_messages_col()
        .find({'participant_ids': {'$all': [user_a_id, user_b_id]}})
        .sort('created_at', 1)
    )


def list_direct_messages_for_user(user_id):
    return list(
        direct_messages_col()
        .find({'participant_ids': user_id})
        .sort('created_at', -1)
    )


def has_direct_message_from_to(sender_id, receiver_id):
    return direct_messages_col().find_one({'sender_id': sender_id, 'receiver_id': receiver_id}) is not None


def mark_direct_messages_read(sender_id, receiver_id):
    return direct_messages_col().update_many(
        {
            'sender_id': sender_id,
            'receiver_id': receiver_id,
            'read_by': {'$ne': receiver_id},
        },
        {'$addToSet': {'read_by': receiver_id}},
    )

