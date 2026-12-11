"""Aggregated numbers for the statistics page: one query per section."""
from datetime import timedelta

from django.db.models import (
    Avg,
    Count,
    F,
    FloatField,
    IntegerField,
    OuterRef,
    Q,
    Subquery,
    Value,
)
from django.db.models.functions import Cast, Coalesce, TruncDate
from django.utils import timezone
from drf_spectacular.utils import extend_schema
from rest_framework import serializers
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from airport.models import Airport, Flight, Order, Route, Ticket

HISTORY_DAYS = 30
TOP_ROUTES = 8


class TotalsSerializer(serializers.Serializer):
    airports = serializers.IntegerField()
    routes = serializers.IntegerField()
    upcoming_flights = serializers.IntegerField()
    tickets_sold = serializers.IntegerField()
    average_occupancy = serializers.FloatField(
        help_text="Upcoming flights, 0-1."
    )


class AirportStatsSerializer(serializers.Serializer):
    id = serializers.IntegerField()  # noqa: VNE003 (API field name)
    code = serializers.CharField()
    name = serializers.CharField()
    city = serializers.CharField()
    latitude = serializers.FloatField(allow_null=True)
    longitude = serializers.FloatField(allow_null=True)
    upcoming_departures = serializers.IntegerField()


class RouteOccupancySerializer(serializers.Serializer):
    route_id = serializers.IntegerField()
    source = serializers.CharField(help_text="IATA code or name.")
    destination = serializers.CharField(help_text="IATA code or name.")
    flights = serializers.IntegerField()
    occupancy = serializers.FloatField(help_text="Average, 0-1.")


class PopularRouteSerializer(serializers.Serializer):
    route_id = serializers.IntegerField()
    source = serializers.CharField()
    destination = serializers.CharField()
    source_city = serializers.CharField()
    destination_city = serializers.CharField()
    tickets = serializers.IntegerField()


class BookingDaySerializer(serializers.Serializer):
    day = serializers.DateField()
    orders = serializers.IntegerField()
    tickets = serializers.IntegerField()


class StatsSerializer(serializers.Serializer):
    totals = TotalsSerializer()
    airports = AirportStatsSerializer(many=True)
    occupancy_by_route = RouteOccupancySerializer(many=True)
    popular_routes = PopularRouteSerializer(many=True)
    bookings_by_day = BookingDaySerializer(many=True)


def code_or_name(code, name):
    return code or name


class StatsView(APIView):
    """Network overview: occupancy, popular routes, bookings per day.

    Public (anonymous rate limit applies); it holds no personal data.
    """

    permission_classes = (AllowAny,)

    @extend_schema(responses=StatsSerializer)
    def get(self, request):
        now = timezone.now()
        upcoming = Flight.objects.filter(departure_time__gte=now)
        occupancy = self.occupancy_by_route(upcoming)
        flights = sum(row["flights"] for row in occupancy)
        return Response({
            "totals": {
                "airports": Airport.objects.count(),
                "routes": Route.objects.count(),
                "upcoming_flights": flights,
                "tickets_sold": Ticket.objects.count(),
                "average_occupancy": (
                    sum(row["occupancy"] * row["flights"]
                        for row in occupancy) / flights
                    if flights else 0.0
                ),
            },
            "airports": self.airports(now),
            "occupancy_by_route": occupancy,
            "popular_routes": self.popular_routes(),
            "bookings_by_day": self.bookings_by_day(now),
        })

    @staticmethod
    def airports(now):
        rows = Airport.objects.annotate(
            upcoming_departures=Count(
                "routes_from__flights",
                filter=Q(routes_from__flights__departure_time__gte=now),
            )
        ).order_by("name")
        return [
            {
                "id": airport.id,
                "code": airport.code,
                "name": airport.name,
                "city": airport.closest_big_city,
                "latitude": airport.latitude,
                "longitude": airport.longitude,
                "upcoming_departures": airport.upcoming_departures,
            }
            for airport in rows
        ]

    @staticmethod
    def occupancy_by_route(upcoming):
        taken = (
            Ticket.objects.filter(flight=OuterRef("pk"))
            .values("flight")
            .annotate(count=Count("id"))
            .values("count")
        )
        rows = (
            upcoming.annotate(
                taken=Coalesce(
                    Subquery(taken, output_field=IntegerField()), Value(0)
                ),
                share=Cast(F("taken"), FloatField()) / Cast(
                    F("airplane__rows") * F("airplane__seats_in_row"),
                    FloatField(),
                ),
            )
            .values(
                "route_id",
                "route__source__code",
                "route__source__name",
                "route__destination__code",
                "route__destination__name",
            )
            .annotate(flights=Count("id"), occupancy=Avg("share"))
            .order_by("-occupancy", "route_id")
        )
        return [
            {
                "route_id": row["route_id"],
                "source": code_or_name(
                    row["route__source__code"], row["route__source__name"]
                ),
                "destination": code_or_name(
                    row["route__destination__code"],
                    row["route__destination__name"],
                ),
                "flights": row["flights"],
                "occupancy": round(row["occupancy"] or 0.0, 4),
            }
            for row in rows
        ]

    @staticmethod
    def popular_routes():
        rows = (
            Route.objects.annotate(tickets=Count("flights__tickets"))
            .values(
                "id",
                "tickets",
                "source__code",
                "source__name",
                "source__closest_big_city",
                "destination__code",
                "destination__name",
                "destination__closest_big_city",
            )
            .order_by("-tickets", "id")[:TOP_ROUTES]
        )
        return [
            {
                "route_id": row["id"],
                "source": code_or_name(
                    row["source__code"], row["source__name"]
                ),
                "destination": code_or_name(
                    row["destination__code"], row["destination__name"]
                ),
                "source_city": row["source__closest_big_city"],
                "destination_city": row["destination__closest_big_city"],
                "tickets": row["tickets"],
            }
            for row in rows
        ]

    @staticmethod
    def bookings_by_day(now):
        since = now - timedelta(days=HISTORY_DAYS)
        rows = (
            Order.objects.filter(created_at__gte=since)
            .annotate(day=TruncDate("created_at"))
            .values("day")
            .annotate(
                orders=Count("id", distinct=True), tickets=Count("tickets")
            )
            .order_by("day")
        )
        return [
            {
                "day": row["day"],
                "orders": row["orders"],
                "tickets": row["tickets"],
            }
            for row in rows
        ]
