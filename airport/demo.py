from django.conf import settings


def is_demo_user(user):
    """The shared, read-only account behind the "Try the demo" button."""
    return bool(
        user
        and user.is_authenticated
        and user.get_username() == settings.DEMO_USERNAME
    )
