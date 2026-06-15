from api.services.mongo import admin_tourist_sites_col


def create_admin_tourist_site(document):
    return admin_tourist_sites_col().insert_one(document)


def find_admin_tourist_site_by_id(site_id):
    return admin_tourist_sites_col().find_one({"_id": site_id})


def list_admin_tourist_sites():
    return list(admin_tourist_sites_col().find().sort("created_at", -1))


def update_admin_tourist_site_fields(site_id, fields):
    return admin_tourist_sites_col().update_one({"_id": site_id}, {"$set": fields})


def delete_admin_tourist_site(site_id):
    return admin_tourist_sites_col().delete_one({"_id": site_id})
