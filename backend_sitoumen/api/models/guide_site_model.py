from api.services.mongo import guide_sites_col


def create_guide_site(document):
    return guide_sites_col().insert_one(document)


def find_guide_site_by_id(site_id):
    return guide_sites_col().find_one({"_id": site_id})


def list_guide_sites_by_guide(guide_id):
    return list(guide_sites_col().find({"guide_id": guide_id}).sort("created_at", -1))


def list_guide_sites_by_ids_for_guide(guide_id, site_ids):
    return list(guide_sites_col().find({"guide_id": guide_id, "_id": {"$in": site_ids}}))


def list_guide_sites_for_guides(guide_ids, limit=None):
    query = {"guide_id": {"$in": guide_ids}}
    cursor = guide_sites_col().find(query).sort("created_at", -1)
    if isinstance(limit, int) and limit > 0:
        cursor = cursor.limit(limit)
    return list(cursor)


def update_guide_site_fields(site_id, fields):
    return guide_sites_col().update_one({"_id": site_id}, {"$set": fields})


def delete_guide_site(site_id):
    return guide_sites_col().delete_one({"_id": site_id})
