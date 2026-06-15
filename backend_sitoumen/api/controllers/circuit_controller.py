from datetime import datetime

from api.controllers.base_controller import to_object_id
from api.models.circuit_model import (
    append_circuit_photo,
    create_circuit,
    delete_circuit,
    find_circuit_by_id,
    list_circuits_sorted_by_date,
    list_circuits_by_guide,
    remove_circuit_photo,
    update_circuit_fields,
)
from api.models.guide_model import find_guide_by_id, find_guide_by_user_id, list_validated_guides
from api.models.user_model import find_user_by_id
from api.models.admin_tourist_site_model import (
    create_admin_tourist_site,
    delete_admin_tourist_site,
    find_admin_tourist_site_by_id,
    list_admin_tourist_sites,
    update_admin_tourist_site_fields,
)
from api.models.guide_site_model import (
    create_guide_site,
    delete_guide_site,
    find_guide_site_by_id,
    list_guide_sites_for_guides,
    list_guide_sites_by_guide,
    list_guide_sites_by_ids_for_guide,
    update_guide_site_fields,
)


STATUTS_CIRCUIT = {"actif", "inactif"}


def _to_float(value):
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def _to_list_of_strings(value):
    if isinstance(value, list):
        return [str(item).strip() for item in value if str(item).strip()]
    if value is None:
        return []
    text = str(value).strip()
    if not text:
        return []
    return [item.strip() for item in text.split(",") if item.strip()]


def _normalize_lieux_visite(raw_lieux):
    if not isinstance(raw_lieux, list) or len(raw_lieux) == 0:
        return None, "Veuillez ajouter au moins une chose a visiter."

    normalized = []
    for index, raw in enumerate(raw_lieux, start=1):
        if not isinstance(raw, dict):
            return None, f"Element invalide a la position {index}."
        nom = str(raw.get("nom") or raw.get("nom_lieu") or "").strip()
        description = str(raw.get("description") or "").strip()
        photos = _to_list_of_strings(raw.get("photos") or raw.get("images"))
        if not nom:
            return None, f"Le nom de la chose a visiter est obligatoire (position {index})."
        if len(photos) == 0:
            return None, f"Veuillez ajouter au moins une photo pour '{nom}'."
        normalized.append({"nom": nom, "description": description, "photos": photos})
    return normalized, None


def _normalize_admin_site_document(payload):
    nom = str(payload.get("nom") or payload.get("nom_site") or "").strip()
    photo_site = str(payload.get("photo_site") or payload.get("photo") or "").strip()
    categories = _to_list_of_strings(payload.get("categories") or payload.get("types"))
    description = str(payload.get("description") or payload.get("interet_principal") or "").strip()
    localisation = str(payload.get("localisation") or "").strip()
    localisation_url = str(payload.get("localisation_url") or payload.get("localisation_drive") or "").strip()
    localisation_lat = _to_float(payload.get("localisation_lat"))
    localisation_lng = _to_float(payload.get("localisation_lng"))
    place_id = str(payload.get("place_id") or "").strip()
    maps_url = str(payload.get("maps_url") or "").strip()
    lieux_visite, lieux_error = _normalize_lieux_visite(payload.get("lieux_visite"))
    if lieux_error:
        return None, lieux_error

    if not nom or not photo_site or len(categories) == 0 or not description or not localisation:
        return None, "Veuillez completer toutes les informations du site touristique admin."

    return {
        "nom": nom,
        "photo_site": photo_site,
        "categories": categories,
        "description": description,
        "localisation": localisation,
        "localisation_url": localisation_url,
        "localisation_lat": localisation_lat,
        "localisation_lng": localisation_lng,
        "place_id": place_id,
        "maps_url": maps_url,
        "lieux_visite": lieux_visite,
    }, None


