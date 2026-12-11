"""One-click guest accounts for the frontend, and the current user."""
import uuid
from datetime import timedelta

from django.contrib.auth import get_user_model
from drf_spectacular.utils import extend_schema
from rest_framework import serializers, status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView
from rest_framework_simplejwt.tokens import RefreshToken

from airport.demo import (
    GUEST_MAX_SEATS_PER_ORDER,
    GUEST_PREFIX,
    GUEST_TTL_HOURS,
    is_demo_user,
    is_guest_user,
)


class GuestRateThrottle(AnonRateThrottle):
    """New guest accounts per client IP."""

    scope = "guest"


class MeSerializer(serializers.Serializer):
    username = serializers.CharField()
    is_guest = serializers.BooleanField()
    is_read_only = serializers.BooleanField()
    is_staff = serializers.BooleanField()
    expires_at = serializers.DateTimeField(allow_null=True)
    max_seats_per_order = serializers.IntegerField(allow_null=True)


class GuestTokenSerializer(serializers.Serializer):
    access = serializers.CharField()
    refresh = serializers.CharField()
    user = MeSerializer()


def describe(user):
    guest = is_guest_user(user)
    return {
        "username": user.get_username(),
        "is_guest": guest,
        "is_read_only": is_demo_user(user),
        "is_staff": user.is_staff,
        "expires_at": (
            user.date_joined + timedelta(hours=GUEST_TTL_HOURS)
            if guest else None
        ),
        "max_seats_per_order": GUEST_MAX_SEATS_PER_ORDER if guest else None,
    }


class GuestView(APIView):
    """Create a guest account and return its JWT pair.

    Guests can book seats; the account and its orders are deleted after
    GUEST_TTL_HOURS hours (manage.py cleanup_guests).
    """

    permission_classes = (AllowAny,)
    authentication_classes = ()
    throttle_classes = (GuestRateThrottle,)

    @extend_schema(request=None, responses={201: GuestTokenSerializer})
    def post(self, request):
        user = get_user_model().objects.create(
            username=f"{GUEST_PREFIX}{uuid.uuid4().hex[:12]}"
        )
        user.set_unusable_password()
        user.save(update_fields=["password"])
        refresh = RefreshToken.for_user(user)
        return Response(
            {
                "access": str(refresh.access_token),
                "refresh": str(refresh),
                "user": describe(user),
            },
            status=status.HTTP_201_CREATED,
        )


class MeView(APIView):
    permission_classes = (IsAuthenticated,)

    @extend_schema(responses=MeSerializer)
    def get(self, request):
        return Response(describe(request.user))
