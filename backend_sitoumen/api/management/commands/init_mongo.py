from django.core.management.base import BaseCommand

from api.services.mongo import ensure_indexes, get_db, initialize_database, seed_default_admin


class Command(BaseCommand):
    help = 'Initialise MongoDB (sitoumen_db), cree les collections et les index.'

    def add_arguments(self, parser):
        parser.add_argument(
            '--seed-admin',
            action='store_true',
            help='Cree le compte administrateur de demonstration.',
        )

    def handle(self, *args, **options):
        db = get_db()
        initialize_database()
        if options['seed_admin']:
            seed_default_admin()
        ensure_indexes()

        collections = db.list_collection_names()
        self.stdout.write(self.style.SUCCESS(f"MongoDB initialisee sur la base: {db.name}"))
        self.stdout.write(self.style.SUCCESS(f"Collections detectees: {', '.join(collections)}"))

        index_summary = []
        for collection_name in ['users', 'guides', 'visit_requests', 'messages', 'reports']:
            idx_names = list(db[collection_name].index_information().keys())
            index_summary.append(f"{collection_name}: {', '.join(idx_names)}")

        self.stdout.write(self.style.SUCCESS('Indexes MongoDB:'))
        for line in index_summary:
            self.stdout.write(f"- {line}")