def _normalize_site_document(payload):
    nom = str(payload.get("nom") or payload.get("nom_site") or "").strip()
    description = str(payload.get("description") or "").strip()
    localisation = str(payload.get("localisation") or "").strip()
    duree = str(payload.get("duree_visite") or "").strip()
    prix = _to_float(payload.get("prix_visite"))
    localisation_url = str(payload.get("localisation_url") or payload.get("localisation_drive") or "").strip()
    localisation_lat = _to_float(payload.get("localisation_lat"))
    localisation_lng = _to_float(payload.get("localisation_lng"))
    place_id = str(payload.get("place_id") or "").strip()
    maps_url = str(payload.get("maps_url") or "").strip()

    if not nom or not description or not localisation or not duree or prix is None:
        return None, "Veuillez completer toutes les informations du site touristique."

    return {
        "nom": nom,
        "description": description,
        "localisation": localisation,
        "localisation_url": localisation_url,
        "localisation_lat": localisation_lat,
        "localisation_lng": localisation_lng,
        "place_id": place_id,
        "maps_url": maps_url,
        "prix_visite": prix,
        "duree_visite": duree,
    }, None


def _normalize_site_ids(raw_site_ids):
    if not isinstance(raw_site_ids, list) or len(raw_site_ids) == 0:
        return None, "Veuillez relier au moins un site touristique."

    ordered = []
    seen = set()
    for index, raw in enumerate(raw_site_ids, start=1):
        site_id = to_object_id(raw)
        if not site_id:
            return None, f"site_id invalide a la position {index}."
        key = str(site_id)
        if key in seen:
            continue
        seen.add(key)
        ordered.append(site_id)

    if len(ordered) == 0:
        return None, "Veuillez relier au moins un site touristique."
    return ordered, None


def _build_circuit_sites_for_guide(guide_id, site_ids):
    docs = list_guide_sites_by_ids_for_guide(guide_id, site_ids)
    by_id = {str(doc["_id"]): doc for doc in docs}

    ordered_docs = []
    for site_id in site_ids:
        site_doc = by_id.get(str(site_id))
        if not site_doc:
            return None, "Un ou plusieurs sites touristiques sont introuvables."
        ordered_docs.append(site_doc)

    normalized = []
    for site_doc in ordered_docs:
        normalized.append(
            {
                "site_id": site_doc["_id"],
                "nom": site_doc.get("nom", ""),
                "description": site_doc.get("description", ""),
                "localisation": site_doc.get("localisation", ""),
                "localisation_url": site_doc.get("localisation_url", ""),
                "localisation_lat": site_doc.get("localisation_lat"),
                "localisation_lng": site_doc.get("localisation_lng"),
                "place_id": site_doc.get("place_id", ""),
                "maps_url": site_doc.get("maps_url", ""),
                "photo_site": site_doc.get("photo_site", ""),
                "categories": site_doc.get("categories", []),
                "lieux_visite": site_doc.get("lieux_visite", []),
                "prix_visite": site_doc.get("prix_visite"),
                "duree_visite": site_doc.get("duree_visite", ""),
            }
        )
    return normalized, None


def list_public_circuits(filters):
    validated_guide_ids = [guide.get("_id") for guide in list_validated_guides() if guide.get("_id")]
    if not validated_guide_ids:
        return {"circuits": []}, 200

    query = {"statut": "actif", "guide_id": {"$in": validated_guide_ids}}

    location = str(filters.get("location") or "").strip()
    if location:
        query["localisation"] = {"$regex": location, "$options": "i"}

    max_price = _to_float(filters.get("max_price"))
    if max_price is not None:
        query["prix"] = {"$lte": max_price}

    guide_id_str = str(filters.get("guide_id") or "").strip()
    if guide_id_str:
        guide_id = to_object_id(guide_id_str)
        if guide_id and guide_id in validated_guide_ids:
            query["guide_id"] = guide_id
        else:
            return {"circuits": []}, 200

    raw_limit = filters.get("limit")
    limit = None
    if raw_limit is not None:
        try:
            parsed = int(raw_limit)
            limit = max(1, min(parsed, 20))
        except (TypeError, ValueError):
            return {"error": "Parametre limit invalide"}, 400

    # Tri explicite par date de creation (plus recent d'abord), avec limit optionnel.
    return {"circuits": list_circuits_sorted_by_date(query, limit=limit)}, 200


