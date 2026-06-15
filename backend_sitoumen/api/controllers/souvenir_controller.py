from datetime import datetime

from api.controllers.base_controller import to_object_id
from api.models.souvenir_model import (
    append_souvenir_photo,
    create_souvenir,
    add_souvenir_comment,
    delete_souvenir,
    find_souvenir_by_id,
    list_public_souvenirs as list_public_souvenirs_model,
    list_souvenirs_by_touriste,
    remove_souvenir_photo,
    update_souvenir_fields,
)
from api.models.user_model import find_user_by_id


def _serialize_author(user_doc):
    if not user_doc:
        return None
    return {
        "id": user_doc.get("_id"),
        "nom": user_doc.get("nom"),
        "prenom": user_doc.get("prenom"),
        "photo_profil": user_doc.get("photo_profil"),
        "role": user_doc.get("role"),
    }


def _attach_author(souvenir):
    if not souvenir:
        return souvenir
    touriste_id = souvenir.get("touriste_id")
    if not touriste_id:
        souvenir["author"] = None
        return souvenir
    tourist = find_user_by_id(touriste_id)
    souvenir["author"] = _serialize_author(tourist)
    return souvenir


def list_my_souvenirs(current_user):
    return {"souvenirs": list_souvenirs_by_touriste(current_user["_id"])}, 200


def create_my_souvenir(current_user, payload):
    titre = str(payload.get("titre") or payload.get("nom") or "").strip()
    description = str(payload.get("description") or "").strip()
    visibilite = str(payload.get("visibilite") or "prive").strip().lower()
    date_souvenir = payload.get("date_souvenir") or ""
    lieu = str(payload.get("lieu") or "").strip()
    if not titre or not description:
        return {"error": "titre et description sont obligatoires"}, 400
    if visibilite not in {"public", "prive"}:
        return {"error": "visibilite invalide"}, 400

    doc = {
        "touriste_id": current_user["_id"],
        "titre": titre,
        "description": description,
        "visibilite": visibilite,
        "date_souvenir": date_souvenir,
        "lieu": lieu,
        "photos": payload.get("photos", []),
        "likes_count": 0,
        "liked_by": [],
        "comments_count": 0,
        "comments": [],
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }
    inserted = create_souvenir(doc)
    created = find_souvenir_by_id(inserted.inserted_id)
    return {"souvenir": created}, 201


def update_my_souvenir(current_user, souvenir_id_str, payload):
    souvenir_id = to_object_id(souvenir_id_str)
    if not souvenir_id:
        return {"error": "souvenir_id invalide"}, 400

    souvenir = find_souvenir_by_id(souvenir_id)
    if not souvenir:
        return {"error": "Souvenir introuvable"}, 404

    if souvenir.get("touriste_id") != current_user["_id"]:
        return {"error": "Acces refuse"}, 403

    fields = {}
    if "titre" in payload or "nom" in payload:
        fields["titre"] = str(payload.get("titre") or payload.get("nom") or "").strip()
    if "description" in payload:
        fields["description"] = str(payload.get("description") or "").strip()
    if "visibilite" in payload:
        visibilite = str(payload.get("visibilite") or "").strip().lower()
        if visibilite not in {"public", "prive"}:
            return {"error": "visibilite invalide"}, 400
        fields["visibilite"] = visibilite
    if "date_souvenir" in payload:
        fields["date_souvenir"] = payload.get("date_souvenir") or ""
    if "lieu" in payload:
        fields["lieu"] = str(payload.get("lieu") or "").strip()
    if "photos" in payload:
        fields["photos"] = payload.get("photos") or []

    if not fields:
        return {"error": "Aucune donnee a mettre a jour"}, 400

    fields["updated_at"] = datetime.utcnow()
    update_souvenir_fields(souvenir_id, fields)
    updated = find_souvenir_by_id(souvenir_id)
    return {"souvenir": updated}, 200


def add_souvenir_photo(current_user, souvenir_id_str, photo_url):
    souvenir_id = to_object_id(souvenir_id_str)
    if not souvenir_id:
        return {"error": "souvenir_id invalide"}, 400

    souvenir = find_souvenir_by_id(souvenir_id)
    if not souvenir:
        return {"error": "Souvenir introuvable"}, 404

    if souvenir.get("touriste_id") != current_user["_id"]:
        return {"error": "Acces refuse"}, 403

    append_souvenir_photo(souvenir_id, photo_url)
    updated = find_souvenir_by_id(souvenir_id)
    return {"souvenir": updated}, 200


def delete_souvenir_photo(current_user, souvenir_id_str, photo_url):
    souvenir_id = to_object_id(souvenir_id_str)
    if not souvenir_id:
        return {"error": "souvenir_id invalide"}, 400

    souvenir = find_souvenir_by_id(souvenir_id)
    if not souvenir:
        return {"error": "Souvenir introuvable"}, 404

    if souvenir.get("touriste_id") != current_user["_id"]:
        return {"error": "Acces refuse"}, 403

    remove_souvenir_photo(souvenir_id, photo_url)
    updated = find_souvenir_by_id(souvenir_id)
    return {"souvenir": updated}, 200


