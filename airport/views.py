from datetime import time

from django.db.models import DurationField, ExpressionWrapper, F, Prefetch
from django.utils import timezone
from drf_spectacular.types import OpenApiTypes
from drf_spectacular.utils import (
    OpenApiParameter,
    extend_schema,
    extend_schema_view,
)
from rest_framework import viewsets, mixins, status
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import IsAuthenticated, IsAdminUser
from rest_framework.response import Response

from airport.models import (
    Airport,
    Route,
    Crew,
    AirplaneType,
    Airplane,
    Flight,
    Order,
    Ticket
)
from airport.permissions import ReadOnlyForDemoUser
from airport.serializers import (
    AirportSerializer,
    RouteSerializer,
    RouteListSerializer,
    RouteDetailSerializer,
    CrewSerializer,
    AirplaneTypeSerializer,
    AirplaneSerializer,
    AirplaneListSerializer,
    AirplaneDetailSerializer,
    AirplaneImageSerializer,
    FlightSerializer,
    FlightListSerializer,
    FlightDetailSerializer,
    OrderSerializer,
    OrderListSerializer
)


class AirportViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    queryset = Airport.objects.all()
    serializer_class = AirportSerializer
    permission_classes = (IsAuthenticated, ReadOnlyForDemoUser)


class RouteViewSet(viewsets.ModelViewSet):
    queryset = Route.objects.select_related("source", "destination")
    serializer_class = RouteSerializer
    permission_classes = (IsAuthenticated, ReadOnlyForDemoUser)

    def get_serializer_class(self):
        if self.action == "list":
            return RouteListSerializer
        if self.action == "retrieve":
            return RouteDetailSerializer
        return RouteSerializer

    def get_permissions(self):
        if self.action in ["create", "update", "partial_update", "destroy"]:
            return [IsAdminUser()]
        return [IsAuthenticated(), ReadOnlyForDemoUser()]


class CrewViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    queryset = Crew.objects.all()
    serializer_class = CrewSerializer
    permission_classes = (IsAuthenticated, ReadOnlyForDemoUser)


class AirplaneTypeViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    viewsets.GenericViewSet,
):
    queryset = AirplaneType.objects.all()
    serializer_class = AirplaneTypeSerializer
    permission_classes = (IsAuthenticated, ReadOnlyForDemoUser)


class AirplaneViewSet(viewsets.ModelViewSet):
    queryset = Airplane.objects.select_related("airplane_type")
    serializer_class = AirplaneSerializer
    permission_classes = (IsAuthenticated, ReadOnlyForDemoUser)

    def get_serializer_class(self):
        if self.action == "list":
            return AirplaneListSerializer
        if self.action == "retrieve":
            return AirplaneDetailSerializer
        if self.action == "upload_image":
            return AirplaneImageSerializer
        return AirplaneSerializer

    def get_permissions(self):
        # upload_image is listed here too: this method replaces the
        # permission_classes passed to @action.
        if self.action in [
            "create", "update", "partial_update", "destroy", "upload_image"
        ]:
            return [IsAdminUser()]
        return [IsAuthenticated(), ReadOnlyForDemoUser()]

    @action(
        methods=["POST"],
        detail=True,
        url_path="upload-image",
        permission_classes=[IsAdminUser]
    )
    def upload_image(self, request, pk=None):
        """Endpoint for uploading image to specific airplane"""
        airplane = self.get_object()
        serializer = self.get_serializer(airplane, data=request.data)

        if serializer.is_valid():
            serializer.save()
            return Response(serializer.data, status=status.HTTP_200_OK)

        return Response(serializer.errors, status=status.HTTP_400_BAD_REQUEST)


FLIGHT_ORDERING = {
    "departure_time": ("departure_time", "id"),
    "-departure_time": ("-departure_time", "-id"),
    "tickets_available": ("tickets_available", "departure_time", "id"),
    "-tickets_available": ("-tickets_available", "departure_time", "id"),
    "duration": ("duration", "departure_time", "id"),
}


def parse_time(value, name):
    try:
        return time.fromisoformat(value)
    except ValueError:
        raise ValidationError({name: ["Use HH:MM."]})


def parse_positive_int(value, name):
    try:
        number = int(value)
    except ValueError:
        number = -1
    if number < 0:
        raise ValidationError({name: ["Use a non-negative integer."]})
    return number


def flight_list_parameters():
    def param(name, type_, description, enum=None):
        return OpenApiParameter(
            name, type_, OpenApiParameter.QUERY, description=description,
            enum=enum,
        )

    return [
        param("source", str, "Origin airport name contains (any case)."),
        param("destination", str,
              "Destination airport name contains (any case)."),
        param("date", OpenApiTypes.DATE, "Departure date (UTC)."),
        param("departure_after", str, "Departure at or after HH:MM (UTC)."),
        param("departure_before", str,
              "Departure at or before HH:MM (UTC)."),
        param("min_seats", int, "At least this many free seats."),
        param("upcoming", bool, "Only flights that have not departed."),
        param("ordering", str, "Sort order (default: newest first).",
              enum=list(FLIGHT_ORDERING)),
    ]