def get_public_circuit(circuit_id_str):
    circuit_id = to_object_id(circuit_id_str)
    if not circuit_id:
        return {"error": "circuit_id invalide"}, 400

    circuit = find_circuit_by_id(circuit_id)
    if not circuit or circuit.get("statut") != "actif":
        return {"error": "Circuit introuvable"}, 404

    guide_id = circuit.get("guide_id")
    guide = find_guide_by_id(guide_id) if guide_id else None
    if not guide or not guide.get("is_validated"):
        return {"error": "Circuit introuvable"}, 404

    return {"circuit": circuit}, 200


def list_public_guide_sites(filters):
    raw_limit = filters.get("limit")
    limit = None
    if raw_limit is not None:
        try:
            parsed = int(raw_limit)
            limit = max(1, min(parsed, 200))
        except (TypeError, ValueError):
            return {"error": "Parametre limit invalide"}, 400

    validated_guides = [guide for guide in list_validated_guides() if guide.get("_id") and guide.get("is_active") is not False]
    guide_ids = [guide["_id"] for guide in validated_guides]
    if not guide_ids:
        return {"sites_touristiques": []}, 200

    guides_by_id = {str(guide["_id"]): guide for guide in validated_guides}
    sites = list_guide_sites_for_guides(guide_ids, limit=limit)

    public_sites = []
    for site in sites:
        guide = guides_by_id.get(str(site.get("guide_id")))
        public_sites.append(
            {
                **site,
                "guide_nom": guide.get("nom", "") if guide else "",
                "guide_prenom": guide.get("prenom", "") if guide else "",
            }
        )
    return {"sites_touristiques": public_sites}, 200


def get_public_guide_site(site_id_str):
    site_id = to_object_id(site_id_str)
    if not site_id:
        return {"error": "site_id invalide"}, 400

    site = find_guide_site_by_id(site_id)
    if not site:
        return {"error": "Site touristique introuvable"}, 404

    guide = find_guide_by_id(site.get("guide_id")) if site.get("guide_id") else None
    if not guide or not guide.get("is_validated") or guide.get("is_active") is False:
        return {"error": "Site touristique introuvable"}, 404
    user = find_user_by_id(guide.get("user_id")) if guide.get("user_id") else None
    guide_photo = guide.get("photo_profil") or (user.get("photo_profil") if user else "")

    return {
        "site_touristique": {
            **site,
            "guide_id": guide.get("_id"),
            "guide_nom": guide.get("nom", ""),
            "guide_prenom": guide.get("prenom", ""),
            "guide_photo_profil": guide_photo,
        }
    }, 200


def list_admin_tourist_sites_for_admin():
    return {"sites_touristiques": list_admin_tourist_sites()}, 200


def create_admin_tourist_site_entry(current_user, payload):
    normalized, error = _normalize_admin_site_document(payload)
    if error:
        return {"error": error}, 400

    site_doc = {
        **normalized,
        "created_by": current_user.get("_id"),
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }
    inserted = create_admin_tourist_site(site_doc)
    created = find_admin_tourist_site_by_id(inserted.inserted_id)
    return {"site_touristique": created}, 201


def update_admin_tourist_site_entry(current_user, site_id_str, payload):
    site_id = to_object_id(site_id_str)
    if not site_id:
        return {"error": "site_id invalide"}, 400

    existing = find_admin_tourist_site_by_id(site_id)
    if not existing:
        return {"error": "Site touristique admin introuvable"}, 404

    merged = {**existing, **payload}
    normalized, error = _normalize_admin_site_document(merged)
    if error:
        return {"error": error}, 400

    fields = {
        **normalized,
        "updated_at": datetime.utcnow(),
        "updated_by": current_user.get("_id"),
    }
    update_admin_tourist_site_fields(site_id, fields)
    updated = find_admin_tourist_site_by_id(site_id)
    return {"site_touristique": updated}, 200


def delete_admin_tourist_site_entry(site_id_str):
    site_id = to_object_id(site_id_str)
    if not site_id:
        return {"error": "site_id invalide"}, 400

    existing = find_admin_tourist_site_by_id(site_id)
    if not existing:
        return {"error": "Site touristique admin introuvable"}, 404

    delete_admin_tourist_site(site_id)
    return {"message": "Site touristique admin supprime"}, 200


