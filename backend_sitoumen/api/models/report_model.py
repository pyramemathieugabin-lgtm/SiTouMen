from api.services.mongo import reports_col


def create_report(document):
    return reports_col().insert_one(document)


def list_reports():
    return list(reports_col().find().sort('created_at', -1))


def update_report_status(report_id, status):
    return reports_col().update_one({'_id': report_id}, {'$set': {'statut': status}})
