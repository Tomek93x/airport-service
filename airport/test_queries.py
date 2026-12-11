"""Query counts of list/detail endpoints and admin pages.

Each test builds the same data for 1 and for 5 objects and checks that the
number of SQL queries stays the same: an N+1 problem shows up as a count that
grows with N. The "baseline" tests run an endpoint with the queryset it had
before optimisation, so the difference is measured, not assumed.

Measured on this data set (N=1 -> N=5), before -> after:

    GET  /api/airport/flights/            3 -> 3      2 -> 2
    GET  /api/airport/orders/             8 -> 8      4 -> 4
    POST /api/airport/orders/  (N seats)  8 -> 24     7 -> 7  (one flight)
    admin: ticket list                    9 -> 24     6 -> 6
    admin: flight change page            41 -> 114   17 -> 16
    admin: order change page             24 -> 160   12 -> 11
"""
from unittest import mock

from django.contrib.auth import get_user_model
from django.db import connection
from django.test import TestCase
from django.test.utils import CaptureQueriesContext
from django.urls import reverse
from rest_framework.test import APIClient

from airport.models import Crew, Flight, Order, Ticket
from airport.tests import (
    sample_airplane,
    sample_airport,
    sample_flight,
    sample_route,
)
from airport.views import FlightViewSet, OrderViewSet

FLIGHT_URL = reverse("airport:flight-list")
ORDER_URL = reverse("airport:order-list")


class QueryCountTestCase(TestCase):
    def setUp(self):
        self.user = get_user_model().objects.create_superuser(
            username="admin", password="testpass123"
        )
        self.api = APIClient()
        self.api.force_authenticate(self.user)
        self.client.force_login(self.user)

    def make_flights(self, count):
        """Flights on distinct routes and airplanes, each with crew."""
        flights = []
        start = Flight.objects.count()
        for i in range(start, start + count):
            flight = sample_flight(
                route=sample_route(
                    source=sample_airport(name=f"Source {i}"),
                    destination=sample_airport(name=f"Destination {i}"),
                ),
                airplane=sample_airplane(name=f"Airplane {i}"),
            )
            flight.crew.add(
                Crew.objects.create(first_name="Crew", last_name=i)
            )
            flights.append(flight)
        return flights

    def make_orders(self, flights):
        """One order per flight, each with a ticket there and one on the
        first flight."""
        for i, flight in enumerate(flights):
            order = Order.objects.create(user=self.user)
            Ticket.objects.create(order=order, flight=flight, row=1, seat=1)
            Ticket.objects.create(
                order=order, flight=flights[0], row=2, seat=i + 1
            )

    def count(self, request):
        with CaptureQueriesContext(connection) as queries:
            response = request()
        self.assertIn(response.status_code, (200, 201), response)
        return len(queries)

    def counts_for(self, sizes, setup, request):
        """Query count of `request` after `setup(n)` for every n."""
        counts = []
        for size in sizes:
            Order.objects.all().delete()
            Flight.objects.all().delete()
            setup(size)
            counts.append(self.count(request))
        return counts


class ApiQueryCountTests(QueryCountTestCase):
    def test_flight_list_does_not_grow(self):
        counts = self.counts_for(
            (1, 5), self.make_flights, lambda: self.api.get(FLIGHT_URL)
        )
        self.assertEqual(counts, [2, 2])

    def test_flight_list_baseline_without_select_related_grows(self):
        with mock.patch.object(
            FlightViewSet, "queryset", Flight.objects.all()
        ):
            counts = self.counts_for(
                (1, 5), self.make_flights, lambda: self.api.get(FLIGHT_URL)
            )
        self.assertGreater(counts[1], counts[0])

    def test_flight_detail(self):
        flight = self.make_flights(1)[0]
        self.make_orders([flight])
        url = reverse("airport:flight-detail", args=[flight.id])
        # flight with route and airplane, crew, taken places
        self.assertEqual(self.count(lambda: self.api.get(url)), 3)

    def test_order_list_does_not_grow(self):
        counts = self.counts_for(
            (1, 5),
            lambda n: self.make_orders(self.make_flights(n)),
            lambda: self.api.get(ORDER_URL),
        )
        # count, orders, their tickets, the tickets' flights
        self.assertEqual(counts, [4, 4])

    def test_order_list_baseline_without_prefetch_grows(self):
        with mock.patch.object(OrderViewSet, "queryset", Order.objects.all()):
            counts = self.counts_for(
                (1, 5),
                lambda n: self.make_orders(self.make_flights(n)),
                lambda: self.api.get(ORDER_URL),
            )
        self.assertGreater(counts[1], counts[0] + 10)

    def test_order_list_shows_free_seats(self):
        flights = self.make_flights(2)
        self.make_orders(flights)
        res = self.api.get(ORDER_URL)
        flight = res.data["results"][0]["tickets"][0]["flight"]
        # 20 x 6 seats; the first flight has 3 tickets taken
        self.assertIn(flight["tickets_available"], (117, 119))

    def test_order_create_with_many_seats_does_not_grow(self):
        flight = self.make_flights(1)[0]

        def order(seats):
            return lambda: self.api.post(
                ORDER_URL,
                {"tickets": [
                    {"row": 5, "seat": seat, "flight": flight.id}
                    for seat in seats
                ]},
                format="json",
            )

        self.assertEqual(
            self.count(order([1])), self.count(order([2, 3, 4, 5, 6]))
        )


class AdminQueryCountTests(QueryCountTestCase):
    def admin_counts(self, url_for):
        counts = []
        for size in (1, 5):
            Order.objects.all().delete()
            Flight.objects.all().delete()
            flights = self.make_flights(size)
            self.make_orders(flights)
            counts.append(self.count(lambda: self.client.get(url_for())))
        return counts

    def assert_does_not_grow(self, url_for):
        first, second = self.admin_counts(url_for)
        self.assertLessEqual(second, first)

    def test_changelists(self):
        for model in ("flight", "ticket", "route", "airplane", "order"):
            with self.subTest(model=model):
                self.assert_does_not_grow(
                    lambda: reverse(f"admin:airport_{model}_changelist")
                )

    def test_flight_change_page(self):
        self.assert_does_not_grow(lambda: reverse(
            "admin:airport_flight_change",
            args=[Flight.objects.order_by("id").first().id],
        ))

    def test_order_change_page(self):
        self.assert_does_not_grow(lambda: reverse(
            "admin:airport_order_change",
            args=[Order.objects.order_by("id").first().id],
        ))

    def test_ticket_change_page(self):
        self.assert_does_not_grow(lambda: reverse(
            "admin:airport_ticket_change",
            args=[Ticket.objects.order_by("id").first().id],
        ))
