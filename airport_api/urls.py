from django.conf import settings
from django.contrib import admin
from django.urls import path, include, re_path
from django.views.generic import RedirectView
from django.views.static import serve
from rest_framework_simplejwt.views import (
    TokenObtainPairView,
    TokenRefreshView,
)
from drf_spectacular.views import (
    SpectacularAPIView,
    SpectacularSwaggerView,
    SpectacularRedocView,
)

from airport import pages
from airport.accounts import GuestView, MeView

urlpatterns = [
    path("", pages.home, name="home"),
    path("demo/", pages.demo_login, name="demo-login"),
    path("health/", pages.health, name="health"),
    path("ready/", pages.ready, name="ready"),
    path("api-auth/", include("rest_framework.urls")),
    # Behind the frontend, "/" belongs to the SPA; the Django landing page
    # (read-only demo of the browsable API) stays reachable under /api/.
    path("api/", pages.home, name="api-home"),
    path("api/auth/guest/", GuestView.as_view(), name="auth-guest"),
    path("api/auth/me/", MeView.as_view(), name="auth-me"),
    path(
        "swagger/",
        RedirectView.as_view(pattern_name="swagger-ui"),
        name="swagger-short",
    ),
    path("admin/", admin.site.urls),
    path("api/airport/", include("airport.urls", namespace="airport")),
    path(
        "api/token/",
        TokenObtainPairView.as_view(),
        name="token_obtain_pair"
    ),
    path(
        "api/token/refresh/",
        TokenRefreshView.as_view(),
        name="token_refresh"
    ),
    path("api/schema/", SpectacularAPIView.as_view(), name="schema"),
    path(
        "api/doc/swagger/",
        SpectacularSwaggerView.as_view(url_name="schema"),
        name="swagger-ui"
    ),
    path(
        "api/doc/redoc/",
        SpectacularRedocView.as_view(url_name="schema"),
        name="redoc"
    ),
]

if settings.SERVE_MEDIA:
    # Uploaded airplane images (django.conf.urls.static works only in DEBUG).
    urlpatterns += [
        re_path(
            r"^media/(?P<path>.*)$",
            serve,
            {"document_root": settings.MEDIA_ROOT},
        ),
    ]
