from django.http import JsonResponse
from django.views.decorators.csrf import csrf_exempt
from django.views.decorators.http import require_http_methods

from api.controllers import message_controller
from api.utils.auth import require_auth
from api.utils.file_upload import save_message_attachment
from api.utils.json_utils import to_jsonable
from api.utils.request_utils import parse_json_body


def _invalid_json():
    return JsonResponse({'error': 'JSON invalide'}, status=400)


@csrf_exempt
@require_http_methods(['POST'])
@require_auth()
def send_message(request):
    if request.content_type and 'multipart/form-data' in request.content_type:
        visit_request_id = request.POST.get('visit_request_id')
        contenu = request.POST.get('contenu', '')
        payload = {'visit_request_id': visit_request_id, 'contenu': contenu}
        attachment = request.FILES.get('attachment')
        attachment_url = None
        if attachment:
            try:
                attachment_url = save_message_attachment(attachment)
            except ValueError as exc:
                return JsonResponse({'error': str(exc)}, status=400)

        body, status = message_controller.create_chat_message(request.current_user, payload, attachment_url)
        return JsonResponse(to_jsonable(body), status=status)

    payload = parse_json_body(request)
    if payload is None:
        return _invalid_json()

    body, status = message_controller.create_chat_message(request.current_user, payload)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(['GET'])
@require_auth()
def list_messages(request, visit_request_id):
    body, status = message_controller.get_messages(request.current_user, visit_request_id)
    return JsonResponse(to_jsonable(body), status=status)


@csrf_exempt
@require_http_methods(['PATCH'])
@require_auth()
def mark_messages_read(request, visit_request_id):
    body, status = message_controller.mark_read(request.current_user, visit_request_id)
    return JsonResponse(to_jsonable(body), status=status)


@require_http_methods(['GET'])
@require_auth()
def unread_counts(request):
    body, status = message_controller.get_unread_counts(request.current_user)
    return JsonResponse(to_jsonable(body), status=status)
