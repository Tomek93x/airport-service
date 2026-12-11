from django.db import IntegrityError, transaction
from django.db.models import Q
from rest_framework import serializers

from airport.demo import GUEST_MAX_SEATS_PER_ORDER, is_guest_user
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


class AirportSerializer(serializers.ModelSerializer):
    class Meta:
        model = Airport
        fields = (
            "id", "name", "closest_big_city", "code", "latitude", "longitude"
        )


class AirportBriefSerializer(serializers.ModelSerializer):
    class Meta:
        model = Airport
        fields = ("id", "code", "name", "closest_big_city")


class RouteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Route
        fields = ("id", "source", "destination", "distance")


class RouteListSerializer(RouteSerializer):
    source = serializers.CharField(source="source.name", read_only=True)
    destination = serializers.CharField(
        source="destination.name",
        read_only=True
    )


class RouteDetailSerializer(RouteSerializer):
    source = AirportSerializer(read_only=True)
    destination = AirportSerializer(read_only=True)


class CrewSerializer(serializers.ModelSerializer):
    class Meta:
        model = Crew
        fields = ("id", "first_name", "last_name", "full_name")


class AirplaneTypeSerializer(serializers.ModelSerializer):
    class Meta:
        model = AirplaneType
        fields = ("id", "name")


class AirplaneSerializer(serializers.ModelSerializer):
    class Meta:
        model = Airplane
        fields = (
            "id",
            "name",
            "rows",
            "seats_in_row",
            "airplane_type",
            "image"
        )


class AirplaneListSerializer(AirplaneSerializer):
    airplane_type = serializers.CharField(
        source="airplane_type.name",
        read_only=True
    )
    capacity = serializers.IntegerField(read_only=True)

    class Meta:
        model = Airplane
        fields = (
            "id",
            "name",
            "rows",
            "seats_in_row",
            "airplane_type",
            "capacity",
            "image"
        )


class AirplaneDetailSerializer(AirplaneSerializer):
    airplane_type = AirplaneTypeSerializer(read_only=True)
    capacity = serializers.IntegerField(read_only=True)

    class Meta:
        model = Airplane
        fields = (
            "id",
            "name",
            "rows",
            "seats_in_row",
            "airplane_type",
            "capacity",
            "image"
        )


class AirplaneImageSerializer(serializers.ModelSerializer):
    class Meta:
        model = Airplane
        fields = ("id", "image")


class FlightSerializer(serializers.ModelSerializer):
    class Meta:
        model = Flight
        fields = (
            "id",
            "route",
            "airplane",
            "departure_time",
            "arrival_time",
            "crew"
        )


class FlightListSerializer(FlightSerializer):
    route = serializers.CharField(source="route.__str__", read_only=True)
    airplane = serializers.CharField(source="airplane.name", read_only=True)
    airplane_capacity = serializers.IntegerField(
        source="airplane.capacity",
        read_only=True
    )
    tickets_available = serializers.IntegerField(read_only=True)
    origin = AirportBriefSerializer(source="route.source", read_only=True)
    destination = AirportBriefSerializer(
        source="route.destination", read_only=True
    )

    class Meta:
        model = Flight
        fields = (
            "id",
            "route",
            "origin",
            "destination",
            "airplane",
            "airplane_capacity",
            "departure_time",
            "arrival_time",
            "tickets_available"
        )


class TicketSerializer(serializers.ModelSerializer):
    class Meta:
        model = Ticket
        fields = ("id", "row", "seat", "flight")


class TicketListSerializer(TicketSerializer):
    flight = FlightListSerializer(read_only=True)

    class Meta:
        model = Ticket
        fields = ("id", "row", "seat", "flight", "passenger_name")


class FlightDetailSerializer(FlightSerializer):
    route = RouteListSerializer(read_only=True)
    airplane = AirplaneListSerializer(read_only=True)
    crew = CrewSerializer(many=True, read_only=True)
    taken_places = TicketSerializer(
        source="tickets",
        many=True,
        read_only=True
    )
    origin = AirportSerializer(source="route.source", read_only=True)
    destination = AirportSerializer(
        source="route.destination", read_only=True
    )

    class Meta:
        model = Flight
        fields = (
            "id",
            "route",
            "origin",
            "destination",
            "airplane",
            "departure_time",
            "arrival_time",
            "crew",
            "taken_places"
        )


