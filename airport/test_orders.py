from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.db import IntegrityError
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient
from unittest import mock

from airport.models import Order, Ticket
from airport.tests import (
    sample_airplane,
    sample_airport,
    sample_flight,
    sample_route,
)

ORDER_URL = reverse("airport:order-list")
FLIGHT_URL = reverse("airport:flight-list")


class OrderValidationTests(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_user(
            username="testuser", password="testpass123"
        )
        self.client = APIClient()
        self.client.force_authenticate(self.user)
        self.flight = sample_flight(
            airplane=sample_airplane(rows=10, seats_in_row=4)
        )

    def order(self, *places):
        return self.client.post(
            ORDER_URL,
            {"tickets": [
                {"row": row, "seat": seat, "flight": self.flight.id}
                for row, seat in places
            ]},
            format="json",
        )

    def test_rows_and_seats_must_be_in_range(self):
        for row, seat in ((0, 1), (11, 1), (1, 0), (1, 5), (-1, -1)):
            with self.subTest(row=row, seat=seat):
                self.assertEqual(self.order((row, seat)).status_code, 400)
        self.assertEqual(Ticket.objects.count(), 0)

    def test_edges_of_the_cabin_are_valid(self):
        res = self.order((1, 1), (10, 4))
        self.assertEqual(res.status_code, 201)

    def test_same_seat_twice_in_one_order(self):
        res = self.order((1, 1), (1, 1))
        self.assertEqual(res.status_code, 400)
        self.assertIn("twice", str(res.data))

    def test_seat_taken_by_another_order(self):
        self.assertEqual(self.order((3, 2)).status_code, 201)
        res = self.order((3, 1), (3, 2))
        self.assertEqual(res.status_code, 400)
        self.assertIn("already taken", str(res.data))
        self.assertEqual(Ticket.objects.count(), 1)

    def test_empty_order(self):
        res = self.client.post(ORDER_URL, {"tickets": []}, format="json")
        self.assertEqual(res.status_code, 400)

    def test_unknown_flight(self):
        res = self.client.post(
            ORDER_URL,
            {"tickets": [{"row": 1, "seat": 1, "flight": 999999}]},
            format="json",
        )
        self.assertEqual(res.status_code, 400)

    def test_race_for_a_seat_returns_400_not_500(self):
        with mock.patch.object(
            Ticket.objects, "bulk_create", side_effect=IntegrityError
        ):
            res = self.order((1, 1))
        self.assertEqual(res.status_code, 400)
        self.assertEqual(Order.objects.count(), 0)

    def test_order_detail_only_for_owner(self):
        res = self.order((2, 2))
        url = reverse("airport:order-detail", args=[res.data["id"]])
        self.assertEqual(self.client.get(url).status_code, 200)

        other = APIClient()
        other.force_authenticate(get_user_model().objects.create_user(
            username="other", password="testpass123"
        ))
        self.assertEqual(other.get(url).status_code, 404)


class FlightApiTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.client.force_authenticate(get_user_model().objects.create_user(
            username="testuser", password="testpass123"
        ))

    def test_list_is_newest_first_and_counts_free_seats(self):
        early = sample_flight(
            departure_time=timezone.now() + timezone.timedelta(days=1)
        )
        late = sample_flight(
            departure_time=timezone.now() + timezone.timedelta(days=3)
        )
        order = Order.objects.create(user=get_user_model().objects.first())
        Ticket.objects.create(order=order, flight=early, row=1, seat=1)

        results = self.client.get(FLIGHT_URL).data["results"]

        self.assertEqual([f["id"] for f in results], [late.id, early.id])
        self.assertEqual(results[1]["tickets_available"], 20 * 6 - 1)

    def test_filter_by_destination_and_date(self):
        berlin = sample_airport(name="Berlin")
        departure = timezone.now() + timezone.timedelta(days=2)
        match = sample_flight(
            route=sample_route(destination=berlin), departure_time=departure
        )
        sample_flight(route=sample_route(destination=berlin))
        sample_flight(departure_time=departure)

        res = self.client.get(FLIGHT_URL, {
            "destination": "berl", "date": departure.date().isoformat()
        })

        self.assertEqual([f["id"] for f in res.data["results"]], [match.id])

    def test_detail_shows_crew_and_taken_places(self):
        flight = sample_flight()
        flight.crew.create(first_name="Anna", last_name="Nowak")
        order = Order.objects.create(user=get_user_model().objects.first())
        Ticket.objects.create(order=order, flight=flight, row=4, seat=2)

        res = self.client.get(
            reverse("airport:flight-detail", args=[flight.id])
        )

        self.assertEqual(res.data["crew"][0]["full_name"], "Anna Nowak")
        self.assertEqual(
            res.data["taken_places"][0], {"id": mock.ANY, "row": 4, "seat": 2,
                                          "flight": flight.id}
        )

    def test_only_admin_creates_flights(self):
        res = self.client.post(FLIGHT_URL, {})
        self.assertEqual(res.status_code, 403)


class AirplaneImageTests(TestCase):
    def setUp(self):
        self.airplane = sample_airplane()
        self.url = reverse(
            "airport:airplane-upload-image", args=[self.airplane.id]
        )

    def test_regular_user_cannot_upload(self):
        client = APIClient()
        client.force_authenticate(get_user_model().objects.create_user(
            username="testuser", password="testpass123"
        ))
        res = client.post(self.url, {}, format="multipart")
        self.assertEqual(res.status_code, 403)

    def test_admin_upload_rejects_non_images(self):
        client = APIClient()
        client.force_authenticate(get_user_model().objects.create_superuser(
            username="admin", password="testpass123"
        ))
        res = client.post(
            self.url,
            {"image": SimpleUploadedFile("plane.jpg", b"not an image")},
            format="multipart",
        )
        self.assertEqual(res.status_code, 400)


class RouteApiTests(TestCase):
    def test_list_and_detail(self):
        client = APIClient()
        client.force_authenticate(get_user_model().objects.create_user(
            username="testuser", password="testpass123"
        ))
        route = sample_route()

        listed = client.get(reverse("airport:route-list")).data["results"]
        detail = client.get(reverse("airport:route-detail", args=[route.id]))

        self.assertEqual(listed[0]["source"], "Source Airport")
        self.assertEqual(detail.data["destination"]["name"],
                         "Destination Airport")
