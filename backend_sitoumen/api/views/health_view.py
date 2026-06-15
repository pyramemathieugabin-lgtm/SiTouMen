from django.http import JsonResponse
from django.views.decorators.http import require_http_methods

from api.services.mongo import seed_default_admin


@require_http_methods(['GET'])
def health(request):
    seed_default_admin()
    return JsonResponse({'status': 'ok', 'service': 'sitoumen-backend'})
