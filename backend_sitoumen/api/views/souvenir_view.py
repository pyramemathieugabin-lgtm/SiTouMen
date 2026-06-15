from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from api.controllers import souvenir_controller
from api.utils.auth import require_auth
from api.utils.file_upload import save_souvenir_photo
from api.utils.json_utils import to_jsonable
from api.utils.request_utils import parse_json_body


def _invalid_json():
    return JsonResponse({"error": "JSON invalide"}, status=400)


@csrf_exempt
@require_http_methods(["GET", "POST"])
@require_auth(["touriste"])
def my_souvenirs(request):
    if request.method == "GET":
        body, status = souvenir_controller.list_my_souvenirs(request.current_user)
        return JsonResponse(to_jsonable(body), status=status)

    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = souvenir_controller.create_my_souvenir(request.current_user, payload)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(["PATCH", "DELETE"])
@require_auth(["touriste"])
def my_souvenir_detail(request, souvenir_id):
    if request.method == "DELETE":
        body, status = souvenir_controller.delete_my_souvenir(request.current_user, souvenir_id)
        return JsonResponse(to_jsonable(body), status=status)

    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = souvenir_controller.update_my_souvenir(request.current_user, souvenir_id, payload)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(["POST", "DELETE"])
@require_auth(["touriste"])
def my_souvenir_photos(request, souvenir_id):
    if request.method == "POST":
        photo = request.FILES.get("photo")
        if not photo:
            return JsonResponse({"error": "Photo manquante"}, status=400)
        try:
            photo_url = save_souvenir_photo(photo)
        except ValueError as exc:
            return JsonResponse({"error": str(exc)}, status=400)

        body, status = souvenir_controller.add_souvenir_photo(request.current_user, souvenir_id, photo_url)
        return JsonResponse(to_jsonable(body), status=status)

    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    photo_url = payload.get("photo_url")
    if not photo_url:
        return JsonResponse({"error": "photo_url manquant"}, status=400)

    body, status = souvenir_controller.delete_souvenir_photo(request.current_user, souvenir_id, photo_url)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(["GET"])
def public_souvenir_detail(request, souvenir_id):
    body, status = souvenir_controller.get_public_souvenir(souvenir_id)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(["GET"])
def public_souvenirs(request):
    raw_limit = request.GET.get("limit")
    limit = 0
    if raw_limit:
        try:
            limit = max(0, int(raw_limit))
        except (TypeError, ValueError):
            return JsonResponse({"error": "limit invalide"}, status=400)

    body, status = souvenir_controller.list_public_souvenirs(limit=limit)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(["PATCH"])
@require_auth(["touriste"])
def my_souvenir_visibility(request, souvenir_id):
    body, status = souvenir_controller.toggle_visibility(request.current_user, souvenir_id)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(["POST"])
@require_auth(["touriste", "guide", "admin"])
def public_souvenir_like(request, souvenir_id):
    body, status = souvenir_controller.toggle_like(request.current_user, souvenir_id)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(["POST"])
@require_auth(["touriste", "guide", "admin"])
def public_souvenir_comment(request, souvenir_id):
    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = souvenir_controller.add_public_comment(request.current_user, souvenir_id, payload)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(["DELETE"])
@require_auth(["touriste", "guide", "admin"])
def public_souvenir_comment_delete(request, souvenir_id, comment_id):
    body, status = souvenir_controller.delete_public_comment(request.current_user, souvenir_id, comment_id)
    return JsonResponse(to_jsonable(body), status=status)
