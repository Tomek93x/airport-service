from rest_framework.permissions import SAFE_METHODS, BasePermission

from airport.demo import is_demo_user


class ReadOnlyForDemoUser(BasePermission):
    """The public demo account may browse everything but change nothing."""

    message = "The demo account is read-only."

    def has_permission(self, request, view):
        return (
            request.method in SAFE_METHODS
            or not is_demo_user(request.user)
        )
