import json

from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from api.controllers import circuit_controller
from api.utils.auth import require_auth
from api.utils.file_upload import save_admin_site_photo, save_circuit_photo, save_guide_site_photo
from api.utils.json_utils import to_jsonable
from api.utils.request_utils import parse_json_body


def _invalid_json():
    return JsonResponse({"error": "JSON invalide"}, status=400)


def _parse_admin_tourist_site_payload(request):
    content_type = request.content_type or ""
    if not content_type.startswith("multipart/form-data"):
        payload = parse_json_body(request)
        if payload is None:
            return None, _invalid_json()
        return payload, None

    payload = dict(request.POST.items())
    payload["categories"] = request.POST.get("categories", "")

    raw_lieux = request.POST.get("lieux_meta", "[]")
    try:
        lieux_meta = json.loads(raw_lieux)
    except (TypeError, ValueError):
        return None, JsonResponse({"error": "lieux_meta invalide"}, status=400)

    if not isinstance(lieux_meta, list):
        return None, JsonResponse({"error": "lieux_meta invalide"}, status=400)

    lieux_visite = []
    for index, item in enumerate(lieux_meta):
        if not isinstance(item, dict):
            return None, JsonResponse({"error": "lieux_meta invalide"}, status=400)
        nom = str(item.get("nom") or "").strip()
        description = str(item.get("description") or "").strip()
        existing_photos = item.get("existing_photos") if isinstance(item.get("existing_photos"), list) else []
        photos = [str(url).strip() for url in existing_photos if str(url).strip()]

        files = request.FILES.getlist(f"lieu_{index}_photos")
        try:
            for uploaded in files:
                photos.append(save_admin_site_photo(uploaded))
        except ValueError as exc:
            return None, JsonResponse({"error": str(exc)}, status=400)

        lieux_visite.append({"nom": nom, "description": description, "photos": photos})

    payload["lieux_visite"] = lieux_visite

    photo_site = request.FILES.get("photo_site")
    if photo_site:
        try:
            payload["photo_site"] = save_admin_site_photo(photo_site)
        except ValueError as exc:
            return None, JsonResponse({"error": str(exc)}, status=400)
    elif request.POST.get("photo_site_existing"):
        payload["photo_site"] = request.POST.get("photo_site_existing")

    return payload, None


def _parse_guide_tourist_site_payload(request):
    content_type = request.content_type or ""
    if not content_type.startswith("multipart/form-data"):
        payload = parse_json_body(request)
        if payload is None:
            return None, _invalid_json()
        return payload, None

    payload = dict(request.POST.items())

    raw_lieux = request.POST.get("lieux_meta", "[]")
    try:
        lieux_meta = json.loads(raw_lieux)
    except (TypeError, ValueError):
        return None, JsonResponse({"error": "lieux_meta invalide"}, status=400)

    if not isinstance(lieux_meta, list):
        return None, JsonResponse({"error": "lieux_meta invalide"}, status=400)

    lieux_visite = []
    for index, item in enumerate(lieux_meta):
        if not isinstance(item, dict):
            return None, JsonResponse({"error": "lieux_meta invalide"}, status=400)

        nom = str(item.get("nom") or "").strip()
        description = str(item.get("description") or "").strip()
        existing_photos = item.get("existing_photos") if isinstance(item.get("existing_photos"), list) else []
        photos = [str(url).strip() for url in existing_photos if str(url).strip()]

        files = request.FILES.getlist(f"lieu_{index}_photos")
        try:
            for uploaded in files:
                photos.append(save_guide_site_photo(uploaded))
        except ValueError as exc:
            return None, JsonResponse({"error": str(exc)}, status=400)

        lieux_visite.append({"nom": nom, "description": description, "photos": photos})

    payload["lieux_visite"] = lieux_visite

    photo_site = request.FILES.get("photo_site")
    if photo_site:
        try:
            payload["photo_site"] = save_guide_site_photo(photo_site)
        except ValueError as exc:
            return None, JsonResponse({"error": str(exc)}, status=400)
    elif request.POST.get("photo_site_existing"):
        payload["photo_site"] = request.POST.get("photo_site_existing")

    return payload, None