def list_admin_tourist_sites_for_guide():
    return {"sites_touristiques": list_admin_tourist_sites()}, 200


def _build_guide_site_from_admin_payload(payload, existing=None):
    admin_site_id = to_object_id(payload.get("admin_site_id") or (existing or {}).get("admin_site_id"))
    if not admin_site_id:
        return None, "Veuillez selectionner un site touristique admin."

    admin_site = find_admin_tourist_site_by_id(admin_site_id)
    if not admin_site:
        return None, "Site touristique admin introuvable."

    prix_visite = _to_float(payload.get("prix_visite") if "prix_visite" in payload else (existing or {}).get("prix_visite"))
    duree_visite = str(payload.get("duree_visite") if "duree_visite" in payload else (existing or {}).get("duree_visite") or "").strip()
    if prix_visite is None or not duree_visite:
        return None, "Veuillez renseigner le tarif et la duree de visite."

    description_guide = str(payload.get("description_guide") if "description_guide" in payload else (existing or {}).get("description_guide") or payload.get("description") or "").strip()
    if not description_guide:
        return None, "Veuillez renseigner votre description personnalisee."
    description = description_guide or admin_site.get("description", "")

    if "lieux_visite" in payload:
        lieux_input = payload.get("lieux_visite")
    elif existing and existing.get("lieux_visite"):
        lieux_input = existing.get("lieux_visite")
    else:
        lieux_input = [
            {
                "nom": item.get("nom", ""),
                "description": item.get("description", ""),
                "photos": [],
            }
            for item in (admin_site.get("lieux_visite") or [])
        ]

    lieux_visite, lieux_error = _normalize_lieux_visite(lieux_input)
    if lieux_error:
        return None, lieux_error

    photo_site = str(payload.get("photo_site") if "photo_site" in payload else (existing or {}).get("photo_site") or "").strip()
    if not photo_site:
        return None, "La photo principale du site (cote guide) est obligatoire."

    if "/admin_site_photos/" in photo_site:
        return None, "Le guide doit importer sa propre photo principale."

    for chose in lieux_visite:
        for photo in (chose.get("photos") or []):
            if "/admin_site_photos/" in str(photo):
                return None, "Le guide doit importer ses propres photos pour les choses a visiter."

    return {
        "admin_site_id": admin_site.get("_id"),
        "nom": admin_site.get("nom", ""),
        "categories": admin_site.get("categories", []),
        "description_admin": admin_site.get("description", ""),
        "description_guide": description_guide,
        "description": description,
        "photo_site": photo_site,
        "localisation": admin_site.get("localisation", ""),
        "localisation_url": admin_site.get("localisation_url", ""),
        "localisation_lat": admin_site.get("localisation_lat"),
        "localisation_lng": admin_site.get("localisation_lng"),
        "place_id": admin_site.get("place_id", ""),
        "maps_url": admin_site.get("maps_url", ""),
        "lieux_visite": lieux_visite,
        "prix_visite": prix_visite,
        "duree_visite": duree_visite,
    }, None


def list_my_tourist_sites(current_user):
    guide = find_guide_by_user_id(current_user["_id"])
    if not guide:
        return {"error": "Profil guide introuvable"}, 404
    return {"sites_touristiques": list_guide_sites_by_guide(guide["_id"])}, 200


def create_my_tourist_site(current_user, payload):
    guide = find_guide_by_user_id(current_user["_id"])
    if not guide:
        return {"error": "Profil guide introuvable"}, 404

    if payload.get("admin_site_id"):
        normalized, error = _build_guide_site_from_admin_payload(payload)
    else:
        normalized, error = _normalize_site_document(payload)
    if error:
        return {"error": error}, 400

    site_doc = {
        "guide_id": guide["_id"],
        **normalized,
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }
    inserted = create_guide_site(site_doc)
    created = find_guide_site_by_id(inserted.inserted_id)
    return {"site_touristique": created}, 201


