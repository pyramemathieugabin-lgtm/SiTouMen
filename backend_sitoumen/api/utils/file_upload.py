import os
from uuid import uuid4

from django.conf import settings

ALLOWED_IMAGE_TYPES = {
    'image/jpeg',
    'image/png',
    'image/webp',
}

MAX_FILE_SIZE_MB = 1024


def _ensure_dir(path):
    os.makedirs(path, exist_ok=True)


def _save_file(uploaded_file, folder_name):
    if uploaded_file.content_type not in ALLOWED_IMAGE_TYPES:
        raise ValueError('Format de fichier non supporte')

    if uploaded_file.size > MAX_FILE_SIZE_MB * 1024 * 1024:
        raise ValueError('Fichier trop volumineux')

    folder_path = os.path.join(settings.MEDIA_ROOT, folder_name)
    _ensure_dir(folder_path)

    ext = os.path.splitext(uploaded_file.name)[-1] or '.jpg'
    file_name = f"{uuid4().hex}{ext}"
    file_path = os.path.join(folder_path, file_name)

    with open(file_path, 'wb+') as destination:
        for chunk in uploaded_file.chunks():
            destination.write(chunk)

    return f"{settings.MEDIA_URL}{folder_name}/{file_name}"


def save_profile_photo(uploaded_file):
    return _save_file(uploaded_file, 'profiles')


def save_gallery_photo(uploaded_file):
    return _save_file(uploaded_file, 'guide_gallery')


def save_message_attachment(uploaded_file):
    return _save_file(uploaded_file, 'message_attachments')


def save_circuit_photo(uploaded_file):
    return _save_file(uploaded_file, 'circuit_photos')


def save_admin_site_photo(uploaded_file):
    return _save_file(uploaded_file, 'admin_site_photos')


def save_guide_site_photo(uploaded_file):
    return _save_file(uploaded_file, 'guide_site_photos')


def save_souvenir_photo(uploaded_file):
    return _save_file(uploaded_file, 'souvenir_photos')