@require_http_methods(["GET"])
def list_public_circuits(request):
    body, status = circuit_controller.list_public_circuits(request.GET)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(["GET"])
def public_circuit_detail(request, circuit_id):
    body, status = circuit_controller.get_public_circuit(circuit_id)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(["GET"])
def public_guide_sites(request):
    body, status = circuit_controller.list_public_guide_sites(request.GET)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(["GET"])
def public_guide_site_detail(request, site_id):
    body, status = circuit_controller.get_public_guide_site(site_id)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_auth(["guide"])
def my_circuits(request):
    if request.method == "GET":
        body, status = circuit_controller.list_my_circuits(request.current_user)
        return JsonResponse(to_jsonable(body), status=status)

    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = circuit_controller.create_my_circuit(request.current_user, payload)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_auth(["guide"])
def my_tourist_sites(request):
    if request.method == "GET":
        body, status = circuit_controller.list_my_tourist_sites(request.current_user)
        return JsonResponse(to_jsonable(body), status=status)

    payload, error_response = _parse_guide_tourist_site_payload(request)
    if error_response:
        return error_response

    body, status = circuit_controller.create_my_tourist_site(request.current_user, payload)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(["PATCH", "POST", "DELETE"])
@require_auth(["guide"])
def my_tourist_site_detail(request, site_id):
    if request.method == "DELETE":
        body, status = circuit_controller.delete_my_tourist_site(request.current_user, site_id)
        return JsonResponse(to_jsonable(body), status=status)

    payload, error_response = _parse_guide_tourist_site_payload(request)
    if error_response:
        return error_response

    body, status = circuit_controller.update_my_tourist_site(request.current_user, site_id, payload)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(["PATCH", "DELETE"])
@require_auth(["guide"])
def my_circuit_detail(request, circuit_id):
    if request.method == "DELETE":
        body, status = circuit_controller.delete_my_circuit(request.current_user, circuit_id)
        return JsonResponse(to_jsonable(body), status=status)

    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = circuit_controller.update_my_circuit(request.current_user, circuit_id, payload)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(["POST", "DELETE"])
@require_auth(["guide"])
def my_circuit_photos(request, circuit_id):
    if request.method == "POST":
        photo = request.FILES.get("photo")
        if not photo:
            return JsonResponse({"error": "Photo manquante"}, status=400)
        try:
            photo_url = save_circuit_photo(photo)
        except ValueError as exc:
            return JsonResponse({"error": str(exc)}, status=400)

        body, status = circuit_controller.add_circuit_photo(request.current_user, circuit_id, photo_url)
        return JsonResponse(to_jsonable(body), status=status)

    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    photo_url = payload.get("photo_url")
    if not photo_url:
        return JsonResponse({"error": "photo_url manquant"}, status=400)

    body, status = circuit_controller.delete_circuit_photo(request.current_user, circuit_id, photo_url)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_auth(["admin"])
def admin_tourist_sites(request):
    if request.method == "GET":
        body, status = circuit_controller.list_admin_tourist_sites_for_admin()
        return JsonResponse(to_jsonable(body), status=status)

    payload, error_response = _parse_admin_tourist_site_payload(request)
    if error_response:
        return error_response

    body, status = circuit_controller.create_admin_tourist_site_entry(request.current_user, payload)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(["PATCH", "POST", "DELETE"])
@require_auth(["admin"])
def admin_tourist_site_detail(request, site_id):
    if request.method == "DELETE":
        body, status = circuit_controller.delete_admin_tourist_site_entry(site_id)
        return JsonResponse(to_jsonable(body), status=status)

    payload, error_response = _parse_admin_tourist_site_payload(request)
    if error_response:
        return error_response

    body, status = circuit_controller.update_admin_tourist_site_entry(request.current_user, site_id, payload)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(["GET"])
@require_auth(["guide"])
def guide_admin_tourist_sites_catalogue(request):
    body, status = circuit_controller.list_admin_tourist_sites_for_guide()
    return JsonResponse(to_jsonable(body), status=status)