def update_my_tourist_site(current_user, site_id_str, payload):
    guide = find_guide_by_user_id(current_user["_id"])
    if not guide:
        return {"error": "Profil guide introuvable"}, 404

    site_id = to_object_id(site_id_str)
    if not site_id:
        return {"error": "site_id invalide"}, 400

    site = find_guide_site_by_id(site_id)
    if not site:
        return {"error": "Site touristique introuvable"}, 404
    if site.get("guide_id") != guide["_id"]:
        return {"error": "Acces refuse"}, 403

    if site.get("admin_site_id") or payload.get("admin_site_id"):
        normalized, error = _build_guide_site_from_admin_payload(payload, site)
    else:
        merged = {**site, **payload}
        normalized, error = _normalize_site_document(merged)
    if error:
        return {"error": error}, 400

    fields = {**normalized, "updated_at": datetime.utcnow()}
    update_guide_site_fields(site_id, fields)
    updated = find_guide_site_by_id(site_id)
    return {"site_touristique": updated}, 200


def delete_my_tourist_site(current_user, site_id_str):
    guide = find_guide_by_user_id(current_user["_id"])
    if not guide:
        return {"error": "Profil guide introuvable"}, 404

    site_id = to_object_id(site_id_str)
    if not site_id:
        return {"error": "site_id invalide"}, 400

    site = find_guide_site_by_id(site_id)
    if not site:
        return {"error": "Site touristique introuvable"}, 404
    if site.get("guide_id") != guide["_id"]:
        return {"error": "Acces refuse"}, 403

    delete_guide_site(site_id)
    return {"message": "Site touristique supprime"}, 200


def list_my_circuits(current_user):
    guide = find_guide_by_user_id(current_user["_id"])
    if not guide:
        return {"error": "Profil guide introuvable"}, 404

    return {"circuits": list_circuits_by_guide(guide["_id"])}, 200


def create_my_circuit(current_user, payload):
    guide = find_guide_by_user_id(current_user["_id"])
    if not guide:
        return {"error": "Profil guide introuvable"}, 404

    required = ["nom", "description", "site_ids", "duree_totale", "programme", "prix", "statut"]
    missing = [field for field in required if not payload.get(field)]
    if missing:
        return {"error": f"Champs obligatoires manquants: {', '.join(missing)}"}, 400

    if payload.get("statut") not in STATUTS_CIRCUIT:
        return {"error": "Statut circuit invalide"}, 400

    prix = _to_float(payload.get("prix"))
    if prix is None:
        return {"error": "Prix du circuit invalide"}, 400

    site_ids, error = _normalize_site_ids(payload.get("site_ids"))
    if error:
        return {"error": error}, 400

    sites, error = _build_circuit_sites_for_guide(guide["_id"], site_ids)
    if error:
        return {"error": error}, 400

    localisation = str(payload.get("localisation") or (sites[0].get("localisation") if sites else "") or "").strip()
    date_creation = payload.get("date_creation") or datetime.utcnow().date().isoformat()

    circuit_doc = {
        "guide_id": guide["_id"],
        "guide_nom": guide.get("nom", ""),
        "guide_prenom": guide.get("prenom", ""),
        "nom": payload.get("nom", "").strip(),
        "description": payload.get("description", "").strip(),
        "site_ids": site_ids,
        "sites": sites,
        "localisation": localisation,
        "duree_totale": payload.get("duree_totale", "").strip(),
        "programme": payload.get("programme", "").strip(),
        "prix": prix,
        "date_creation": date_creation,
        "statut": payload.get("statut"),
        "photos": payload.get("photos", []),
        "created_at": datetime.utcnow(),
        "updated_at": datetime.utcnow(),
    }

    inserted = create_circuit(circuit_doc)
    created = find_circuit_by_id(inserted.inserted_id)
    return {"circuit": created}, 201


