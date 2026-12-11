"""API additions used by the frontend (all additive to the original API)."""
from datetime import datetime, timedelta, timezone as dt_timezone
from io import StringIO

from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.core.management import call_command
from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from airport.demo import GUEST_MAX_SEATS_PER_ORDER
from airport.models import Airport, Flight, Order, Ticket
from airport.tests import (
    sample_airplane,
    sample_airport,
    sample_flight,
    sample_route,
)

FLIGHT_URL = reverse("airport:flight-list")
ORDER_URL = reverse("airport:order-list")
STATS_URL = reverse("airport:stats")
GUEST_URL = reverse("auth-guest")
ME_URL = reverse("auth-me")


def at(days, hour=12, minute=0):
    base = timezone.now().replace(hour=hour, minute=minute, second=0,
                                  microsecond=0)
    return base + timedelta(days=days)


class AuthenticatedTestCase(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="traveller", password="testpass123"
        )
        self.client = APIClient()
        self.client.force_authenticate(self.user)


class AirportAndFlightFieldsTests(AuthenticatedTestCase):
    def test_airports_have_code_and_position(self):
        sample_airport(name="Warsaw", code="WAW", latitude=52.1,
                       longitude=20.9)
        row = self.client.get(reverse("airport:airport-list")).data[
            "results"][0]
        self.assertEqual(
            (row["code"], row["latitude"], row["longitude"]),
            ("WAW", 52.1, 20.9),
        )

    def test_flight_list_has_origin_and_destination(self):
        route = sample_route(
            source=sample_airport(name="Warsaw", code="WAW"),
            destination=sample_airport(name="Oslo", code="OSL"),
        )
        sample_flight(route=route)
        row = self.client.get(FLIGHT_URL).data["results"][0]
        self.assertEqual(row["origin"]["code"], "WAW")
        self.assertEqual(row["destination"]["name"], "Oslo")
        self.assertEqual(row["route"], "Warsaw - Oslo")  # unchanged field

    def test_flight_detail_has_coordinates(self):
        route = sample_route(
            source=sample_airport(name="A", latitude=1.5, longitude=2.5),
        )
        flight = sample_flight(route=route)
        res = self.client.get(
            reverse("airport:flight-detail", args=[flight.id])
        )
        self.assertEqual(res.data["origin"]["latitude"], 1.5)
        self.assertIn("rows", res.data["airplane"])


class FlightFilterTests(AuthenticatedTestCase):
    def ids(self, **params):
        res = self.client.get(FLIGHT_URL, params)
        self.assertEqual(res.status_code, 200, res.data)
        return [row["id"] for row in res.data["results"]]

    def test_departure_hours(self):
        morning = sample_flight(departure_time=at(1, 7),
                                arrival_time=at(1, 9))
        evening = sample_flight(departure_time=at(1, 19),
                                arrival_time=at(1, 21))
        self.assertEqual(self.ids(departure_after="12:00"), [evening.id])
        self.assertEqual(self.ids(departure_before="12:00"), [morning.id])

    def test_min_seats(self):
        small = sample_flight(airplane=sample_airplane(rows=1,
                                                       seats_in_row=2))
        big = sample_flight()
        order = Order.objects.create(user=self.user)
        Ticket.objects.create(order=order, flight=small, row=1, seat=1)
        self.assertEqual(self.ids(min_seats=2), [big.id])
        self.assertCountEqual(self.ids(min_seats=1), [big.id, small.id])

    def test_upcoming(self):
        sample_flight(departure_time=at(-1), arrival_time=at(-1, 14))
        future = sample_flight()
        self.assertEqual(self.ids(upcoming="true"), [future.id])

    def test_ordering(self):
        short = sample_flight(departure_time=at(2), arrival_time=at(2, 13))
        long_ = sample_flight(departure_time=at(1), arrival_time=at(1, 20))
        self.assertEqual(self.ids(ordering="departure_time"),
                         [long_.id, short.id])
        self.assertEqual(self.ids(ordering="-departure_time"),
                         [short.id, long_.id])
        self.assertEqual(self.ids(ordering="duration"),
                         [short.id, long_.id])
        order = Order.objects.create(user=self.user)
        Ticket.objects.create(order=order, flight=short, row=1, seat=1)
        self.assertEqual(self.ids(ordering="-tickets_available"),
                         [long_.id, short.id])
        self.assertEqual(self.ids(ordering="tickets_available"),
                         [short.id, long_.id])

    def test_invalid_parameters(self):
        for params in ({"departure_after": "noon"}, {"min_seats": "-2"},
                       {"min_seats": "x"}, {"ordering": "price"}):
            with self.subTest(params=params):
                res = self.client.get(FLIGHT_URL, params)
                self.assertEqual(res.status_code, 400)


