from bson import ObjectId


def to_object_id(value):
    try:
        return ObjectId(value)
    except Exception:
        return None