class FlightField(serializers.PrimaryKeyRelatedField):
    """Flight by id, with its airplane, looked up once per request.

    An order usually has several tickets for the same flight; the default
    field would run one query per ticket, plus one more for the airplane
    in validate().
    """

    def get_queryset(self):
        return Flight.objects.select_related("airplane")

    def to_internal_value(self, data):
        cache = self.context.setdefault("flights_by_id", {})
        key = str(data)
        if key not in cache:
            cache[key] = super().to_internal_value(data)
        return cache[key]


class TicketSeatsSerializer(serializers.ModelSerializer):
    flight = FlightField()

    class Meta:
        model = Ticket
        fields = ("row", "seat", "flight", "passenger_name")
        # Taken seats are checked for the whole order in one query
        # (OrderSerializer.validate_tickets) instead of one per ticket.
        validators = []

    def validate(self, data):
        flight = data.get("flight")
        row = data.get("row")
        seat = data.get("seat")

        if flight:
            if not 1 <= row <= flight.airplane.rows:
                raise serializers.ValidationError(
                    f"Row number must be in range: (1, {flight.airplane.rows})"
                )
            if not 1 <= seat <= flight.airplane.seats_in_row:
                raise serializers.ValidationError(
                    f"Seat number must be in range: "
                    f"(1, {flight.airplane.seats_in_row})"
                )

        return data


class OrderSerializer(serializers.ModelSerializer):
    tickets = TicketSeatsSerializer(many=True, read_only=False)

    class Meta:
        model = Order
        fields = ("id", "created_at", "tickets")

    def validate_tickets(self, tickets):
        if not tickets:
            raise serializers.ValidationError(
                "An order needs at least one ticket."
            )
        places = [(t["flight"].id, t["row"], t["seat"]) for t in tickets]
        if len(set(places)) != len(places):
            raise serializers.ValidationError(
                "The same seat is booked twice in this order."
            )
        request = self.context.get("request")
        if (
            request is not None
            and is_guest_user(request.user)
            and len(tickets) > GUEST_MAX_SEATS_PER_ORDER
        ):
            raise serializers.ValidationError(
                f"Guest accounts book at most {GUEST_MAX_SEATS_PER_ORDER} "
                f"seats per order."
            )
        return tickets

    def validate(self, attrs):
        # Taken seats are reported with a machine-readable code and the
        # list of places, so a client can refresh its seat map.
        places = [
            (t["flight"].id, t["row"], t["seat"]) for t in attrs["tickets"]
        ]
        taken = Q()
        for flight_id, row, seat in places:
            taken |= Q(flight_id=flight_id, row=row, seat=seat)
        conflicts = list(
            Ticket.objects.filter(taken).values("flight_id", "row", "seat")
        )
        if conflicts:
            first = conflicts[0]
            raise serializers.ValidationError(seat_taken_error(
                f"Seat {first['seat']} in row {first['row']} is already "
                f"taken on flight {first['flight_id']}.",
                conflicts,
            ))
        return attrs

    def create(self, validated_data):
        tickets_data = validated_data.pop("tickets")
        try:
            with transaction.atomic():
                order = Order.objects.create(**validated_data)
                Ticket.objects.bulk_create(
                    Ticket(order=order, **ticket_data)
                    for ticket_data in tickets_data
                )
        except IntegrityError:
            # Another order took one of the seats after validation.
            raise serializers.ValidationError(seat_taken_error(
                "One of the seats has just been taken.", []
            ))
        return order


def seat_taken_error(message, places):
    """400 body for taken seats: the message stays under "tickets"."""
    return {
        "tickets": [message],
        "code": ["seat_taken"],
        "taken_seats": [
            {
                "flight": place["flight_id"],
                "row": place["row"],
                "seat": place["seat"],
            }
            for place in places
        ],
    }


class OrderListSerializer(OrderSerializer):
    tickets = TicketListSerializer(many=True, read_only=True)
