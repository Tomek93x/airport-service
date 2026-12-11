from rest_framework import throttling

from airport.demo import is_demo_user


class UserRateThrottle(throttling.UserRateThrottle):
    """Per-user limit; the shared demo account is limited per client IP.

    Every visitor of the public demo logs in as the same user, so a plain
    per-user bucket would let one visitor use up the limit for everybody.
    """

    def get_cache_key(self, request, view):
        if is_demo_user(request.user):
            return self.cache_format % {
                "scope": "demo",
                "ident": self.get_ident(request),
            }
        return super().get_cache_key(request, view)
