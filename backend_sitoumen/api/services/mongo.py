from datetime import datetime

from django.conf import settings
from pymongo import ASCENDING, DESCENDING, MongoClient, GEOSPHERE

_client = None
_db = None


def get_db():
    global _client, _db
    if _db is None:
        _client = MongoClient(settings.MONGODB_URI)
        _db = _client[settings.MONGODB_DB_NAME]
    return _db


def users_col():
    return get_db()['users']


def guides_col():
    return get_db()['guides']


def visits_col():
    return get_db()['visit_requests']


def messages_col():
    return get_db()['messages']


def direct_messages_col():
    return get_db()['direct_messages']


def reports_col():
    return get_db()['reports']


def reviews_col():
    return get_db()['reviews']


def circuits_col():
    return get_db()['circuits']


def guide_sites_col():
    return get_db()['guide_sites']


def admin_tourist_sites_col():
    return get_db()['admin_tourist_sites']


def souvenirs_col():
    return get_db()['souvenirs']


def ensure_indexes():
    # users: unicite email + filtres courants d'authentification
    users_col().create_index([('email', ASCENDING)], unique=True, name='uniq_users_email')
    users_col().create_index([('role', ASCENDING)], name='idx_users_role')
    users_col().create_index([('is_active', ASCENDING)], name='idx_users_is_active')
    users_col().create_index([('tokens', ASCENDING)], name='idx_users_tokens')

    # guides: recherche touriste et validation admin
    guides_col().create_index([('is_validated', ASCENDING)], name='idx_guides_is_validated')
    guides_col().create_index([('localisation', ASCENDING)], name='idx_guides_localisation')
    guides_col().create_index([('specialite', ASCENDING)], name='idx_guides_specialite')
    guides_col().create_index([('langues_parlees', ASCENDING)], name='idx_guides_langues_parlees')
    guides_col().create_index([('user_id', ASCENDING)], unique=True, name='uniq_guides_user_id')
    guides_col().create_index([('localisation_geo', GEOSPHERE)], name='idx_guides_geo')

    # demandes de visite: listing par acteur + statut
    visits_col().create_index([('touriste_id', ASCENDING), ('created_at', DESCENDING)], name='idx_visits_touriste_created_at')
    visits_col().create_index([('guide_id', ASCENDING), ('created_at', DESCENDING)], name='idx_visits_guide_created_at')
    visits_col().create_index([('statut', ASCENDING)], name='idx_visits_statut')
    visits_col().create_index([('paid', ASCENDING)], name='idx_visits_paid')

    # messages: fil de discussion par demande de visite
    messages_col().create_index([('visit_request_id', ASCENDING), ('created_at', ASCENDING)], name='idx_messages_visit_created_at')
    messages_col().create_index([('sender_id', ASCENDING)], name='idx_messages_sender_id')
    direct_messages_col().create_index([('conversation_key', ASCENDING), ('created_at', ASCENDING)], name='idx_direct_messages_conversation_created_at')
    direct_messages_col().create_index([('participant_ids', ASCENDING)], name='idx_direct_messages_participants')
    direct_messages_col().create_index([('receiver_id', ASCENDING), ('created_at', DESCENDING)], name='idx_direct_messages_receiver_created_at')

    # avis: par guide
    reviews_col().create_index([('guide_id', ASCENDING), ('created_at', DESCENDING)], name='idx_reviews_guide_created_at')
    reviews_col().create_index([('touriste_id', ASCENDING)], name='idx_reviews_touriste_id')

    # signalements: suivi admin
    reports_col().create_index([('statut', ASCENDING), ('created_at', DESCENDING)], name='idx_reports_statut_created_at')
    reports_col().create_index([('created_by', ASCENDING)], name='idx_reports_created_by')

    # circuits: gestion par guide + filtre public
    circuits_col().create_index([('guide_id', ASCENDING), ('created_at', DESCENDING)], name='idx_circuits_guide_created_at')
    circuits_col().create_index([('statut', ASCENDING)], name='idx_circuits_statut')
    circuits_col().create_index([('localisation', ASCENDING)], name='idx_circuits_localisation')

    # sites touristiques du guide: base de construction des circuits
    guide_sites_col().create_index([('guide_id', ASCENDING), ('created_at', DESCENDING)], name='idx_guide_sites_guide_created_at')
    guide_sites_col().create_index([('nom', ASCENDING)], name='idx_guide_sites_nom')
    guide_sites_col().create_index([('localisation', ASCENDING)], name='idx_guide_sites_localisation')
    guide_sites_col().create_index([('admin_site_id', ASCENDING)], name='idx_guide_sites_admin_site_id')

    # catalogue de sites touristiques admin
    admin_tourist_sites_col().create_index([('nom', ASCENDING)], name='idx_admin_sites_nom')
    admin_tourist_sites_col().create_index([('localisation', ASCENDING)], name='idx_admin_sites_localisation')
    admin_tourist_sites_col().create_index([('created_at', DESCENDING)], name='idx_admin_sites_created_at')

    # souvenirs: album touriste
    souvenirs_col().create_index([('touriste_id', ASCENDING), ('created_at', DESCENDING)], name='idx_souvenirs_touriste_created_at')


def initialize_database():
    db = get_db()
    db['app_meta'].update_one(
        {'_id': 'bootstrap'},
        {
            '$setOnInsert': {
                'created_at': datetime.utcnow(),
                'database_name': settings.MONGODB_DB_NAME,
            },
            '$set': {'last_init_at': datetime.utcnow()},
        },
        upsert=True,
    )


def seed_default_admin():
    admin_email = 'admin@sitoumen.mg'
    existing = users_col().find_one({'email': admin_email})
    if existing:
        return
    users_col().insert_one(
        {
            'role': 'admin',
            'nom': 'Admin',
            'prenom': 'Sitoumen',
            'email': admin_email,
            'telephone': '0000000000',
            'password': 'admin123',
            'is_active': True,
            'tokens': [],
            'is_validated': True,
            'created_at': datetime.utcnow(),
        }
    )
