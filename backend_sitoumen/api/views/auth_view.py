from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from api.controllers import auth_controller
from api.utils.auth import require_auth
from api.utils.file_upload import save_profile_photo
from api.utils.json_utils import to_jsonable
from api.utils.request_utils import parse_json_body


def _invalid_json():
    return JsonResponse({'error': 'JSON invalide'}, status=400)


def _parse_registration_payload(request):
    content_type = request.content_type or ''

    if content_type.startswith('multipart/form-data'):
        payload = dict(request.POST.items())

        if 'langues_parlees' in request.POST:
            payload['langues_parlees'] = request.POST.getlist('langues_parlees')
        if 'competences' in request.POST:
            payload['competences'] = request.POST.getlist('competences')
        if 'experiences_professionnelles' in request.POST:
            payload['experiences_professionnelles'] = request.POST.getlist('experiences_professionnelles')
        if 'centres_interet' in request.POST:
            payload['centres_interet'] = request.POST.getlist('centres_interet')

        photo = request.FILES.get('photo_profil')
        if photo:
            try:
                payload['photo_profil'] = save_profile_photo(photo)
            except ValueError as exc:
                return None, JsonResponse({'error': str(exc)}, status=400)

        return payload, None

    payload = parse_json_body(request)
    if payload is None:
        return None, _invalid_json()
    return payload, None


@csrf_exempt
@require_http_methods(['POST'])
def register_guide(request):
    payload, error_response = _parse_registration_payload(request)
    if error_response:
        return error_response

    body, status = auth_controller.register_guide(payload)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(['POST'])
def register_tourist(request):
    payload, error_response = _parse_registration_payload(request)
    if error_response:
        return error_response

    body, status = auth_controller.register_tourist(payload)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(['POST'])
def login(request):
    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()
    body, status = auth_controller.login(payload)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(['POST'])
@require_auth()
def logout(request):
    body, status = auth_controller.logout(request.current_user, request.current_token)
    return JsonResponse(body, status=status)
