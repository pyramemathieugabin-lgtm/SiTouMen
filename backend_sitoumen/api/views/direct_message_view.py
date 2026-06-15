from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from api.controllers import direct_message_controller
from api.utils.auth import require_auth
from api.utils.json_utils import to_jsonable
from api.utils.request_utils import parse_json_body


def _invalid_json():
    return JsonResponse({'error': 'JSON invalide'}, status=400)


@require_http_methods(['GET'])
@require_auth(['touriste', 'guide', 'admin'])
def direct_conversations(request):
    body, status = direct_message_controller.list_conversations(request.current_user)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(['GET'])
@require_auth(['touriste', 'guide', 'admin'])
def direct_unread_count(request):
    body, status = direct_message_controller.get_unread_count(request.current_user)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(['GET', 'POST'])
@require_auth(['touriste', 'guide', 'admin'])
def direct_thread(request, target_user_id):
    if request.method == 'GET':
        body, status = direct_message_controller.get_thread(request.current_user, target_user_id)
        return JsonResponse(to_jsonable(body), status=status)

    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = direct_message_controller.send_direct(request.current_user, target_user_id, payload)
    return JsonResponse(to_jsonable(body), status=status)
