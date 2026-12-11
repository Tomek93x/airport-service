from datetime import timedelta

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.utils import timezone

from airport.demo import GUEST_PREFIX, GUEST_TTL_HOURS


class Command(BaseCommand):
    help = (  # noqa: VNE003 (Django API)
        "Delete guest accounts (and their orders) older than the TTL."
    )

    def add_arguments(self, parser):
        parser.add_argument("--hours", type=int, default=GUEST_TTL_HOURS)

    def handle(self, *args, hours, **options):
        cutoff = timezone.now() - timedelta(hours=hours)
        deleted, _ = get_user_model().objects.filter(
            username__startswith=GUEST_PREFIX, date_joined__lt=cutoff
        ).delete()
        self.stdout.write(f"deleted {deleted} rows of expired guests")
