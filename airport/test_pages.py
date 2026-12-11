from io import StringIO
from unittest import mock

from django.contrib.auth import get_user_model
from django.core.management import call_command
from django.core.management.base import CommandError
from django.db.utils import OperationalError
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone

from airport.models import Airport, Flight, Order, Route


class PageTests(TestCase):
    def test_home_shows_the_demo_button(self):
        res = self.client.get(reverse("home"))
        self.assertContains(res, "Wypróbuj demo")

    def test_home_after_demo_login_offers_logout(self):
        get_user_model().objects.create(username="demo")
        self.client.post(reverse("demo-login"))
        res = self.client.get(reverse("home"))
        self.assertContains(res, "Wyloguj z demo")

    def test_head_requests_are_allowed(self):
        # Uptime monitors and `curl -I` send HEAD.
        for url in (reverse("home"), reverse("health"), reverse("ready")):
            with self.subTest(url=url):
                res = self.client.head(url)
                self.assertEqual(res.status_code, 200)
                self.assertEqual(res.content, b"")

    def test_health(self):
        res = self.client.get(reverse("health"))
        self.assertEqual(res.json(), {"status": "ok"})

    def test_probes_ignore_the_host_header(self):
        # Kubernetes probes by pod IP, which is not in ALLOWED_HOSTS.
        for url in (reverse("health"), reverse("ready")):
            with self.subTest(url=url):
                res = self.client.get(url, HTTP_HOST="10.42.0.17:8000")
                self.assertEqual(res.status_code, 200)

    def test_other_pages_still_check_the_host(self):
        res = self.client.get(reverse("home"), HTTP_HOST="evil.example")
        self.assertEqual(res.status_code, 400)

    def test_ready(self):
        res = self.client.get(reverse("ready"))
        self.assertEqual(res.status_code, 200)

    def test_ready_with_pending_migrations(self):
        with mock.patch(
            "airport.pages.MigrationExecutor.migration_plan",
            return_value=["0003"],
        ):
            res = self.client.get(reverse("ready"))
        self.assertEqual(res.status_code, 503)

    def test_ready_without_database(self):
        with mock.patch(
            "airport.pages.MigrationExecutor", side_effect=OperationalError
        ):
            res = self.client.get(reverse("ready"))
        self.assertEqual(res.status_code, 503)

    def test_openapi_schema(self):
        res = self.client.get(reverse("schema"))
        self.assertEqual(res.status_code, 200)


class CommandTests(TestCase):
    def test_seed_demo_is_idempotent(self):
        call_command("seed_demo", days=3, stdout=StringIO())
        counts = (Airport.objects.count(), Route.objects.count(),
                  Flight.objects.count(), Order.objects.count())
        call_command("seed_demo", days=3, stdout=StringIO())

        self.assertEqual(counts, (Airport.objects.count(),
                                  Route.objects.count(),
                                  Flight.objects.count(),
                                  Order.objects.count()))
        demo = get_user_model().objects.get(username="demo")
        self.assertFalse(demo.has_usable_password())
        self.assertFalse(demo.is_staff)
        self.assertTrue(Order.objects.filter(
            user=demo, tickets__flight__departure_time__gte=timezone.now()
        ).exists())

    def test_seed_demo_extends_the_schedule(self):
        call_command("seed_demo", days=2, stdout=StringIO())
        before = Flight.objects.count()
        call_command("seed_demo", days=4, stdout=StringIO())
        self.assertGreater(Flight.objects.count(), before)

    def test_wait_for_db(self):
        out = StringIO()
        call_command("wait_for_db", migrated=True, stdout=out)
        self.assertIn("database ready", out.getvalue())

    def test_wait_for_db_times_out(self):
        with mock.patch(
            "airport.management.commands.wait_for_db.Command.db_state",
            return_value="connection refused",
        ), mock.patch("time.sleep"):
            with self.assertRaises(CommandError):
                call_command("wait_for_db", timeout=0, stdout=StringIO())

    def test_wait_for_db_retries(self):
        with mock.patch(
            "django.db.connection.ensure_connection",
            side_effect=[OperationalError("down"), None],
        ), mock.patch("time.sleep"):
            out = StringIO()
            call_command("wait_for_db", stdout=out)
        self.assertIn("waiting: down", out.getvalue())


class FaviconTests(TestCase):
    def test_browsable_api_and_landing_link_the_icon(self):
        get_user_model().objects.create(username="demo")
        self.client.post(reverse("demo-login"))
        for url, accept in ((reverse("airport:api-root"), "text/html"),
                            (reverse("home"), "text/html")):
            with self.subTest(url=url):
                res = self.client.get(url, HTTP_ACCEPT=accept)
                self.assertContains(res, "/static/airport/favicon.svg")

    def test_swagger_uses_the_app_icon(self):
        res = self.client.get(reverse("swagger-ui"))
        self.assertContains(res, "/static/airport/favicon.svg")

    def test_favicon_ico_at_the_site_root(self):
        # ReDoc and the admin do not link an icon; browsers ask the root.
        res = self.client.get("/favicon.ico")
        self.assertEqual(res.status_code, 200)
        self.assertEqual(res["Content-Type"], "image/x-icon")