def delete_my_souvenir(current_user, souvenir_id_str):
    souvenir_id = to_object_id(souvenir_id_str)
    if not souvenir_id:
        return {"error": "souvenir_id invalide"}, 400

    souvenir = find_souvenir_by_id(souvenir_id)
    if not souvenir:
        return {"error": "Souvenir introuvable"}, 404

    if souvenir.get("touriste_id") != current_user["_id"]:
        return {"error": "Acces refuse"}, 403

    delete_souvenir(souvenir_id)
    return {"message": "Souvenir supprime"}, 200


def get_public_souvenir(souvenir_id_str):
    souvenir_id = to_object_id(souvenir_id_str)
    if not souvenir_id:
        return {"error": "souvenir_id invalide"}, 400

    souvenir = find_souvenir_by_id(souvenir_id)
    if not souvenir or souvenir.get("visibilite") != "public":
        return {"error": "Souvenir introuvable"}, 404

    return {"souvenir": _attach_author(souvenir)}, 200


def list_public_souvenirs(limit=0):
    souvenirs = list_public_souvenirs_model(limit=limit)
    return {"souvenirs": [_attach_author(item) for item in souvenirs]}, 200


def toggle_visibility(current_user, souvenir_id_str):
    souvenir_id = to_object_id(souvenir_id_str)
    if not souvenir_id:
        return {"error": "souvenir_id invalide"}, 400

    souvenir = find_souvenir_by_id(souvenir_id)
    if not souvenir:
        return {"error": "Souvenir introuvable"}, 404

    if souvenir.get("touriste_id") != current_user["_id"]:
        return {"error": "Acces refuse"}, 403

    next_visibilite = "public" if souvenir.get("visibilite") != "public" else "prive"
    update_souvenir_fields(souvenir_id, {"visibilite": next_visibilite, "updated_at": datetime.utcnow()})
    updated = find_souvenir_by_id(souvenir_id)
    return {"souvenir": updated}, 200


def toggle_like(current_user, souvenir_id_str):
    souvenir_id = to_object_id(souvenir_id_str)
    if not souvenir_id:
        return {"error": "souvenir_id invalide"}, 400

    souvenir = find_souvenir_by_id(souvenir_id)
    if not souvenir or souvenir.get("visibilite") != "public":
        return {"error": "Souvenir introuvable"}, 404

    user_id = current_user["_id"]
    liked_by = set(souvenir.get("liked_by") or [])
    if user_id in liked_by:
        liked_by.remove(user_id)
    else:
        liked_by.add(user_id)

    update_souvenir_fields(
        souvenir_id,
        {
            "liked_by": list(liked_by),
            "likes_count": len(liked_by),
            "updated_at": datetime.utcnow(),
        },
    )
    updated = find_souvenir_by_id(souvenir_id)
    return {"souvenir": updated}, 200


def add_public_comment(current_user, souvenir_id_str, payload):
    souvenir_id = to_object_id(souvenir_id_str)
    if not souvenir_id:
        return {"error": "souvenir_id invalide"}, 400

    souvenir = find_souvenir_by_id(souvenir_id)
    if not souvenir or souvenir.get("visibilite") != "public":
        return {"error": "Souvenir introuvable"}, 404

    content = str(payload.get("contenu") or "").strip()
    if not content:
        return {"error": "contenu manquant"}, 400

    user_label = f"{current_user.get('prenom', '')} {current_user.get('nom', '')}".strip() or "Utilisateur"
    comment = {
        "id": datetime.utcnow().timestamp(),
        "user_id": current_user["_id"],
        "user_name": user_label,
        "contenu": content,
        "created_at": datetime.utcnow(),
    }

    add_souvenir_comment(souvenir_id, comment)
    updated = find_souvenir_by_id(souvenir_id)
    return {"souvenir": updated}, 201


def delete_public_comment(current_user, souvenir_id_str, comment_id):
    souvenir_id = to_object_id(souvenir_id_str)
    if not souvenir_id:
        return {"error": "souvenir_id invalide"}, 400

    souvenir = find_souvenir_by_id(souvenir_id)
    if not souvenir or souvenir.get("visibilite") != "public":
        return {"error": "Souvenir introuvable"}, 404

    comments = souvenir.get("comments") or []
    target = next((c for c in comments if str(c.get("id")) == str(comment_id)), None)
    if not target:
        return {"error": "Commentaire introuvable"}, 404

    if str(target.get("user_id")) != str(current_user["_id"]):
        return {"error": "Acces refuse"}, 403

    update_souvenir_fields(
        souvenir_id,
        {
            "comments": [c for c in comments if str(c.get("id")) != str(comment_id)],
            "comments_count": max(0, int(souvenir.get("comments_count") or len(comments)) - 1),
            "updated_at": datetime.utcnow(),
        },
    )
    updated = find_souvenir_by_id(souvenir_id)
    return {"souvenir": updated}, 200