@extend_schema_view(list=extend_schema(parameters=flight_list_parameters()))
class FlightViewSet(viewsets.ModelViewSet):
    queryset = Flight.objects.select_related(
        "route__source",
        "route__destination",
        "airplane__airplane_type"
    )
    serializer_class = FlightSerializer
    permission_classes = (IsAuthenticated, ReadOnlyForDemoUser)

    def get_queryset(self):
        queryset = self.queryset

        # Free seats are counted in the list query itself; crew and taken
        # places are only shown (and fetched) on the detail page.
        if self.action == "list":
            # GROUP BY drops Meta.ordering: order explicitly, or pages
            # of the list are not stable.
            queryset = queryset.with_tickets_available().order_by(
                *Flight._meta.ordering, "id"
            )
        elif self.action == "retrieve":
            queryset = queryset.prefetch_related("crew", "tickets")

        # Filtering
        source = self.request.query_params.get("source")
        destination = self.request.query_params.get("destination")
        date = self.request.query_params.get("date")

        if source:
            queryset = queryset.filter(
                route__source__name__icontains=source
            )

        if destination:
            queryset = queryset.filter(
                route__destination__name__icontains=destination
            )

        if date:
            queryset = queryset.filter(
                departure_time__date=date
            )

        if self.action == "list":
            queryset = self.filter_list(queryset, self.request.query_params)

        return queryset

    @staticmethod
    def filter_list(queryset, params):
        """Search-page filters and sorting (all optional)."""
        if params.get("departure_after"):
            queryset = queryset.filter(departure_time__time__gte=parse_time(
                params["departure_after"], "departure_after"
            ))
        if params.get("departure_before"):
            queryset = queryset.filter(departure_time__time__lte=parse_time(
                params["departure_before"], "departure_before"
            ))
        if params.get("min_seats"):
            queryset = queryset.filter(
                tickets_available__gte=parse_positive_int(
                    params["min_seats"], "min_seats"
                )
            )
        if params.get("upcoming") in ("1", "true", "True"):
            queryset = queryset.filter(departure_time__gte=timezone.now())
        ordering = params.get("ordering")
        if ordering:
            if ordering not in FLIGHT_ORDERING:
                raise ValidationError(
                    {"ordering": [f"One of: {', '.join(FLIGHT_ORDERING)}."]}
                )
            queryset = queryset.annotate(duration=ExpressionWrapper(
                F("arrival_time") - F("departure_time"),
                output_field=DurationField(),
            )).order_by(*FLIGHT_ORDERING[ordering])
        return queryset

    def get_serializer_class(self):
        if self.action == "list":
            return FlightListSerializer
        if self.action == "retrieve":
            return FlightDetailSerializer
        return FlightSerializer

    def get_permissions(self):
        if self.action in ["create", "update", "partial_update", "destroy"]:
            return [IsAdminUser()]
        return [IsAuthenticated(), ReadOnlyForDemoUser()]


class OrderPagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = "page_size"
    max_page_size = 100


class OrderViewSet(
    mixins.CreateModelMixin,
    mixins.ListModelMixin,
    mixins.RetrieveModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    # Three queries for a page of orders, however many tickets it has:
    # orders, their tickets, and the tickets' flights with route, airplane
    # and the free-seat count joined in.
    queryset = Order.objects.prefetch_related(
        Prefetch(
            "tickets",
            queryset=Ticket.objects.prefetch_related(
                Prefetch(
                    "flight",
                    queryset=Flight.objects.select_related(
                        "route__source",
                        "route__destination",
                        "airplane",
                    ).with_tickets_available(),
                )
            ),
        )
    )
    serializer_class = OrderSerializer
    pagination_class = OrderPagination
    permission_classes = (IsAuthenticated, ReadOnlyForDemoUser)

    def get_queryset(self):
        return self.queryset.filter(user=self.request.user)

    def get_serializer_class(self):
        if self.action == "list":
            return OrderListSerializer
        return OrderSerializer

    def perform_create(self, serializer):
        serializer.save(user=self.request.user)

    def perform_destroy(self, instance):
        """Cancel an order: only while none of its flights has departed."""
        now = timezone.now()
        if any(
            ticket.flight.departure_time <= now
            for ticket in instance.tickets.all()
        ):
            raise ValidationError(
                {"detail": "An order with a departed flight cannot be "
                           "cancelled."}
            )
        instance.delete()