class OrderAdditionsTests(AuthenticatedTestCase):
    def setUp(self):
        super().setUp()
        self.flight = sample_flight()

    def book(self, *places, client=None, name="Anna Nowak"):
        return (client or self.client).post(ORDER_URL, {"tickets": [
            {"row": row, "seat": seat, "flight": self.flight.id,
             "passenger_name": name}
            for row, seat in places
        ]}, format="json")

    def test_passenger_name_is_stored_and_listed(self):
        self.assertEqual(self.book((1, 1)).status_code, 201)
        ticket = self.client.get(ORDER_URL).data["results"][0]["tickets"][0]
        self.assertEqual(ticket["passenger_name"], "Anna Nowak")

    def test_passenger_name_is_optional(self):
        res = self.client.post(ORDER_URL, {"tickets": [
            {"row": 2, "seat": 2, "flight": self.flight.id}
        ]}, format="json")
        self.assertEqual(res.status_code, 201)

    def test_taken_seat_is_machine_readable(self):
        self.book((4, 1))
        res = self.book((4, 1), (4, 2))
        self.assertEqual(res.status_code, 400)
        self.assertEqual(res.data["code"], ["seat_taken"])
        self.assertEqual(
            [{k: int(v) for k, v in seat.items()}
             for seat in res.data["taken_seats"]],
            [{"flight": self.flight.id, "row": 4, "seat": 1}],
        )
        self.assertIn("already taken", str(res.data["tickets"]))

    def test_cancel_future_order(self):
        order_id = self.book((3, 3)).data["id"]
        res = self.client.delete(
            reverse("airport:order-detail", args=[order_id])
        )
        self.assertEqual(res.status_code, 204)
        self.assertFalse(Ticket.objects.filter(order_id=order_id).exists())

    def test_cannot_cancel_after_departure(self):
        past = sample_flight(departure_time=at(-1), arrival_time=at(-1, 15))
        order = Order.objects.create(user=self.user)
        Ticket.objects.create(order=order, flight=past, row=1, seat=1)
        res = self.client.delete(
            reverse("airport:order-detail", args=[order.id])
        )
        self.assertEqual(res.status_code, 400)
        self.assertTrue(Order.objects.filter(id=order.id).exists())

    def test_cannot_cancel_someone_elses_order(self):
        order_id = self.book((5, 5)).data["id"]
        other = APIClient()
        other.force_authenticate(get_user_model().objects.create_user(
            username="other", password="testpass123"
        ))
        res = other.delete(reverse("airport:order-detail", args=[order_id]))
        self.assertEqual(res.status_code, 404)

    def test_read_only_demo_cannot_cancel(self):
        demo = get_user_model().objects.create(username="demo")
        order = Order.objects.create(user=demo)
        client = APIClient()
        client.force_authenticate(demo)
        res = client.delete(reverse("airport:order-detail", args=[order.id]))
        self.assertEqual(res.status_code, 403)


class GuestAccountTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def test_guest_gets_tokens_and_can_book(self):
        res = APIClient().post(GUEST_URL)
        self.assertEqual(res.status_code, 201)
        self.assertTrue(res.data["user"]["is_guest"])
        self.assertIsNotNone(res.data["user"]["expires_at"])

        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {res.data['access']}")
        flight = sample_flight()
        booked = client.post(ORDER_URL, {"tickets": [
            {"row": 1, "seat": 1, "flight": flight.id}
        ]}, format="json")
        self.assertEqual(booked.status_code, 201)

        refreshed = APIClient().post(reverse("token_refresh"),
                                     {"refresh": res.data["refresh"]})
        self.assertEqual(refreshed.status_code, 200)

    def test_guest_has_no_password(self):
        res = APIClient().post(GUEST_URL)
        user = get_user_model().objects.get(
            username=res.data["user"]["username"]
        )
        self.assertFalse(user.has_usable_password())

    def test_guest_seat_limit(self):
        token = APIClient().post(GUEST_URL).data["access"]
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {token}")
        flight = sample_flight()
        too_many = GUEST_MAX_SEATS_PER_ORDER + 1
        res = client.post(ORDER_URL, {"tickets": [
            {"row": 1, "seat": 1 + i % 6, "flight": flight.id}
            if i < 6 else {"row": 2, "seat": 1, "flight": flight.id}
            for i in range(too_many)
        ]}, format="json")
        self.assertEqual(res.status_code, 400)
        self.assertIn("at most", str(res.data))

    def test_guest_creation_is_rate_limited(self):
        client = APIClient()
        statuses = {client.post(GUEST_URL).status_code for _ in range(21)}
        self.assertIn(429, statuses)

    def test_me(self):
        anonymous = APIClient().get(ME_URL)
        self.assertEqual(anonymous.status_code, 401)

        for username, guest, read_only in (
            ("demo", False, True), ("regular", False, False),
        ):
            with self.subTest(username=username):
                client = APIClient()
                client.force_authenticate(
                    get_user_model().objects.create(username=username)
                )
                data = client.get(ME_URL).data
                self.assertEqual(
                    (data["is_guest"], data["is_read_only"]),
                    (guest, read_only),
                )
                self.assertIsNone(data["expires_at"])

    def test_cleanup_removes_expired_guests_and_frees_seats(self):
        flight = sample_flight()
        old = get_user_model().objects.create(username="guest-old")
        get_user_model().objects.filter(id=old.id).update(
            date_joined=timezone.now() - timedelta(hours=25)
        )
        fresh = get_user_model().objects.create(username="guest-new")
        regular = get_user_model().objects.create(username="regular")
        for user, seat in ((old, 1), (fresh, 2), (regular, 3)):
            order = Order.objects.create(user=user)
            Ticket.objects.create(order=order, flight=flight, row=1,
                                  seat=seat)

        call_command("cleanup_guests", stdout=StringIO())

        self.assertEqual(
            set(get_user_model().objects.values_list("username", flat=True)),
            {"guest-new", "regular"},
        )
        self.assertEqual(
            sorted(Ticket.objects.values_list("seat", flat=True)), [2, 3]
        )


