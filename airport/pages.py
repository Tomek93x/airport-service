"""Pages outside the REST API: landing page, demo login, health checks."""
from django.conf import settings
from django.contrib import messages
from django.contrib.auth import get_user_model, login
from django.db import connection
from django.db.migrations.executor import MigrationExecutor
from django.http import JsonResponse
from django.shortcuts import redirect, render
from django.utils import timezone
from django.views.decorators.http import require_POST, require_safe

from airport.demo import is_demo_user
from airport.models import Airport, Flight, Route

GITHUB_URL = "https://github.com/Tomek93x/airport-service"


@require_safe
def home(request):
    context = {
        "airports": Airport.objects.count(),
        "routes": Route.objects.count(),
        "upcoming_flights": Flight.objects.filter(
            departure_time__gte=timezone.now()
        ).count(),
        "is_demo": is_demo_user(request.user),
        "github_url": GITHUB_URL,
    }
    return render(request, "airport/home.html", context)


@require_POST
def demo_login(request):
    """One-click login to the shared read-only demo account."""
    user = get_user_model().objects.filter(
        username=settings.DEMO_USERNAME, is_active=True
    ).first()
    if user is None:
        messages.error(
            request,
            "Konto demo nie istnieje: uruchom `manage.py seed_demo`.",
        )
        return redirect("home")
    login(request, user, backend="django.contrib.auth.backends.ModelBackend")
    return redirect("airport:api-root")


@require_safe
def health(request):
    """Liveness: the process answers (no database access)."""
    return JsonResponse({"status": "ok"})


@require_safe
def ready(request):
    """Readiness: the database answers and has every migration applied."""
    try:
        executor = MigrationExecutor(connection)
        pending = executor.migration_plan(
            executor.loader.graph.leaf_nodes()
        )
    except Exception:  # noqa: BLE001 - any database error means not ready
        return JsonResponse({"status": "database unavailable"}, status=503)
    if pending:
        return JsonResponse({"status": "migrations pending"}, status=503)
    return JsonResponse({"status": "ok"})
