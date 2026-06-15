from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from api.controllers import visit_controller
from api.utils.auth import require_auth
from api.utils.json_utils import to_jsonable
from api.utils.request_utils import parse_json_body


def _invalid_json():
    return JsonResponse({'error': 'JSON invalide'}, status=400)


@csrf_exempt
@require_http_methods(['POST'])
@require_auth(['touriste'])
def create_visit_request(request):
    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = visit_controller.create_request(request.current_user, payload)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(['GET'])
@require_auth()
def my_visit_requests(request):
    body, status = visit_controller.list_my_requests(request.current_user)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(['PATCH'])
@require_auth(['guide'])
def update_visit_status(request, request_id):
    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = visit_controller.set_request_status(request.current_user, request_id, payload)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(['PATCH'])
@require_auth(['guide', 'admin'])
def update_visit_paid(request, request_id):
    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = visit_controller.set_request_paid(request.current_user, request_id, payload)
    return JsonResponse(to_jsonable(body), status=status)