class StatsTests(TestCase):
    def build(self, count):
        user = get_user_model().objects.create(username=f"u{count}")
        for i in range(count):
            route = sample_route(
                source=sample_airport(name=f"From {count}-{i}", code="WAW"),
                destination=sample_airport(name=f"To {count}-{i}"),
            )
            flight = sample_flight(
                route=route,
                airplane=sample_airplane(rows=2, seats_in_row=2),
            )
            order = Order.objects.create(user=user)
            Ticket.objects.create(order=order, flight=flight, row=1, seat=1)

    def get(self):
        with CaptureQueriesContext(connection) as queries:
            res = APIClient().get(STATS_URL)
        self.assertEqual(res.status_code, 200)
        return res, len(queries)

    def test_is_public_and_correct(self):
        self.build(2)
        sample_flight(departure_time=at(-3), arrival_time=at(-3, 14))
        data, _ = self.get()
        data = data.data

        self.assertEqual(data["totals"]["upcoming_flights"], 2)
        self.assertEqual(data["totals"]["tickets_sold"], 2)
        self.assertAlmostEqual(data["totals"]["average_occupancy"], 0.25)
        self.assertEqual(data["occupancy_by_route"][0]["source"], "WAW")
        self.assertEqual(data["occupancy_by_route"][0]["occupancy"], 0.25)
        self.assertEqual(data["popular_routes"][0]["tickets"], 1)
        self.assertEqual(sum(day["tickets"]
                             for day in data["bookings_by_day"]), 2)
        departures = {a["name"]: a["upcoming_departures"]
                      for a in data["airports"]}
        self.assertEqual(departures["From 2-0"], 1)

    def test_query_count_does_not_grow(self):
        self.build(1)
        _, small = self.get()
        self.build(6)
        _, large = self.get()
        self.assertEqual(small, large)
        self.assertLessEqual(large, 7)

    def test_empty_database(self):
        res, _ = self.get()
        self.assertEqual(res.data["totals"]["average_occupancy"], 0.0)
        self.assertEqual(res.data["bookings_by_day"], [])


class RoutingTests(TestCase):
    def test_swagger_short_url(self):
        res = self.client.get("/swagger/")
        self.assertRedirects(res, reverse("swagger-ui"))

    def test_django_landing_under_api(self):
        res = self.client.get("/api/")
        self.assertContains(res, "Wypróbuj demo")

    def test_schema_documents_flight_filters(self):
        schema = self.client.get(reverse("schema")).content.decode()
        for name in ("departure_after", "min_seats", "ordering", "upcoming"):
            self.assertIn(name, schema)


class SeedAdditionsTests(TestCase):
    def test_airports_get_codes_and_bookings_have_past_dates(self):
        call_command("seed_demo", days=2, stdout=StringIO())
        warsaw = Airport.objects.get(code="WAW")
        self.assertAlmostEqual(warsaw.latitude, 52.1657)

        now = datetime.now(dt_timezone.utc)
        orders = Order.objects.filter(user__username="passengers")
        self.assertTrue(orders.exists())
        for order in orders.prefetch_related("tickets__flight")[:50]:
            departure = order.tickets.all()[0].flight.departure_time
            self.assertLessEqual(order.created_at, min(now, departure))
        days = orders.dates("created_at", "day")
        self.assertGreater(len(days), 5)

    def test_seed_updates_existing_airports(self):
        Airport.objects.create(name="Oslo Gardermoen Airport",
                               closest_big_city="Oslo")
        call_command("seed_demo", days=1, stdout=StringIO())
        self.assertEqual(
            Airport.objects.filter(name="Oslo Gardermoen Airport").count(), 1
        )
        self.assertEqual(
            Airport.objects.get(name="Oslo Gardermoen Airport").code, "OSL"
        )
        self.assertTrue(Flight.objects.exists())
