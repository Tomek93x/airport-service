"""Demo data: airports, routes, fleet, crews and a rolling flight schedule.

Idempotent: run it after every deployment (the migration Job does). Existing
rows are kept; flights are added for days not scheduled yet, so the timetable
moves forward with each run.
"""
import random
from datetime import datetime, time, timedelta

from django.conf import settings
from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand
from django.db import transaction
from django.db.models import Min
from django.utils import timezone

from airport.models import (
    Airplane,
    AirplaneType,
    Airport,
    Crew,
    Flight,
    Order,
    Route,
    Ticket,
)

# code: (name, city, latitude, longitude)
AIRPORTS = {
    "WAW": ("Warsaw Chopin Airport", "Warsaw", 52.1657, 20.9671),
    "KRK": ("Kraków John Paul II Airport", "Kraków", 50.0777, 19.7848),
    "GDN": ("Gdańsk Lech Wałęsa Airport", "Gdańsk", 54.3776, 18.4662),
    "WRO": ("Wrocław Copernicus Airport", "Wrocław", 51.1027, 16.8858),
    "LHR": ("London Heathrow Airport", "London", 51.4700, -0.4543),
    "FRA": ("Frankfurt Airport", "Frankfurt", 50.0379, 8.5622),
    "CDG": ("Paris Charles de Gaulle Airport", "Paris", 49.0097, 2.5479),
    "AMS": ("Amsterdam Schiphol Airport", "Amsterdam", 52.3105, 4.7683),
    "BCN": ("Barcelona El Prat Airport", "Barcelona", 41.2974, 2.0833),
    "FCO": ("Rome Fiumicino Airport", "Rome", 41.8003, 12.2389),
    "OSL": ("Oslo Gardermoen Airport", "Oslo", 60.1976, 11.1004),
    "JFK": ("New York JFK Airport", "New York", 40.6413, -73.7781),
}

# name: (type, rows, seats in a row)
FLEET = {
    "Embraer 195 SP-LNA": ("Embraer E195", 28, 4),
    "Embraer 195 SP-LNB": ("Embraer E195", 28, 4),
    "Boeing 737 SP-LWA": ("Boeing 737-800", 31, 6),
    "Boeing 737 SP-LWB": ("Boeing 737-800", 31, 6),
    "Airbus A320neo SP-LXA": ("Airbus A320neo", 30, 6),
    "Boeing 787 SP-LRA": ("Boeing 787-9", 42, 9),
}

# source, destination, km, departure hour (UTC), airplane
ROUTES = [
    ("WAW", "KRK", 252, 6, "Embraer 195 SP-LNA"),
    ("KRK", "WAW", 252, 9, "Embraer 195 SP-LNA"),
    ("WAW", "GDN", 290, 7, "Embraer 195 SP-LNB"),
    ("GDN", "WAW", 290, 10, "Embraer 195 SP-LNB"),
    ("WAW", "WRO", 300, 15, "Embraer 195 SP-LNA"),
    ("WAW", "LHR", 1450, 8, "Boeing 737 SP-LWA"),
    ("LHR", "WAW", 1450, 13, "Boeing 737 SP-LWA"),
    ("WAW", "FRA", 900, 6, "Airbus A320neo SP-LXA"),
    ("FRA", "WAW", 900, 10, "Airbus A320neo SP-LXA"),
    ("WAW", "CDG", 1370, 14, "Boeing 737 SP-LWB"),
    ("CDG", "WAW", 1370, 18, "Boeing 737 SP-LWB"),
    ("KRK", "LHR", 1420, 12, "Boeing 737 SP-LWB"),
    ("WAW", "AMS", 1100, 16, "Airbus A320neo SP-LXA"),
    ("WAW", "BCN", 1860, 7, "Boeing 737 SP-LWB"),
    ("WAW", "FCO", 1320, 17, "Boeing 737 SP-LWA"),
    ("GDN", "OSL", 830, 13, "Embraer 195 SP-LNB"),
    ("WAW", "JFK", 6850, 11, "Boeing 787 SP-LRA"),
    ("JFK", "WAW", 6850, 22, "Boeing 787 SP-LRA"),
]

CREW = [
    ("Anna", "Nowak"), ("Piotr", "Kowalski"), ("Katarzyna", "Wiśniewska"),
    ("Marek", "Wójcik"), ("Agnieszka", "Kamińska"), ("Tomasz", "Lewandowski"),
    ("Emma", "Schneider"), ("Lucas", "Martin"), ("Sofia", "Rossi"),
    ("James", "Taylor"), ("Ingrid", "Hansen"), ("Javier", "García"),
]

CRUISE_KMH = 780
PASSENGERS_USERNAME = "passengers"


