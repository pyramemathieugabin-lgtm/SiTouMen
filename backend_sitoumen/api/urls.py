from django.urls import path

from api.views.admin_view import admin_dashboard_stats, admin_profile, admin_users
from api.views.auth_view import login, logout, register_guide, register_tourist
from api.views.circuit_view import (
    admin_tourist_site_detail,
    admin_tourist_sites,
    guide_admin_tourist_sites_catalogue,
    list_public_circuits,
    my_circuit_detail,
    my_circuit_photos,
    my_circuits,
    my_tourist_site_detail,
    my_tourist_sites,
    public_guide_site_detail,
    public_guide_sites,
    public_circuit_detail,
)
from api.views.guide_view import (
    admin_guides,
    admin_pending_guides,
    admin_update_guide_status,
    admin_validate_guide,
    guide_gallery,
    guide_profile,
    guide_public_profile,
    search_guides,
)
from api.views.tourist_view import tourist_profile
from api.views.tourist_view import public_tourist_profile
from api.views.health_view import health
from api.views.message_view import list_messages, mark_messages_read, send_message, unread_counts
from api.views.direct_message_view import direct_conversations, direct_thread, direct_unread_count
from api.views.report_view import admin_reports, admin_update_report_status, create_report
from api.views.review_view import create_review, list_guide_reviews
from api.views.souvenir_view import my_souvenirs, my_souvenir_detail, my_souvenir_photos, public_souvenir_detail, my_souvenir_visibility, public_souvenir_like, public_souvenir_comment, public_souvenir_comment_delete, public_souvenirs
from api.views.visit_view import create_visit_request, my_visit_requests, update_visit_paid, update_visit_status

urlpatterns = [
    path('health/', health, name='health'),

    path('auth/register/guide/', register_guide, name='register_guide'),
    path('auth/register/tourist/', register_tourist, name='register_tourist'),
    path('auth/login/', login, name='login'),
    path('auth/logout/', logout, name='logout'),

    path('guides/search/', search_guides, name='search_guides'),
    path('guides/me/', guide_profile, name='guide_profile'),
    path('guides/<str:guide_id>/', guide_public_profile, name='guide_public_profile'),
    path('guides/me/gallery/', guide_gallery, name='guide_gallery'),
    path('guides/me/sites-touristiques/', my_tourist_sites, name='my_tourist_sites'),
    path('guides/me/sites-touristiques/<str:site_id>/', my_tourist_site_detail, name='my_tourist_site_detail'),
    path('guides/sites-touristiques/catalogue/', guide_admin_tourist_sites_catalogue, name='guide_admin_tourist_sites_catalogue'),
    path('guides/me/circuits/', my_circuits, name='my_circuits'),
    path('guides/me/circuits/<str:circuit_id>/', my_circuit_detail, name='my_circuit_detail'),
    path('guides/me/circuits/<str:circuit_id>/photos/', my_circuit_photos, name='my_circuit_photos'),
    path('tourists/me/', tourist_profile, name='tourist_profile'),
    path('tourists/<str:tourist_id>/', public_tourist_profile, name='public_tourist_profile'),

    path('circuits/', list_public_circuits, name='list_public_circuits'),
    path('circuits/<str:circuit_id>/', public_circuit_detail, name='public_circuit_detail'),
    path('sites-touristiques/public/', public_guide_sites, name='public_guide_sites'),
    path('sites-touristiques/public/<str:site_id>/', public_guide_site_detail, name='public_guide_site_detail'),

    path('visits/', create_visit_request, name='create_visit_request'),
    path('visits/mine/', my_visit_requests, name='my_visit_requests'),
    path('visits/<str:request_id>/status/', update_visit_status, name='update_visit_status'),
    path('visits/<str:request_id>/paid/', update_visit_paid, name='update_visit_paid'),

    path('messages/', send_message, name='send_message'),
    path('messages/unread/', unread_counts, name='unread_counts'),
    path('messages/<str:visit_request_id>/', list_messages, name='list_messages'),
    path('messages/<str:visit_request_id>/read/', mark_messages_read, name='mark_messages_read'),
    path('direct-messages/', direct_conversations, name='direct_conversations'),
    path('direct-messages/unread/', direct_unread_count, name='direct_unread_count'),
    path('direct-messages/<str:target_user_id>/', direct_thread, name='direct_thread'),

    path('reviews/', create_review, name='create_review'),
    path('reviews/guide/<str:guide_id>/', list_guide_reviews, name='list_guide_reviews'),

    path('tourists/me/souvenirs/', my_souvenirs, name='my_souvenirs'),
    path('tourists/me/souvenirs/<str:souvenir_id>/', my_souvenir_detail, name='my_souvenir_detail'),
    path('tourists/me/souvenirs/<str:souvenir_id>/photos/', my_souvenir_photos, name='my_souvenir_photos'),
    path('tourists/me/souvenirs/<str:souvenir_id>/visibility/', my_souvenir_visibility, name='my_souvenir_visibility'),
    path('souvenirs/public/', public_souvenirs, name='public_souvenirs'),
    path('souvenirs/public/<str:souvenir_id>/', public_souvenir_detail, name='public_souvenir_detail'),
    path('souvenirs/public/<str:souvenir_id>/like/', public_souvenir_like, name='public_souvenir_like'),
    path('souvenirs/public/<str:souvenir_id>/comments/', public_souvenir_comment, name='public_souvenir_comment'),
    path('souvenirs/public/<str:souvenir_id>/comments/<str:comment_id>/', public_souvenir_comment_delete, name='public_souvenir_comment_delete'),

    path('reports/', create_report, name='create_report'),

    path('admin/guides/pending/', admin_pending_guides, name='admin_pending_guides'),
    path('admin/guides/', admin_guides, name='admin_guides'),
    path('admin/guides/<str:guide_id>/validate/', admin_validate_guide, name='admin_validate_guide'),
    path('admin/guides/<str:guide_id>/status/', admin_update_guide_status, name='admin_update_guide_status'),
    path('admin/sites-touristiques/', admin_tourist_sites, name='admin_tourist_sites'),
    path('admin/sites-touristiques/<str:site_id>/', admin_tourist_site_detail, name='admin_tourist_site_detail'),
    path('admin/stats/', admin_dashboard_stats, name='admin_dashboard_stats'),
    path('admin/me/', admin_profile, name='admin_profile'),
    path('admin/users/', admin_users, name='admin_users'),
    path('admin/reports/', admin_reports, name='admin_reports'),
    path('admin/reports/<str:report_id>/status/', admin_update_report_status, name='admin_update_report_status'),
]
