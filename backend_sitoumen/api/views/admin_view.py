from django.views.decorators.csrf import csrf_exempt
from django.http import JsonResponse
from django.views.decorators.http import require_http_methods

from api.controllers import admin_controller
from api.utils.auth import require_auth
from api.utils.file_upload import save_profile_photo
from api.utils.json_utils import to_jsonable
from api.utils.request_utils import parse_json_body


def _invalid_json():
    return JsonResponse({'error': 'JSON invalide'}, status=400)


@require_http_methods(['GET'])
@require_auth(['admin'])
def admin_users(request):
    body, status = admin_controller.get_users()
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(['GET'])
@require_auth(['admin'])
def admin_dashboard_stats(request):
    body, status = admin_controller.get_dashboard_stats()
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(['GET', 'PATCH', 'POST'])
@require_auth(['admin'])
def admin_profile(request):
    if request.method == 'GET':
        body, status = admin_controller.get_my_profile(request.current_user)
        return JsonResponse(to_jsonable(body), status=status)

    content_type = request.content_type or ''
    if content_type.startswith('multipart/form-data'):
        payload = dict(request.POST.items())
        photo = request.FILES.get('photo_profil')
        if photo:
            try:
                payload['photo_profil'] = save_profile_photo(photo)
            except ValueError as exc:
                return JsonResponse({'error': str(exc)}, status=400)
    else:
        payload = parse_json_body(request)
        if payload is None:
            return _invalid_json()

    body, status = admin_controller.update_my_profile(request.current_user, payload)
    return JsonResponse(to_jsonable(body), status=status)
