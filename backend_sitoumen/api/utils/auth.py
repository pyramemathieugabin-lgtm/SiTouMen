import secrets
from functools import wraps

from django.http import JsonResponse

from api.services.mongo import users_col

SUPPORTED_ROLES = {'guide', 'touriste', 'admin'}


def create_token():
    return secrets.token_urlsafe(32)


def require_auth(roles=None):
    roles = roles or []

    def decorator(view_func):
        @wraps(view_func)
        def wrapper(request, *args, **kwargs):
            auth_header = request.headers.get('Authorization', '')
            if not auth_header.startswith('Bearer '):
                return JsonResponse({'error': 'Token manquant'}, status=401)

            token = auth_header.replace('Bearer ', '', 1).strip()
            user = users_col().find_one({'tokens': token})
            if not user:
                return JsonResponse({'error': 'Token invalide'}, status=401)

            if user.get('role') not in SUPPORTED_ROLES:
                return JsonResponse({'error': 'Role utilisateur non supporte'}, status=403)

            if roles and user.get('role') not in roles:
                return JsonResponse({'error': 'Acces refuse'}, status=403)

            request.current_user = user
            request.current_token = token
            return view_func(request, *args, **kwargs)

        return wrapper

    return decorator
