from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from api.controllers import report_controller
from api.utils.auth import require_auth
from api.utils.json_utils import to_jsonable
from api.utils.request_utils import parse_json_body


def _invalid_json():
    return JsonResponse({'error': 'JSON invalide'}, status=400)


@csrf_exempt
@require_http_methods(['POST'])
@require_auth()
def create_report(request):
    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = report_controller.create_user_report(request.current_user, payload)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(['GET'])
@require_auth(['admin'])
def admin_reports(request):
    body, status = report_controller.get_reports()
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(['PATCH'])
@require_auth(['admin'])
def admin_update_report_status(request, report_id):
    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = report_controller.set_report_status(report_id, payload)
    return JsonResponse(to_jsonable(body), status=status)
