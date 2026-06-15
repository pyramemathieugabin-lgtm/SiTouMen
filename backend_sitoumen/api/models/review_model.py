from api.services.mongo import reviews_col


def create_review(document):
    return reviews_col().insert_one(document)


def list_reviews_by_guide(guide_id, limit=10):
    return list(reviews_col().find({'guide_id': guide_id}).sort('created_at', -1).limit(limit))


def list_all_reviews_by_guide(guide_id):
    return list(reviews_col().find({'guide_id': guide_id}))


def review_stats_by_guide_ids(guide_ids):
    if not guide_ids:
        return {}

    pipeline = [
        {'$match': {'guide_id': {'$in': list(guide_ids)}}},
        {
            '$group': {
                '_id': '$guide_id',
                'avg_note': {'$avg': '$note'},
                'count': {'$sum': 1},
            }
        },
    ]
    stats = {}
    for doc in reviews_col().aggregate(pipeline):
        stats[doc['_id']] = {
            'avg_note': float(doc.get('avg_note') or 0),
            'count': int(doc.get('count') or 0),
        }
    return stats
