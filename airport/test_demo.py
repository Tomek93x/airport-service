from django.contrib.auth import get_user_model
from django.core.cache import cache
from django.test import RequestFactory, TestCase, override_settings
from django.urls import reverse
from rest_framework.test import APIClient

from airport.models import Airport, Order
from airport.tests import sample_flight
from airport.throttling import UserRateThrottle

DEMO_LOGIN_URL = reverse("demo-login")
API_ROOT_URL = reverse("airport:api-root")


class DemoAccountTests(TestCase):
    def setUp(self):
        self.demo = get_user_model().objects.create(username="demo")
        self.demo.set_unusable_password()
        self.demo.save()

    def login(self):
        res = self.client.post(DEMO_LOGIN_URL)
        self.assertRedirects(res, API_ROOT_URL)

    def test_one_click_login_opens_the_browsable_api(self):
        self.login()
        res = self.client.get(
            reverse("airport:flight-list"), HTTP_ACCEPT="text/html"
        )
        self.assertEqual(res.status_code, 200)
        self.assertContains(res, "Flight List")

    def test_login_needs_post(self):
        res = self.client.get(DEMO_LOGIN_URL)
        self.assertEqual(res.status_code, 405)

    def test_demo_can_read_everything(self):
        self.login()
        flight = sample_flight()
        for url in (
            reverse("airport:airport-list"),
            reverse("airport:route-list"),
            reverse("airport:crew-list"),
            reverse("airport:airplanetype-list"),
            reverse("airport:airplane-list"),
            reverse("airport:flight-list"),
            reverse("airport:flight-detail", args=[flight.id]),
            reverse("airport:order-list"),
        ):
            with self.subTest(url=url):
                self.assertEqual(self.client.get(url).status_code, 200)

    def test_demo_cannot_write(self):
        self.login()
        flight = sample_flight()
        res = self.client.post(
            reverse("airport:order-list"),
            {"tickets": [{"row": 1, "seat": 1, "flight": flight.id}]},
            content_type="application/json",
        )
        self.assertEqual(res.status_code, 403)
        self.assertEqual(Order.objects.count(), 0)

        res = self.client.post(
            reverse("airport:airport-list"),
            {"name": "Fake", "closest_big_city": "Nowhere"},
        )
        self.assertEqual(res.status_code, 403)
        self.assertFalse(Airport.objects.filter(name="Fake").exists())

    def test_demo_has_no_password_for_jwt(self):
        res = APIClient().post(
            reverse("token_obtain_pair"),
            {"username": "demo", "password": ""},
        )
        self.assertNotEqual(res.status_code, 200)

    def test_other_users_can_still_write(self):
        user = get_user_model().objects.create_user(
            username="regular", password="testpass123"
        )
        client = APIClient()
        client.force_authenticate(user)
        res = client.post(
            reverse("airport:airport-list"),
            {"name": "Real", "closest_big_city": "City"},
        )
        self.assertEqual(res.status_code, 201)

    def test_missing_demo_account_shows_a_message(self):
        self.demo.delete()
        res = self.client.post(DEMO_LOGIN_URL, follow=True)
        self.assertContains(res, "seed_demo")


class DemoThrottleTests(TestCase):
    def setUp(self):
        cache.clear()
        self.addCleanup(cache.clear)

    def key_for(self, user, ip):
        request = RequestFactory().get("/", REMOTE_ADDR=ip)
        request.user = user
        return UserRateThrottle().get_cache_key(request, None)

    def test_demo_is_limited_per_ip_others_per_user(self):
        demo = get_user_model().objects.create(username="demo")
        regular = get_user_model().objects.create(username="regular")

        demo_a = self.key_for(demo, "1.1.1.1")
        demo_b = self.key_for(demo, "2.2.2.2")
        user_a = self.key_for(regular, "1.1.1.1")
        user_b = self.key_for(regular, "2.2.2.2")

        self.assertNotEqual(demo_a, demo_b)
        self.assertEqual(user_a, user_b)

    @override_settings(DEMO_USERNAME="guest")
    def test_demo_username_is_configurable(self):
        get_user_model().objects.create(username="guest")
        res = self.client.post(DEMO_LOGIN_URL)
        self.assertRedirects(res, API_ROOT_URL)
