from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from api.controllers import tourist_controller
from api.utils.auth import require_auth
from api.utils.file_upload import save_profile_photo
from api.utils.json_utils import to_jsonable
from api.utils.request_utils import parse_json_body


def _invalid_json():
    return JsonResponse({'error': 'JSON invalide'}, status=400)


@csrf_exempt
@require_http_methods(['GET', 'PATCH'])
@require_auth(['touriste'])
def tourist_profile(request):
    if request.method == 'GET':
        body, status = tourist_controller.get_my_profile(request.current_user)
        return JsonResponse(to_jsonable(body), status=status)

    if request.content_type and 'multipart/form-data' in request.content_type:
        payload = {key: request.POST.get(key) for key in request.POST.keys()}
        if request.POST.getlist('centres_interet'):
            payload['centres_interet'] = request.POST.getlist('centres_interet')
        if 'photo_profil' in request.FILES:
            try:
                payload['photo_profil'] = save_profile_photo(request.FILES['photo_profil'])
            except ValueError as exc:
                return JsonResponse({'error': str(exc)}, status=400)
        body, status = tourist_controller.update_my_profile(request.current_user, payload)
        return JsonResponse(to_jsonable(body), status=status)

    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = tourist_controller.update_my_profile(request.current_user, payload)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(['GET'])
@require_auth(['touriste', 'guide', 'admin'])
def public_tourist_profile(request, tourist_id):
    body, status = tourist_controller.get_public_tourist_profile(tourist_id)
    return JsonResponse(to_jsonable(body), status=status)
