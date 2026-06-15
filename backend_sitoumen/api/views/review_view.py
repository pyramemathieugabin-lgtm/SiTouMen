from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from api.controllers import review_controller
from api.utils.auth import require_auth
from api.utils.json_utils import to_jsonable
from api.utils.request_utils import parse_json_body


def _invalid_json():
    return JsonResponse({'error': 'JSON invalide'}, status=400)


@csrf_exempt
@require_http_methods(['POST'])
@require_auth(['touriste'])
def create_review(request):
    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = review_controller.create_review_for_guide(request.current_user, payload)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(['GET'])
@require_auth()
def list_guide_reviews(request, guide_id):
    body, status = review_controller.list_reviews_for_guide(guide_id)
    return JsonResponse(to_jsonable(body), status=status)
