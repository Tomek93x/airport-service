from django.conf import settings


def is_demo_user(user):
    """The shared, read-only account behind the "Try the demo" button."""
    return bool(
        user
        and user.is_authenticated
        and user.get_username() == settings.DEMO_USERNAME
    )


# One-click guest accounts of the frontend: they can book, and are deleted
# with their orders after GUEST_TTL_HOURS (cleanup_guests).
GUEST_PREFIX = "guest-"
GUEST_TTL_HOURS = 24
GUEST_MAX_SEATS_PER_ORDER = 6


def is_guest_user(user):
    return bool(
        user
        and user.is_authenticated
        and user.get_username().startswith(GUEST_PREFIX)
    )