def update_my_circuit(current_user, circuit_id_str, payload):
    guide = find_guide_by_user_id(current_user["_id"])
    if not guide:
        return {"error": "Profil guide introuvable"}, 404

    circuit_id = to_object_id(circuit_id_str)
    if not circuit_id:
        return {"error": "circuit_id invalide"}, 400

    circuit = find_circuit_by_id(circuit_id)
    if not circuit:
        return {"error": "Circuit introuvable"}, 404

    if circuit.get("guide_id") != guide["_id"]:
        return {"error": "Acces refuse"}, 403

    fields = {}
    if "nom" in payload:
        fields["nom"] = str(payload.get("nom", "")).strip()
    if "description" in payload:
        fields["description"] = str(payload.get("description", "")).strip()
    if "duree_totale" in payload:
        fields["duree_totale"] = str(payload.get("duree_totale", "")).strip()
    if "programme" in payload:
        fields["programme"] = str(payload.get("programme", "")).strip()
    if "prix" in payload:
        prix = _to_float(payload.get("prix"))
        if prix is None:
            return {"error": "Prix du circuit invalide"}, 400
        fields["prix"] = prix
    if "statut" in payload:
        if payload.get("statut") not in STATUTS_CIRCUIT:
            return {"error": "Statut circuit invalide"}, 400
        fields["statut"] = payload.get("statut")
    if "date_creation" in payload:
        fields["date_creation"] = payload.get("date_creation")
    if "site_ids" in payload:
        site_ids, error = _normalize_site_ids(payload.get("site_ids"))
        if error:
            return {"error": error}, 400
        sites, error = _build_circuit_sites_for_guide(guide["_id"], site_ids)
        if error:
            return {"error": error}, 400
        fields["site_ids"] = site_ids
        fields["sites"] = sites
        fields["localisation"] = str(payload.get("localisation") or (sites[0].get("localisation") if sites else "") or "").strip()
    if "localisation" in payload and "site_ids" not in payload:
        fields["localisation"] = str(payload.get("localisation") or "").strip()

    if not fields:
        return {"error": "Aucune donnee a mettre a jour"}, 400

    fields["updated_at"] = datetime.utcnow()
    update_circuit_fields(circuit_id, fields)
    updated = find_circuit_by_id(circuit_id)
    return {"circuit": updated}, 200


def add_circuit_photo(current_user, circuit_id_str, photo_url):
    guide = find_guide_by_user_id(current_user["_id"])
    if not guide:
        return {"error": "Profil guide introuvable"}, 404

    circuit_id = to_object_id(circuit_id_str)
    if not circuit_id:
        return {"error": "circuit_id invalide"}, 400

    circuit = find_circuit_by_id(circuit_id)
    if not circuit:
        return {"error": "Circuit introuvable"}, 404

    if circuit.get("guide_id") != guide["_id"]:
        return {"error": "Acces refuse"}, 403

    append_circuit_photo(circuit_id, photo_url)
    updated = find_circuit_by_id(circuit_id)
    return {"circuit": updated}, 200


def delete_circuit_photo(current_user, circuit_id_str, photo_url):
    guide = find_guide_by_user_id(current_user["_id"])
    if not guide:
        return {"error": "Profil guide introuvable"}, 404

    circuit_id = to_object_id(circuit_id_str)
    if not circuit_id:
        return {"error": "circuit_id invalide"}, 400

    circuit = find_circuit_by_id(circuit_id)
    if not circuit:
        return {"error": "Circuit introuvable"}, 404

    if circuit.get("guide_id") != guide["_id"]:
        return {"error": "Acces refuse"}, 403

    remove_circuit_photo(circuit_id, photo_url)
    updated = find_circuit_by_id(circuit_id)
    return {"circuit": updated}, 200


def delete_my_circuit(current_user, circuit_id_str):
    guide = find_guide_by_user_id(current_user["_id"])
    if not guide:
        return {"error": "Profil guide introuvable"}, 404

    circuit_id = to_object_id(circuit_id_str)
    if not circuit_id:
        return {"error": "circuit_id invalide"}, 400

    circuit = find_circuit_by_id(circuit_id)
    if not circuit:
        return {"error": "Circuit introuvable"}, 404

    if circuit.get("guide_id") != guide["_id"]:
        return {"error": "Acces refuse"}, 403

    delete_circuit(circuit_id)
    return {"message": "Circuit supprime"}, 200
