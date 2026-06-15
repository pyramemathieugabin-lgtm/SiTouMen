from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from api.controllers import guide_controller
from api.utils.auth import require_auth
from api.utils.file_upload import save_gallery_photo
from api.utils.json_utils import to_jsonable
from api.utils.request_utils import parse_json_body


def _invalid_json():
    return JsonResponse({'error': 'JSON invalide'}, status=400)


@require_http_methods(['GET'])
def search_guides(request):
    body, status = guide_controller.search_guides(request.GET)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(['GET'])
def guide_public_profile(request, guide_id):
    body, status = guide_controller.get_public_profile(guide_id)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(['GET'])
@require_auth(['admin'])
def admin_pending_guides(request):
    body, status = guide_controller.pending_guides()
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(['GET'])
@require_auth(['admin'])
def admin_guides(request):
    body, status = guide_controller.admin_list_guides()
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(['PATCH'])
@require_auth(['admin'])
def admin_validate_guide(request, guide_id):
    body, status = guide_controller.approve_guide(guide_id)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(['PATCH'])
@require_auth(['admin'])
def admin_update_guide_status(request, guide_id):
    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    is_active = payload.get('is_active')
    if not isinstance(is_active, bool):
        return JsonResponse({'error': 'is_active doit etre un booleen'}, status=400)

    body, status = guide_controller.set_guide_active_status(guide_id, is_active)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(['GET', 'PATCH'])
@require_auth(['guide'])
def guide_profile(request):
    if request.method == 'GET':
        body, status = guide_controller.get_my_profile(request.current_user)
        return JsonResponse(to_jsonable(body), status=status)

    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = guide_controller.update_my_profile(request.current_user, payload)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(['POST', 'DELETE', 'PATCH'])
@require_auth(['guide'])
def guide_gallery(request):
    if request.method == 'POST':
        photo = request.FILES.get('photo')
        if not photo:
            return JsonResponse({'error': 'Photo manquante'}, status=400)

        try:
            photo_url = save_gallery_photo(photo)
        except ValueError as exc:
            return JsonResponse({'error': str(exc)}, status=400)

        body, status = guide_controller.add_gallery_photo(request.current_user, photo_url)
        return JsonResponse(to_jsonable(body), status=status)

    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    if request.method == 'DELETE':
        photo_url = payload.get('photo_url')
        if not photo_url:
            return JsonResponse({'error': 'photo_url manquant'}, status=400)

        body, status = guide_controller.delete_gallery_photo(request.current_user, photo_url)
        return JsonResponse(to_jsonable(body), status=status)

    gallery = payload.get('gallery')
    if not isinstance(gallery, list):
        return JsonResponse({'error': 'gallery invalide'}, status=400)

    body, status = guide_controller.update_gallery_order(request.current_user, gallery)
    return JsonResponse(to_jsonable(body), status=status)