class Command(BaseCommand):
    help = "Load demo data and the read-only demo account."  # noqa: VNE003

    def add_arguments(self, parser):
        parser.add_argument(
            "--days",
            type=int,
            default=14,
            help="Schedule flights from 2 days ago to this many days ahead.",
        )

    @transaction.atomic
    def handle(self, *args, days, **options):
        rng = random.Random(2024)
        airports = {
            code: Airport.objects.update_or_create(
                name=name,
                defaults={
                    "closest_big_city": city,
                    "code": code,
                    "latitude": latitude,
                    "longitude": longitude,
                },
            )[0]
            for code, (name, city, latitude, longitude) in AIRPORTS.items()
        }
        airplanes = {}
        for name, (type_name, rows, seats) in FLEET.items():
            airplane_type, _ = AirplaneType.objects.get_or_create(
                name=type_name
            )
            airplanes[name], _ = Airplane.objects.get_or_create(
                name=name,
                defaults={
                    "airplane_type": airplane_type,
                    "rows": rows,
                    "seats_in_row": seats,
                },
            )
        crew = [
            Crew.objects.get_or_create(first_name=first, last_name=last)[0]
            for first, last in CREW
        ]

        demo = self.user(settings.DEMO_USERNAME)
        passengers = self.user(PASSENGERS_USERNAME)

        today = timezone.now().date()
        new_flights = []
        for source, destination, km, hour, airplane in ROUTES:
            route, _ = Route.objects.get_or_create(
                source=airports[source],
                destination=airports[destination],
                defaults={"distance": km},
            )
            duration = timedelta(minutes=30 + km * 60 // CRUISE_KMH)
            for offset in range(-2, days + 1):
                departure = datetime.combine(
                    today + timedelta(days=offset),
                    time(hour, km % 12 * 5),
                    tzinfo=timezone.get_current_timezone(),
                )
                flight, created = Flight.objects.get_or_create(
                    route=route,
                    departure_time=departure,
                    defaults={
                        "airplane": airplanes[airplane],
                        "arrival_time": departure + duration,
                    },
                )
                if created:
                    flight.crew.set(rng.sample(crew, rng.randint(2, 4)))
                    new_flights.append(flight)

        self.book_seats(passengers, new_flights, rng)
        self.spread_booking_dates(passengers)
        created_orders = self.demo_orders(demo, rng)
        self.stdout.write(self.style.SUCCESS(
            f"demo data ready: {len(airports)} airports, "
            f"{Route.objects.count()} routes, "
            f"{len(new_flights)} new flights, "
            f"{created_orders} new demo orders"
        ))

    @staticmethod
    def user(username):
        """Accounts without a password: nobody can log in to them with one.

        The demo account is entered only through the one-click button.
        """
        user, created = get_user_model().objects.get_or_create(
            username=username
        )
        if created:
            user.set_unusable_password()
            user.save(update_fields=["password"])
        return user

    @staticmethod
    def book_seats(passengers, flights, rng):
        """Other passengers' tickets, so flights show taken places."""
        tickets = []
        for flight in flights:
            airplane = flight.airplane
            places = [
                (row, seat)
                for row in range(1, airplane.rows + 1)
                for seat in range(1, airplane.seats_in_row + 1)
            ]
            taken = rng.sample(places, int(len(places) * rng.uniform(.1, .7)))
            order = Order.objects.create(user=passengers)
            tickets.extend(
                Ticket(order=order, flight=flight, row=row, seat=seat)
                for row, seat in taken
            )
        Ticket.objects.bulk_create(tickets, batch_size=2000)

    @staticmethod
    def spread_booking_dates(passengers):
        """Other passengers booked over the 3 weeks before each flight.

        Deterministic per order, so every run gives the same dates; the
        bookings-per-day chart shows a realistic curve.
        """
        now = timezone.now()
        orders = list(
            Order.objects.filter(user=passengers)
            .annotate(departure=Min("tickets__flight__departure_time"))
            .only("id", "created_at")
        )
        for order in orders:
            latest = min(now, order.departure or now)
            order.created_at = latest - timedelta(
                days=order.id * 7919 % 21, hours=order.id * 104729 % 24
            )
        Order.objects.bulk_update(orders, ["created_at"], batch_size=1000)

    @staticmethod
    def demo_orders(demo, rng):
        """A few bookings of the demo user on upcoming flights."""
        now = timezone.now()
        if Order.objects.filter(
            user=demo, tickets__flight__departure_time__gte=now
        ).exists():
            return 0
        upcoming = list(
            Flight.objects.filter(departure_time__gte=now)
            .select_related("airplane")
            .order_by("departure_time")[:60]
        )
        created = 0
        for flight in rng.sample(upcoming, min(3, len(upcoming))):
            taken = set(flight.tickets.values_list("row", "seat"))
            free = [
                (row, seat)
                for row in range(1, flight.airplane.rows + 1)
                for seat in range(1, flight.airplane.seats_in_row + 1)
                if (row, seat) not in taken
            ]
            if not free:
                continue
            middle = len(free) // 2
            order = Order.objects.create(user=demo)
            Ticket.objects.bulk_create(
                Ticket(order=order, flight=flight, row=row, seat=seat)
                for row, seat in free[middle:middle + 2]
            )
            created += 1
        return created
